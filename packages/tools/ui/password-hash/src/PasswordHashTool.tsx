/**
 * The Password Hash tool's page (docs/tools/specs/password-hash.md §8): Hash — a password, an algorithm, its parameters
 * and a salt into the encoded string programs store; Verify — a password against such a string, with what was read from
 * it and a warning when it is below today's recommendations. The work runs in a module worker per press (runner.ts);
 * the page only reads and checks fields. The host wraps it in the kit's ToolPage; this is the body.
 *
 * History (D17): two secret kinds — the host keeps them only encrypted, with a master password and the history
 * unlocked. A finished Hash or Verify and a Copy are a `commit`; editing a field records nothing (there is no result
 * until the button is pressed). The password is never part of a record, of the address, of the console or of a store.
 *
 * Saved parameters (settings.ts; docs/tools/settings.md): the mode, the algorithm, its cost, the format and the custom
 * salt's format — what any hash string says in the open — so the page opens as the person left it; a cost is saved only
 * as a set the tool takes, and one outside today's limits opens as the recommended cost. A pasted hash opens Verify and
 * an opened entry shows its own for the visit only. The password, the secret key, the user, the salt and the hash never
 * are.
 */
import { FIELD_NAMES, readHashed, readVerified } from './entries';
import { passwordHashHistory } from './history';
import { runInWorker } from './runner';
import { costKeys, passwordHashSettings, savedCost, savedFormat } from './settings';
import {
  costWords,
  describeWords,
  failureWords,
  fieldWords,
  formatName,
  hashedLabel,
  hashErrorWords,
  keptWords,
  passwordWords,
  saltWords,
  summaryWords,
  verifiedLabel,
  weaknessWords,
  WORDS,
} from './text';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  ALGORITHM_NAMES,
  assess,
  checkParams,
  formatsOf,
  HASH_ALGORITHMS,
  LIMITS,
  parseHash,
  MAX_SECRET_BYTES,
  passwordReasons,
  RECOMMENDED,
  resolveSalt,
  sameParams,
  secretError,
  TEXT_SALT_FORMATS,
  utf8,
} from '@workspace/tool-logic-password-hash';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { ResultRow, ResultRows } from '@workspace/ui/result-row';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions } from '@workspace/ui/tool-page';
import { cn } from '@workspace/ui/utils';
import { CircleCheckIcon, CircleXIcon, EyeIcon, EyeOffIcon, TriangleAlertIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FieldName, Fields, HashedPayload, SaltPayload, VerifiedPayload } from './entries';
import type { PasswordHashText, Summary } from './text';
import type {
  Algorithm,
  FailureReason,
  Format,
  ParamField,
  Params,
  SaltFormat,
} from '@workspace/tool-logic-password-hash';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement, ReactNode } from 'react';

type Mode = 'hash' | 'verify';

/** Where the work is. */
type Run =
  | { state: 'idle' }
  | { state: 'running'; op: Mode; seconds: number }
  | { state: 'hashed'; encoded: string; summary: Summary | null }
  | { state: 'verified'; match: boolean }
  | { state: 'cancelled' }
  | { state: 'failed'; reason?: FailureReason };

const SALT_FORMATS: readonly SaltFormat[] = ['text', 'hex', 'base64'];

/** The fields of an algorithm's parameters, as strings (what the number inputs hold). */
const fieldsOf = (params: Params, base?: Fields): Fields => {
  const out: Fields = base ? { ...base } : (Object.fromEntries(FIELD_NAMES.map(n => [n, ''])) as Fields);
  switch (params.algorithm) {
    case 'argon2id':
    case 'argon2i':
    case 'argon2d':
      return {
        ...out,
        memory: String(params.memory),
        iterations: String(params.iterations),
        parallelism: String(params.parallelism),
      };
    case 'bcrypt':
      return { ...out, cost: String(params.cost) };
    case 'scrypt':
      return { ...out, logN: String(params.logN), r: String(params.r), p: String(params.p) };
    default:
      return { ...out, pbkdf2: String(params.iterations) };
  }
};

/** A whole number as typed: digits only (`1e3`, `+5`, `1.5` and an empty field are not). */
const whole = (text: string): number => (/^\d{1,12}$/.test(text.trim()) ? Number(text.trim()) : Number.NaN);

const paramsOf = (algorithm: Algorithm, f: Fields): Params => {
  switch (algorithm) {
    case 'argon2id':
    case 'argon2i':
    case 'argon2d':
      return { algorithm, memory: whole(f.memory), iterations: whole(f.iterations), parallelism: whole(f.parallelism) };
    case 'bcrypt':
      return { algorithm, cost: whole(f.cost) };
    case 'scrypt':
      return { algorithm, logN: whole(f.logN), r: whole(f.r), p: whole(f.p) };
    default:
      return { algorithm, iterations: whole(f.pbkdf2) };
  }
};

/** Which input holds a parameter of `checkParams` (PBKDF2's iterations are a field of their own). */
const inputOf = (algorithm: Algorithm, field: ParamField): FieldName =>
  field === 'iterations' && algorithm.startsWith('pbkdf2') ? 'pbkdf2' : field;

interface FieldSpec {
  name: FieldName;
  label: string;
  min: number;
  max: number;
}
const FIELDS_OF = (TEXT: PasswordHashText, algorithm: Algorithm): FieldSpec[] => {
  const F = TEXT.fields;
  const A = LIMITS.argon2;
  const S = LIMITS.scrypt;
  switch (algorithm) {
    case 'argon2id':
    case 'argon2i':
    case 'argon2d':
      return [
        { name: 'memory', label: F.memory, min: A.memory.min, max: A.memory.max },
        { name: 'iterations', label: F.iterations, min: A.iterations.min, max: A.iterations.max },
        { name: 'parallelism', label: F.parallelism, min: A.parallelism.min, max: A.parallelism.max },
      ];
    case 'bcrypt':
      return [{ name: 'cost', label: F.cost, min: LIMITS.bcrypt.cost.min, max: LIMITS.bcrypt.cost.max }];
    case 'scrypt':
      return [
        { name: 'logN', label: F.costLogN, min: S.logN.min, max: S.logN.max },
        { name: 'r', label: F.blockSize, min: S.r.min, max: S.r.max },
        { name: 'p', label: F.parallelismP, min: S.p.min, max: S.p.max },
      ];
    default:
      return [
        { name: 'pbkdf2', label: F.iterations, min: LIMITS.pbkdf2.iterations.min, max: LIMITS.pbkdf2.iterations.max },
      ];
  }
};

/** Why a user name is refused (an htpasswd line), as the words to show; null when it is fine. */
const userError = (TEXT: PasswordHashText, user: string): string | null => {
  if (user === '') return TEXT.errors.enterUser;
  if (/[:\r\n]/.test(user)) return TEXT.errors.userChars;
  if (utf8(user).length > 255) return TEXT.errors.userLong;
  return null;
};

const isAbort = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError';

const Warning = ({ children }: { children: ReactNode }): ReactElement => (
  <ToolMessage data-warning>
    <span className="flex items-start gap-1.5">
      <TriangleAlertIcon aria-hidden="true" className="text-warning mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </span>
  </ToolMessage>
);

const PasswordHashBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const locale = useLocale();
  // The words are read through a ref where they must not restart work: a change of language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const saved = useSavedSettings(host, 'password-hash', passwordHashSettings, {
    // A pasted hash opens Verify for this visit; what is saved stays as it was.
    opening: initial ? { mode: 'verify' } : undefined,
    // The reset control put the parameters back: the cost fields follow, as after an edit (the result goes).
    onReset: defaults =>
      edit(() => {
        latestFields.current = fieldsOf(savedCost(defaults, defaults.algorithm));
        setFields(latestFields.current);
      }),
  });
  const { mode, algorithm, saltFormat } = saved.values;
  const format = savedFormat(saved.values.format, algorithm);
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  /** Argon2's secret key (pepper): never recorded, never in the address or a store (§5.10). */
  const [secret, setSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  // The cost fields as typed; they open with the saved cost of the saved algorithm (or its recommended one).
  const [fields, setFields] = useState<Fields>(() => fieldsOf(savedCost(saved.values, saved.values.algorithm)));
  const latestFields = useRef(fields);
  /** The cost fields change: shown as typed, saved when the tool takes the algorithm's set whole. */
  const setCostFields = (next: Fields, of: Algorithm = algorithm): void => {
    latestFields.current = next;
    setFields(next);
    const cost = paramsOf(of, next);
    if (checkParams(cost).length === 0) saved.set(costKeys(cost));
  };
  const [user, setUser] = useState('');
  const [saltMode, setSaltMode] = useState<'random' | 'custom'>('random');
  const [saltText, setSaltText] = useState('');
  const [hashText, setHashText] = useState(initial?.trim() ?? '');
  const [run, setRun] = useState<Run>({ state: 'idle' });
  const [restored, setRestored] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const { history, recorder, status } = useToolHistory(host, 'password-hash', passwordHashHistory);
  const controller = useRef<AbortController | null>(null);
  /** Every press gets a number; the answer of an older one is dropped. */
  const generation = useRef(0);
  /** The record of the last result, committed again on Copy (the host does not write a repeat). */
  const lastDraft = useRef<HistoryDraft | null>(null);

  const params = useMemo(() => paramsOf(algorithm, fields), [algorithm, fields]);
  const paramErrors = useMemo(() => checkParams(params), [params]);
  const errorOf = (name: FieldName): string | undefined => {
    const found = paramErrors.find(e => inputOf(algorithm, e.field) === name);
    return found && fieldWords(TEXT, locale, found);
  };
  const textSalt = TEXT_SALT_FORMATS.has(format);
  const customSalt = useMemo(
    () =>
      saltMode === 'custom'
        ? resolveSalt({ mode: 'custom', text: saltText, format: textSalt ? 'text' : saltFormat }, algorithm, format)
        : null,
    [saltMode, saltText, saltFormat, textSalt, algorithm, format],
  );
  const parsed = useMemo(() => parseHash(hashText), [hashText]);
  const verifyLimits = parsed.ok ? checkParams(parsed.hash.params) : [];
  const notesFor: Algorithm | null = mode === 'hash' ? algorithm : parsed.ok ? parsed.hash.params.algorithm : null;
  const notes = passwordReasons(password, notesFor ?? 'argon2id');
  const userProblem = mode === 'hash' && format === 'htpasswd' ? userError(TEXT, user) : null;
  /** Is the secret key field shown and used: Argon2 in Hash, an Argon2 string in Verify. */
  const keyed = notesFor !== null && notesFor.startsWith('argon2');
  const secretProblem = keyed ? secretError(secret) : undefined;
  const usedSecret = keyed && secret !== '' ? secret : undefined;

  const canHash =
    password !== '' &&
    !notes.error &&
    paramErrors.length === 0 &&
    (customSalt === null || customSalt.ok) &&
    !userProblem &&
    !secretProblem;
  const canVerify = password !== '' && !notes.error && parsed.ok && verifyLimits.length === 0 && !secretProblem;
  const running = run.state === 'running';

  // The seconds of a running piece of work, once a second (the page says it is working, §8).
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setRun(r => (r.state === 'running' ? { ...r, seconds: r.seconds + 1 } : r)), 1000);
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => () => controller.current?.abort(), []);

  /** A person's edit: any running work stops (its result would not match the fields) and the result goes. */
  const edit = (apply: () => void): void => {
    generation.current++;
    controller.current?.abort();
    controller.current = null;
    lastDraft.current = null;
    setRestored(null);
    setRun({ state: 'idle' });
    setAnnouncement('');
    apply();
  };

  const chooseAlgorithm = (next: Algorithm): void =>
    edit(() => {
      // The algorithm sets its format and its recommended cost: all of it is the person's choice, all of it is saved.
      saved.set({ algorithm: next, format: formatsOf(next)[0]! });
      // The secret key belongs to Argon2 only: leaving it lets it go.
      if (!next.startsWith('argon2')) setSecret('');
      setCostFields(fieldsOf(RECOMMENDED[next], latestFields.current), next);
    });

  const start = (op: Mode): void => {
    if (op === 'hash' ? !canHash : !canVerify) return;
    const mine = ++generation.current;
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setRestored(null);
    setAnnouncement(op === 'hash' ? TEXT.run.hashing : TEXT.run.verifying);
    setRun({ state: 'running', op, seconds: 0 });
    const settle = (next: Run, said: string, draft?: HistoryDraft): void => {
      if (generation.current !== mine) return;
      controller.current = null;
      setRun(next);
      setAnnouncement(said);
      if (draft) {
        lastDraft.current = draft;
        void recorder.commit(draft);
      }
    };
    const fail = (error: unknown): void => {
      if (!isAbort(error)) settle({ state: 'failed' }, '');
    };
    if (op === 'verify') {
      if (!parsed.ok) return;
      const hashParams = parsed.hash.params;
      const verifyWithKey = usedSecret !== undefined;
      runInWorker(
        { op: 'verify', password, hash: hashText, ...(usedSecret !== undefined ? { secret: usedSecret } : {}) },
        abort.signal,
      ).then(reply => {
        if (!reply.ok || reply.op !== 'verify')
          return settle({ state: 'failed', ...(reply.ok || !reply.reason ? {} : { reason: reply.reason }) }, '');
        const payload: VerifiedPayload = { hash: hashText.trim(), match: reply.match, keyed: verifyWithKey };
        settle({ state: 'verified', match: reply.match }, reply.match ? TEXT.run.matches : TEXT.run.noMatch, {
          kind: 'verified',
          payload: { ...payload },
          label: verifiedLabel(words.current, hashParams, reply.match),
        });
      }, fail);
      return;
    }
    const salt =
      saltMode === 'custom' && customSalt?.ok ? customSalt : resolveSalt({ mode: 'random' }, algorithm, format);
    if (!salt.ok) return;
    const hashParams = params;
    runInWorker(
      {
        op: 'hash',
        request: {
          password,
          params: hashParams,
          format,
          salt: salt.salt,
          ...(salt.text !== undefined ? { saltText: salt.text } : {}),
          ...(format === 'htpasswd' ? { user } : {}),
          ...(usedSecret !== undefined ? { secret: usedSecret } : {}),
        },
      },
      abort.signal,
    ).then(reply => {
      if (!reply.ok || reply.op !== 'hash')
        return settle({ state: 'failed', ...(reply.ok || !reply.reason ? {} : { reason: reply.reason }) }, '');
      const saltPayload: SaltPayload =
        saltMode === 'custom'
          ? { mode: 'custom', text: saltText, format: textSalt ? 'text' : saltFormat }
          : { mode: 'random' };
      const payload: HashedPayload = {
        algorithm,
        fields: fieldsOf(hashParams),
        format,
        ...(format === 'htpasswd' ? { user } : {}),
        salt: saltPayload,
        encoded: reply.encoded,
        keyed: usedSecret !== undefined,
      };
      settle(
        {
          state: 'hashed',
          encoded: reply.encoded,
          summary: {
            params: hashParams,
            random: saltMode === 'random',
            text: textSalt,
            saltLength: salt.salt.length,
            keyed: usedSecret !== undefined,
            ms: reply.ms,
          },
        },
        TEXT.run.ready,
        { kind: 'hashed', payload: { ...payload }, label: hashedLabel(words.current, hashParams) },
      );
    }, fail);
  };

  const cancel = (): void => {
    generation.current++;
    controller.current?.abort();
    controller.current = null;
    setRun({ state: 'cancelled' });
    setAnnouncement(TEXT.run.cancelled);
  };

  useRestore(history, restore, opened => {
    generation.current++;
    controller.current?.abort();
    setPassword('');
    setSecret('');
    setAnnouncement('');
    if (!opened.ok) {
      setRestored(
        opened.reason === 'locked'
          ? TEXT.restore.locked
          : opened.reason === 'newer-schema'
            ? TEXT.restore.newerSchema
            : TEXT.restore.failed,
      );
      return;
    }
    const said = (keyedEntry: boolean): string =>
      `${TEXT.restore.opened(opened.label ?? TEXT.restore.anEntry)}${keyedEntry ? ` ${TEXT.restore.keyedNote}` : ''}`;
    if (opened.entry.kind === 'verified') {
      const v = readVerified(opened.payload);
      if (!v) return setRestored(TEXT.restore.failed);
      saved.visit({ mode: 'verify' });
      setHashText(v.hash);
      setRun({ state: 'idle' });
      setRestored(said(v.keyed));
      return;
    }
    const h = readHashed(opened.payload);
    if (!h) return setRestored(TEXT.restore.failed);
    // The entry's algorithm, cost and format (and a custom salt's format) for this visit; what is saved stays as it was.
    const cost = paramsOf(h.algorithm, h.fields);
    saved.visit({
      mode: 'hash',
      algorithm: h.algorithm,
      format: h.format,
      ...(checkParams(cost).length === 0 ? costKeys(cost) : {}),
      ...(h.salt.mode === 'custom' ? { saltFormat: h.salt.format } : {}),
    });
    latestFields.current = h.fields;
    setFields(h.fields);
    setUser(h.user ?? '');
    setSaltMode(h.salt.mode);
    if (h.salt.mode === 'custom') setSaltText(h.salt.text);
    setRun({ state: 'hashed', encoded: h.encoded, summary: null });
    setRestored(said(h.keyed));
  });

  const formats = formatsOf(algorithm);
  const weaknesses = mode === 'hash' && paramErrors.length === 0 ? assess(params) : [];
  const verifyWeaknesses = parsed.ok ? assess(parsed.hash.params, parsed.hash.salt.length) : [];

  const numberField = (spec: FieldSpec): ReactElement => {
    const error = errorOf(spec.name);
    const id = `password-hash-${spec.name}`;
    return (
      <div key={spec.name} className="flex flex-col gap-1">
        <Label htmlFor={id}>{spec.label}</Label>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          className="w-36 font-mono"
          min={spec.min}
          max={spec.max}
          step={1}
          value={fields[spec.name]}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={e => {
            const value = e.target.value;
            edit(() => setCostFields({ ...latestFields.current, [spec.name]: value }));
          }}
          onKeyDown={e => e.key === 'Enter' && start('hash')}
        />
        {error && (
          <ToolMessage tone="error" role="status" id={`${id}-error`} data-field={spec.name}>
            {error}
          </ToolMessage>
        )}
      </div>
    );
  };

  const working = running ? (
    <span className="flex items-center gap-2" data-working>
      <span>
        {run.op === 'hash'
          ? run.seconds === 0
            ? TEXT.run.hashing
            : TEXT.run.hashingFor(run.seconds)
          : run.seconds === 0
            ? TEXT.run.verifying
            : TEXT.run.verifyingFor(run.seconds)}
      </span>
      <Button type="button" variant="outline" size="sm" onClick={cancel}>
        {TEXT.buttons.cancel}
      </Button>
    </span>
  ) : null;

  return (
    <div className="flex flex-col gap-4">
      <ToolOptions>
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          aria-label={TEXT.mode.label}
          value={mode}
          onValueChange={value => value && edit(() => saved.set({ mode: value as Mode }))}>
          <ToggleGroupItem value="hash">{TEXT.mode.hash}</ToggleGroupItem>
          <ToggleGroupItem value="verify">{TEXT.mode.verify}</ToggleGroupItem>
        </ToggleGroup>
      </ToolOptions>

      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}

      <div className="flex flex-col gap-1">
        <Label htmlFor="password-hash-password">{TEXT.fields.password}</Label>
        <div className="flex items-center gap-1">
          <Input
            id="password-hash-password"
            className="w-96 max-w-full font-mono"
            type={show ? 'text' : 'password'}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={password}
            aria-describedby="password-hash-password-notes"
            aria-invalid={notes.error ? true : undefined}
            onChange={e => {
              const value = e.target.value;
              edit(() => setPassword(value));
            }}
            onKeyDown={e => e.key === 'Enter' && start(mode)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={TEXT.fields.showPassword}
            title={show ? TEXT.fields.hidePassword : TEXT.fields.showPassword}
            aria-pressed={show}
            onClick={() => setShow(s => !s)}>
            {show ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
          </Button>
        </div>
        <div id="password-hash-password-notes" data-field="password">
          {notes.error ? (
            <ToolMessage tone="error" role="status">
              {passwordWords(TEXT, notes.error)}
            </ToolMessage>
          ) : (
            notes.notes.map(n => <ToolMessage key={n.code}>{passwordWords(TEXT, n)}</ToolMessage>)
          )}
        </div>
      </div>

      {keyed && (
        <div className="flex flex-col gap-1">
          <Label htmlFor="password-hash-secret">{TEXT.fields.secretKey}</Label>
          <div className="flex items-center gap-1">
            <Input
              id="password-hash-secret"
              className="w-96 max-w-full font-mono"
              type={showSecret ? 'text' : 'password'}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={TEXT.fields.optional}
              value={secret}
              aria-describedby="password-hash-secret-notes"
              aria-invalid={secretProblem ? true : undefined}
              onChange={e => {
                const value = e.target.value;
                edit(() => setSecret(value));
              }}
              onKeyDown={e => e.key === 'Enter' && start(mode)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={TEXT.fields.showSecret}
              title={showSecret ? TEXT.fields.hideSecret : TEXT.fields.showSecret}
              aria-pressed={showSecret}
              onClick={() => setShowSecret(s => !s)}>
              {showSecret ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
            </Button>
          </div>
          <div id="password-hash-secret-notes" data-field="secret">
            {secretProblem ? (
              <ToolMessage tone="error" role="status">
                {TEXT.errors.secretTooLong(MAX_SECRET_BYTES)}
              </ToolMessage>
            ) : secret !== '' ? (
              <ToolMessage>{TEXT.errors.secretNote}</ToolMessage>
            ) : null}
          </div>
        </div>
      )}

      {mode === 'hash' ? (
        <div className="flex flex-col gap-3" data-mode="hash">
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="password-hash-algorithm">{TEXT.fields.algorithm}</Label>
              <Select value={algorithm} onValueChange={v => chooseAlgorithm(v as Algorithm)}>
                <SelectTrigger id="password-hash-algorithm" className="min-w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HASH_ALGORITHMS.map(a => (
                    <SelectItem key={a} value={a}>
                      {ALGORITHM_NAMES[a]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {FIELDS_OF(TEXT, algorithm).map(numberField)}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-muted-foreground text-sm" data-cost>
              {costWords(TEXT, locale, params)}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sameParams(params, RECOMMENDED[algorithm])}
              onClick={() => edit(() => setCostFields(fieldsOf(RECOMMENDED[algorithm], latestFields.current)))}>
              {TEXT.buttons.useRecommended}
            </Button>
          </div>
          <p className="text-muted-foreground m-0 text-sm" data-recommendation>
            {TEXT.recommendations[algorithm]}
          </p>
          {weaknesses.map(w => (
            <Warning key={w.message}>{weaknessWords(TEXT, w)}</Warning>
          ))}

          <div className="flex flex-wrap items-start gap-3">
            {formats.length > 1 && (
              <div className="flex flex-col gap-1">
                <Label htmlFor="password-hash-format">{TEXT.fields.format}</Label>
                <Select value={format} onValueChange={v => edit(() => saved.set({ format: v as Format }))}>
                  <SelectTrigger id="password-hash-format" className="min-w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {formats.map(f => (
                      <SelectItem key={f} value={f}>
                        {formatName(TEXT, f)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {format === 'htpasswd' && (
              <div className="flex flex-col gap-1">
                <Label htmlFor="password-hash-user">{TEXT.fields.user}</Label>
                <Input
                  id="password-hash-user"
                  className="w-48"
                  autoComplete="off"
                  spellCheck={false}
                  value={user}
                  aria-invalid={userProblem && user !== '' ? true : undefined}
                  onChange={e => {
                    const value = e.target.value;
                    edit(() => setUser(value));
                  }}
                  onKeyDown={e => e.key === 'Enter' && start('hash')}
                />
                {userProblem && user !== '' && (
                  <ToolMessage tone="error" role="status" data-field="user">
                    {userProblem}
                  </ToolMessage>
                )}
              </div>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">{TEXT.fields.salt}</span>
              <div className="flex flex-wrap items-center gap-2">
                <ToggleGroup
                  type="single"
                  variant="segmented"
                  size="sm"
                  aria-label={TEXT.fields.saltSource}
                  value={saltMode}
                  onValueChange={value => value && edit(() => setSaltMode(value as 'random' | 'custom'))}>
                  <ToggleGroupItem value="random">{TEXT.fields.saltRandom}</ToggleGroupItem>
                  <ToggleGroupItem value="custom">{TEXT.fields.saltCustom}</ToggleGroupItem>
                </ToggleGroup>
                {saltMode === 'custom' && (
                  <>
                    <Input
                      aria-label={TEXT.fields.salt}
                      className="w-64 font-mono"
                      autoComplete="off"
                      spellCheck={false}
                      value={saltText}
                      onChange={e => {
                        const value = e.target.value;
                        edit(() => setSaltText(value));
                      }}
                    />
                    {!textSalt && (
                      <Select
                        value={saltFormat}
                        onValueChange={v => edit(() => saved.set({ saltFormat: v as SaltFormat }))}>
                        <SelectTrigger aria-label={TEXT.fields.saltFormat} className="min-w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {SALT_FORMATS.map(f => (
                            <SelectItem key={f} value={f}>
                              {f === 'text' ? TEXT.fields.saltText : f === 'hex' ? TEXT.hex : TEXT.base64}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </>
                )}
              </div>
              {customSalt && !customSalt.ok && saltText !== '' && (
                <ToolMessage tone="error" role="status" data-field="salt">
                  {saltWords(TEXT, customSalt.reason)}
                </ToolMessage>
              )}
              {customSalt?.ok && customSalt.warning && <Warning>{TEXT.weaknesses.shortSalt}</Warning>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" disabled={!canHash || running} onClick={() => start('hash')}>
              {TEXT.buttons.hash}
            </Button>
            {working}
          </div>

          {run.state === 'hashed' && (
            <div className="flex flex-col gap-1" data-result data-doc="result">
              <ResultRows>
                <ResultRow
                  label={format === 'htpasswd' ? TEXT.fields.line : TEXT.fields.hash}
                  value={run.encoded}
                  copyLabel={format === 'htpasswd' ? TEXT.buttons.copyLine : TEXT.buttons.copyHash}
                  copy={{ onCopied: () => lastDraft.current && void recorder.commit(lastDraft.current) }}
                />
              </ResultRows>
              {run.summary && (
                <p className="text-muted-foreground m-0 text-sm" data-summary data-doc="summary">
                  {summaryWords(TEXT, locale, run.summary)}
                </p>
              )}
            </div>
          )}
          {password === '' && run.state === 'idle' && !restored && (
            <p className="text-muted-foreground m-0 text-sm">{TEXT.run.start}</p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3" data-mode="verify">
          <div className="flex flex-col gap-1">
            <Label htmlFor="password-hash-hash">{TEXT.fields.hash}</Label>
            <Input
              id="password-hash-hash"
              className="font-mono"
              placeholder={TEXT.placeholder}
              autoComplete="off"
              spellCheck={false}
              value={hashText}
              onChange={e => {
                const value = e.target.value;
                edit(() => setHashText(value));
              }}
              onKeyDown={e => e.key === 'Enter' && start('verify')}
            />
            {!parsed.ok &&
              (parsed.empty ? (
                <ToolMessage>{hashErrorWords(TEXT, parsed.reason)}</ToolMessage>
              ) : (
                <ToolMessage tone="error" role="status" data-field="hash">
                  {hashErrorWords(TEXT, parsed.reason)}
                </ToolMessage>
              ))}
          </div>
          {parsed.ok && (
            <dl
              aria-label={TEXT.read.label}
              className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1">
              {describeWords(TEXT, locale, parsed.hash).map(row => (
                <div key={row.key} className="contents">
                  <dt className="text-muted-foreground text-sm">{row.name}</dt>
                  <dd className="m-0 font-mono text-code break-all text-foreground" data-row={row.key}>
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {verifyLimits.length > 0 && (
            <ToolMessage tone="error" role="status" data-field="limits">
              {TEXT.run.limits(fieldWords(TEXT, locale, verifyLimits[0]!))}
            </ToolMessage>
          )}
          {verifyWeaknesses.map(w => (
            <Warning key={w.message}>{weaknessWords(TEXT, w)}</Warning>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" disabled={!canVerify || running} onClick={() => start('verify')}>
              {TEXT.buttons.verify}
            </Button>
            {working}
          </div>
          {run.state === 'verified' && (
            <p
              className={cn(
                'm-0 flex items-center gap-1.5 font-medium',
                run.match ? 'text-success' : 'text-destructive',
              )}
              data-verdict={run.match ? 'match' : 'no-match'}
              data-doc="verdict">
              {run.match ? (
                <CircleCheckIcon aria-hidden="true" className="size-4" />
              ) : (
                <CircleXIcon aria-hidden="true" className="size-4" />
              )}
              {run.match ? TEXT.run.verdictMatch : TEXT.run.verdictNoMatch}
            </p>
          )}
          {run.state === 'verified' && !run.match && keyed && (
            <ToolMessage role={undefined} data-secret-unknown>
              {TEXT.errors.secretUnknown}
            </ToolMessage>
          )}
        </div>
      )}

      {/* The live region below has said it: no second announcement. */}
      {run.state === 'cancelled' && <ToolMessage role={undefined}>{TEXT.run.cancelled}</ToolMessage>}
      {run.state === 'failed' && <ToolMessage tone="error">{failureWords(TEXT, run.reason)}</ToolMessage>}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      <p className="text-muted-foreground m-0 text-sm" data-kept>
        {keptWords(TEXT, status)}
      </p>
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const PasswordHashTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <PasswordHashBody {...props} />
  </ToolLanguage>
);

export default PasswordHashTool;
