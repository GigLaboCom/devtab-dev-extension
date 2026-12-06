/**
 * The UUID / ULID tool's page (docs/tools/specs/uuid.md §8): two cards, Generate and Inspect. All rules are in
 * @workspace/tool-logic-uuid; randomness is its default source (crypto.getRandomValues through
 * @workspace/tools-shared/random), the clock `Date.now()` once per batch. The host wraps the page in the kit's ToolPage.
 *
 * History (D17, docs/tools/history.md §10): Generate and Copy commit the batch shown; an edit of the options is a
 * snapshot (`change`) once its result is there; Inspect snapshots an identifier that parsed; an entry the host asks to
 * open comes back as the options and the identifiers, or as the inspected text.
 *
 * "Copy automatically after generating" (the host's per-tool setting, docs/tools/copying.md): a press of Generate also
 * copies the whole batch, as Copy / Copy all would — never a change of Type or How many (which make a new batch too),
 * the opening of the tool or of an entry. Not recorded again: Generate committed the batch. A new batch is announced
 * politely ("5 new identifiers generated"), with what the automatic copy did in the same sentence.
 *
 * The options of Generate are saved parameters (settings.ts; docs/tools/settings.md): the tool opens with what the
 * person chose last time where the host remembers it, and its first batch is made with them; an opened entry shows its
 * own options for the visit only. How many and the custom namespace keep their text in the page; a valid one is saved.
 */
import { excerpt, generateLabel, readGeneratePayload } from './entries';
import { uuidHistory } from './history';
import { Inspect } from './Inspect';
import { uuidSettings } from './settings';
import { namespaceName, WORDS } from './text';
import { useText } from '@workspace/i18n/react';
import {
  canonical,
  ClockRangeError,
  createTimeOrderedGenerator,
  encodeUlid,
  formatUuid,
  generateBatch,
  kindLabel,
  MAX,
  MAX_COUNT,
  MAX_NAME,
  NAMESPACES,
  nameBased,
  namespaceBytes,
  NIL,
  parseCount,
  parseId,
  UlidOverflowError,
} from '@workspace/tool-logic-uuid';
import {
  HOST_WORDS,
  ToolLanguage,
  useAutoCopy,
  useRestore,
  useSavedSettings,
  useToolHistory,
} from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@workspace/ui/card';
import { Checkbox } from '@workspace/ui/checkbox';
import { CopyButton } from '@workspace/ui/copy-button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToolMessage, ToolOptions } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GeneratePayload, InspectPayload } from './entries';
import type { UuidText } from './text';
import type { GenerateType, NamespaceId, TimeOrderedGenerator, UuidFormat } from '@workspace/tool-logic-uuid';
import type { AutoCopyOutcome, HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

type RandomType = 'v4' | 'v7' | 'ulid';
type Namespace = NamespaceId | 'custom';
type Batch = { type: RandomType; bytes: Uint8Array[] };
/** Why a batch could not be made: kept as data, so a change of the language words it again. */
type Failure = 'ulid-overflow' | 'clock-range' | { other: string };

const TYPES: GenerateType[] = ['v4', 'v7', 'ulid', 'v5', 'v3', 'nil', 'max'];
const FORMATS: UuidFormat[] = ['standard', 'no-hyphens', 'braces', 'urn'];
const NAMESPACE_IDS: Namespace[] = ['dns', 'url', 'oid', 'x500', 'custom'];
/** The result field grows with its lines up to this many, then scrolls (§8). */
const MAX_ROWS = 12;

const isRandom = (type: GenerateType): type is RandomType => type === 'v4' || type === 'v7' || type === 'ulid';
const isNamed = (type: GenerateType): type is 'v3' | 'v5' => type === 'v3' || type === 'v5';

/** The screen reader's one sentence for a generation, with what the automatic copy did (nothing when it is off). */
const generatedSentence = (TEXT: UuidText, count: number, copy: AutoCopyOutcome | null): string => {
  const a = TEXT.announce;
  if (count === 1) return copy === null ? a.one : copy.ok ? a.oneCopied : a.oneNotCopied;
  return copy === null ? a.many(count) : copy.ok ? a.manyCopied(count) : a.manyNotCopied(count);
};

const failureOf = (error: unknown): Failure =>
  error instanceof UlidOverflowError
    ? 'ulid-overflow'
    : error instanceof ClockRangeError
      ? 'clock-range'
      : { other: error instanceof Error ? error.message : String(error) };

const failureWords = (TEXT: UuidText, failure: Failure): string =>
  failure === 'ulid-overflow'
    ? TEXT.errors.ulidOverflow
    : failure === 'clock-range'
      ? TEXT.errors.clockRange
      : failure.other;

const generateDraft = (TEXT: UuidText, payload: GeneratePayload): HistoryDraft => ({
  kind: 'generate',
  payload,
  label: generateLabel(TEXT, payload),
  text: excerpt([payload.name ?? '', ...payload.ids].filter(Boolean).join('\n')),
});

const inspectDraft = (TEXT: UuidText, input: string): HistoryDraft | null => {
  const parsed = parseId(input);
  if (!parsed.ok) return null;
  const payload: InspectPayload = { input };
  return {
    kind: 'inspect',
    payload,
    label: `${kindWords(TEXT, parsed.value)} · ${canonical(parsed.value)}`,
    text: excerpt(input.trim()),
  };
};

/** "UUID v7", "UUID", "ULID", "Nil UUID": what an identifier is, in a few words (a History label). */
const kindWords = (TEXT: UuidText, parsed: Parameters<typeof kindLabel>[0]): string =>
  parsed.kind === 'ulid'
    ? 'ULID'
    : parsed.special === 'nil'
      ? TEXT.entry.nil
      : parsed.special === 'max'
        ? TEXT.entry.max
        : kindLabel(parsed);

const UuidBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const HOST_TEXT = useText(HOST_WORDS);
  // Words for the effects and handlers that run later: they read the language of the moment, never record a change
  // of it.
  const words = useRef(TEXT);
  words.current = TEXT;
  const generator = useRef<TimeOrderedGenerator | null>(null);
  const saved = useSavedSettings(host, 'uuid', uuidSettings, {
    // The reset control put the options back: the fields' text follows and a new batch is made — not copied, not
    // recorded.
    onReset: defaults => {
      setCountText(String(defaults.count));
      setCustom(defaults.customNamespace);
      generate(defaults.type, defaults.count);
    },
  });
  const { type, format, uppercase, namespace } = saved.values;
  const [countText, setCountText] = useState(() => String(saved.values.count));
  const [custom, setCustom] = useState(saved.values.customNamespace);
  const [name, setName] = useState('');
  // §2.1: the tool opens with a batch in Generate — one UUID v4 by default, otherwise what the saved options make.
  const [batch, setBatch] = useState<Batch | null>(() => {
    const first = saved.values.type;
    if (!isRandom(first)) return null;
    try {
      generator.current ??= createTimeOrderedGenerator();
      return { type: first, bytes: generateBatch(first, saved.values.count, generator.current, Date.now()) };
    } catch {
      return null;
    }
  });
  const [named, setNamed] = useState<{ key: string; bytes: Uint8Array } | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [inspect, setInspect] = useState(initial ?? '');
  const [restored, setRestored] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const { history, recorder } = useToolHistory(host, 'uuid', uuidHistory);
  const autoCopy = useAutoCopy(host, 'uuid');

  const count = parseCount(countText);
  const nsBytes = useMemo(
    () => (namespace === 'custom' ? namespaceBytes(custom) : namespaceBytes(NAMESPACES[namespace])),
    [namespace, custom],
  );
  const nsKey = nsBytes ? formatUuid(nsBytes, 'standard', false) : null;
  const namedKey = isNamed(type) && nsKey ? `${type}|${nsKey}|${name}` : null;

  // v3 and v5 are recomputed as the namespace and the name change (§4): SHA-1 is WebCrypto's, so the result is async.
  useEffect(() => {
    if (!namedKey || !nsBytes || !isNamed(type)) return;
    let live = true;
    void nameBased(type === 'v3' ? 3 : 5, nsBytes, name).then(bytes => {
      if (live) setNamed({ key: namedKey, bytes });
    });
    return () => {
      live = false;
    };
  }, [namedKey, nsBytes, type, name]);

  const ids = useMemo((): string[] => {
    if (isRandom(type)) {
      if (count === null || !batch || batch.type !== type) return [];
      return batch.bytes.map(b => (type === 'ulid' ? encodeUlid(b) : formatUuid(b, format, uppercase)));
    }
    if (type === 'nil' || type === 'max') return [formatUuid(type === 'nil' ? NIL : MAX, format, uppercase)];
    return named && named.key === namedKey ? [formatUuid(named.bytes, format, uppercase)] : [];
  }, [type, count, batch, format, uppercase, named, namedKey]);
  const result = ids.join('\n');

  const payloadOf = (shown: string[]): GeneratePayload => ({
    type,
    ...(isRandom(type) && count !== null ? { count } : {}),
    format,
    uppercase,
    ...(isNamed(type) ? { namespace, ...(namespace === 'custom' ? { customNamespace: custom } : {}), name } : {}),
    ids: shown,
  });

  // An edit of the options is recorded as a snapshot once its result is shown (v3 / v5 come a moment later).
  const edited = useRef(false);
  const payload = ids.length > 0 ? payloadOf(ids) : null;
  const snapshot = payload ? JSON.stringify(payload) : '';
  useEffect(() => {
    if (!edited.current || !snapshot) return;
    edited.current = false;
    recorder.change(generateDraft(words.current, JSON.parse(snapshot) as GeneratePayload));
  }, [snapshot, recorder]);

  const generate = (next: GenerateType, n: number | null): Uint8Array[] | null => {
    if (!isRandom(next) || n === null) return null;
    try {
      generator.current ??= createTimeOrderedGenerator();
      const bytes = generateBatch(next, n, generator.current, Date.now());
      setBatch({ type: next, bytes });
      setFailure(null);
      return bytes;
    } catch (error) {
      setBatch(null);
      setFailure(failureOf(error));
      return null;
    }
  };

  const edit = (): void => {
    edited.current = true;
    setRestored(null);
  };

  const onType = (next: GenerateType): void => {
    edit();
    saved.set({ type: next });
    setFailure(null);
    const bytes = generate(next, count);
    if (bytes) setAnnouncement(generatedSentence(TEXT, bytes.length, null));
  };

  const onCount = (text: string): void => {
    edit();
    setCountText(text);
    const n = parseCount(text);
    if (n !== null) saved.set({ count: n });
    const bytes = generate(type, n);
    if (bytes) setAnnouncement(generatedSentence(TEXT, bytes.length, null));
  };

  const onGenerate = (): void => {
    const bytes = generate(type, count);
    setRestored(null);
    if (!bytes || !isRandom(type)) return;
    edited.current = false;
    const shown = bytes.map(b => (type === 'ulid' ? encodeUlid(b) : formatUuid(b, format, uppercase)));
    void recorder.commit(generateDraft(TEXT, payloadOf(shown)));
    if (!autoCopy.on) setAnnouncement(generatedSentence(TEXT, shown.length, null));
    // The whole batch, as Copy / Copy all copies it; announced once, with what the copy did.
    else
      void autoCopy
        .afterGenerate(shown.join('\n'))
        .then(o => setAnnouncement(generatedSentence(words.current, shown.length, o)));
  };

  const onInspect = (text: string): void => {
    setInspect(text);
    setRestored(null);
    const draft = inspectDraft(TEXT, text);
    if (draft) recorder.change(draft);
  };

  // Text handed over from the start page is the first inspection of this visit.
  const handed = useRef(initial);
  useEffect(() => {
    const draft = handed.current ? inspectDraft(words.current, handed.current) : null;
    if (draft) recorder.change(draft);
  }, [recorder]);

  useRestore(history, restore, opened => {
    edited.current = false;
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
    if (opened.entry.kind === 'inspect') {
      const p = (opened.payload ?? {}) as Partial<InspectPayload>;
      setInspect(typeof p.input === 'string' ? p.input : '');
    } else {
      const p = readGeneratePayload(opened.payload);
      // The entry's options for this visit; what is saved stays as it was.
      saved.visit({
        type: p.type,
        count: p.count ?? 1,
        format: p.format,
        uppercase: p.uppercase,
        namespace: p.namespace ?? 'dns',
        customNamespace: p.customNamespace ?? '',
      });
      setCountText(String(p.count ?? 1));
      setCustom(p.customNamespace ?? '');
      setName(p.name ?? '');
      setFailure(null);
      if (isRandom(p.type)) {
        const bytes = p.ids.flatMap(id => {
          const parsed = parseId(id);
          return parsed.ok ? [parsed.value.bytes] : [];
        });
        setBatch({ type: p.type, bytes });
      }
    }
    setRestored(TEXT.restore.opened(opened.label ?? TEXT.restore.anEntry));
  });

  const random = isRandom(type);
  const ulid = type === 'ulid';
  const nsError = isNamed(type) && !nsBytes;
  const refused = autoCopy.outcome?.ok === false && autoCopy.outcome.text === result;

  return (
    <div className="flex flex-col gap-3">
      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}
      <Card>
        <CardHeader>
          <CardTitle>{TEXT.generate.title}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ToolOptions>
            <Label htmlFor="uuid-type" className="text-muted-foreground">
              {TEXT.generate.type}
            </Label>
            <Select value={type} onValueChange={value => onType(value as GenerateType)}>
              <SelectTrigger id="uuid-type" className="min-w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPES.map(t => (
                  <SelectItem key={t} value={t}>
                    {TEXT.types[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {random && (
              <>
                <Label htmlFor="uuid-count" className="ml-2 text-muted-foreground">
                  {TEXT.generate.count}
                </Label>
                <Input
                  id="uuid-count"
                  className="w-24"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1000}
                  step={1}
                  spellCheck={false}
                  value={countText}
                  onChange={e => onCount(e.target.value)}
                  aria-invalid={count === null ? true : undefined}
                  aria-describedby={count === null ? 'uuid-count-error' : undefined}
                />
              </>
            )}
            <Label htmlFor="uuid-format" className="ml-2 text-muted-foreground">
              {TEXT.generate.format}
            </Label>
            <Select
              value={format}
              disabled={ulid}
              onValueChange={value => {
                edit();
                saved.set({ format: value as UuidFormat });
              }}>
              <SelectTrigger id="uuid-format" className="min-w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FORMATS.map(f => (
                  <SelectItem key={f} value={f}>
                    {f === 'no-hyphens' ? TEXT.formats.noHyphens : TEXT.formats[f]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="ml-2 flex items-center gap-2">
              <Checkbox
                id="uuid-uppercase"
                checked={uppercase}
                disabled={ulid}
                onCheckedChange={checked => {
                  edit();
                  saved.set({ uppercase: checked === true });
                }}
              />
              <Label htmlFor="uuid-uppercase" className="font-normal">
                {TEXT.generate.uppercase}
              </Label>
            </div>
          </ToolOptions>
          {random && count === null && (
            <ToolMessage id="uuid-count-error" tone="error" role="status">
              {TEXT.errors.count(MAX_COUNT)}
            </ToolMessage>
          )}

          {isNamed(type) && (
            <div className="flex flex-col gap-1">
              <ToolOptions>
                <Label htmlFor="uuid-namespace" className="text-muted-foreground">
                  {TEXT.generate.namespace}
                </Label>
                <Select
                  value={namespace}
                  onValueChange={value => {
                    edit();
                    saved.set({ namespace: value as Namespace });
                  }}>
                  <SelectTrigger id="uuid-namespace" className="min-w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NAMESPACE_IDS.map(n => (
                      <SelectItem key={n} value={n}>
                        {namespaceName(TEXT, n)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {namespace === 'custom' && (
                  <>
                    <Label htmlFor="uuid-custom" className="ml-2 text-muted-foreground">
                      {TEXT.generate.customNamespace}
                    </Label>
                    <Input
                      id="uuid-custom"
                      className="w-96 max-w-full font-mono text-code"
                      spellCheck={false}
                      autoComplete="off"
                      value={custom}
                      onChange={e => {
                        const text = e.target.value;
                        edit();
                        setCustom(text);
                        // Saved once it is a namespace (or emptied); one being typed is not.
                        if (text === '' || namespaceBytes(text)) saved.set({ customNamespace: text });
                      }}
                      aria-invalid={nsError ? true : undefined}
                      aria-describedby={nsError ? 'uuid-namespace-error' : undefined}
                    />
                  </>
                )}
              </ToolOptions>
              {nsError && (
                <ToolMessage id="uuid-namespace-error" tone="error" role="status">
                  {TEXT.errors.namespace}
                </ToolMessage>
              )}
              <div className="flex flex-col gap-1">
                <Label htmlFor="uuid-name">{TEXT.generate.name}</Label>
                <Input
                  id="uuid-name"
                  placeholder="www.example.com"
                  spellCheck={false}
                  autoComplete="off"
                  maxLength={MAX_NAME}
                  value={name}
                  onChange={e => {
                    edit();
                    setName(e.target.value);
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="cn-label">{TEXT.generate.result}</span>
              <div className="flex items-center gap-2">
                {random && (
                  <Button onClick={onGenerate} disabled={count === null}>
                    {TEXT.generate.generate}
                  </Button>
                )}
                <CopyButton
                  variant="outline"
                  value={result}
                  label={ids.length > 1 ? TEXT.generate.copyAll : TEXT.generate.copy}
                  onCopied={() => void recorder.commit(generateDraft(TEXT, payloadOf(ids)))}
                  outcome={autoCopy.outcome}
                />
              </div>
            </div>
            <Textarea
              aria-label={TEXT.generate.identifiers}
              className="min-h-0 resize-none font-mono text-code field-sizing-fixed"
              rows={Math.max(1, Math.min(ids.length, MAX_ROWS))}
              spellCheck={false}
              readOnly
              value={result}
            />
            {failure && <ToolMessage tone="error">{failureWords(TEXT, failure)}</ToolMessage>}
            {/* Read out within the announcement below, not again here. */}
            {refused && (
              <ToolMessage role={undefined} data-auto-copy="refused">
                {HOST_TEXT.autoCopy.refused}
              </ToolMessage>
            )}
            <p className="sr-only" aria-live="polite">
              {announcement}
            </p>
            {type === 'v3' && <ToolMessage>{TEXT.generate.v3Hint}</ToolMessage>}
          </div>
        </CardContent>
      </Card>

      <Inspect value={inspect} onChange={onInspect} />
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const UuidTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <UuidBody {...props} />
  </ToolLanguage>
);

export default UuidTool;
