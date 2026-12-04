/**
 * Signing (docs/tools/specs/jwt.md §16): the header and the payload as editable JSON, the algorithm (written into the
 * header's "alg"), the key — a shared secret for HS*, a private key for the others — and the signed token, made as the
 * person types by `crypto.subtle.sign` (an answer for older fields is dropped). The key lives in this component's state
 * only: it is never recorded (the history's `signed` kind keeps the header, the payload and the token, encrypted, with a
 * master password), saved or logged. Compact JSON and the secret's format are the tool's saved parameters: they come
 * from the tool, and a change goes back to it.
 */
import { signedDraft } from './payload';
import { WORDS, algorithmWords, failureWords, noteWords, secretFormats } from './text';
import { useText } from '@workspace/i18n/react';
import { SIGNING_ALGORITHMS, algorithmParts, headerAlg, signToken, withAlg } from '@workspace/tool-logic-jwt';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { CopyButton } from '@workspace/ui/copy-button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { ResultField } from '@workspace/ui/result-field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToolMessage, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { JwtText } from './text';
import type { SecretFormat, SignResult } from '@workspace/tool-logic-jwt';
import type { HistoryRecorder, RecordingStatus } from '@workspace/tools-host';
import type { ReactElement } from 'react';

export interface SignSeed {
  header: string;
  payload: string;
  /** A shared secret carried over from Decode (HS*): in memory only. */
  secret?: string;
}

export const DEFAULT_SEED: SignSeed = {
  header: '{\n  "alg": "HS256",\n  "typ": "JWT"\n}',
  payload: '{\n  "sub": "user-42",\n  "name": "Ada Lovelace"\n}',
};

/** How Sign signs, held by the tool (saved parameters): Compact JSON and the format of the signing secret. */
export interface SignOptions {
  compact: boolean;
  format: SecretFormat;
}

/** What the line under the page says about keeping, by the history's state now. */
const signedKept = (TEXT: JwtText, status: RecordingStatus): string =>
  status.gate !== 'on'
    ? TEXT.messages.signedKeptOff
    : status.secrets === 'unlocked'
      ? TEXT.messages.signedKeptUnlocked
      : status.secrets === 'locked'
        ? TEXT.messages.signedKeptLocked
        : TEXT.messages.signedKeptNoPassword;

export const SignView = ({
  seed,
  options: { compact, format },
  onOptions,
  recorder,
  status,
  onDecode,
}: {
  seed: SignSeed;
  options: SignOptions;
  /** The person changed an option. */
  onOptions: (change: Partial<SignOptions>) => void;
  recorder: HistoryRecorder;
  status: RecordingStatus;
  onDecode: (token: string, secret?: { text: string; format: SecretFormat }) => void;
}): ReactElement => {
  const TEXT = useText(WORDS);
  // The words are read through a ref where they must not restart work: a change of language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [header, setHeader] = useState(seed.header);
  const [payload, setPayload] = useState(seed.payload);
  const [secret, setSecret] = useState(seed.secret ?? '');
  const [privateKey, setPrivateKey] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [result, setResult] = useState<SignResult | null>(null);
  const edited = useRef(false);

  const alg = headerAlg(header);
  const listed = (SIGNING_ALGORITHMS as readonly string[]).includes(alg ?? '') ? alg : undefined;
  const hmac = (alg ?? 'HS256').startsWith('HS');

  useEffect(() => {
    let live = true;
    const key = hmac
      ? { kind: 'secret' as const, text: secret, format }
      : { kind: 'private' as const, text: privateKey };
    void signToken({ header, payload, compact, key }).then(r => {
      if (!live) return;
      setResult(r);
      // An edit that signs is recorded by the checkpoint rule: header, payload and token — never the key.
      if (r.ok && edited.current)
        recorder.change(signedDraft(words.current, { header, payload, compact, alg: r.alg, token: r.token }));
    });
    return () => {
      live = false;
    };
  }, [header, payload, compact, secret, format, privateKey, hmac, recorder]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    apply();
  };
  const signed = result?.ok ? result : null;
  const error = (field: 'header' | 'payload' | 'key') =>
    result && !result.ok && result.field === field && result.message ? failureWords(TEXT, result) : '';

  return (
    <div className="flex flex-col gap-3" data-sign>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="jwt-sign-alg">{TEXT.options.algorithm}</Label>
          <Select value={listed ?? ''} onValueChange={next => edit(() => setHeader(h => withAlg(h, next)))}>
            <SelectTrigger id="jwt-sign-alg" className="min-w-36">
              <SelectValue placeholder={TEXT.options.fromHeader} />
            </SelectTrigger>
            <SelectContent>
              {SIGNING_ALGORITHMS.map(a => (
                <SelectItem key={a} value={a}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 pb-2">
          <Checkbox
            id="jwt-sign-compact"
            checked={compact}
            onCheckedChange={v => edit(() => onOptions({ compact: v === true }))}
          />
          <Label htmlFor="jwt-sign-compact">{TEXT.options.compact}</Label>
        </div>
        {listed && (
          <p className="m-0 pb-2 text-sm text-muted-foreground" data-sign-algorithm>
            {algorithmWords(TEXT, algorithmParts(listed))}
          </p>
        )}
      </div>

      <ToolPanes className="max-md:grid-cols-1">
        <ToolPane label={TEXT.options.header} htmlFor="jwt-sign-header">
          <Textarea
            id="jwt-sign-header"
            className="min-h-28 resize-y font-mono text-code"
            spellCheck={false}
            autoComplete="off"
            value={header}
            onChange={e => {
              const value = e.target.value;
              edit(() => setHeader(value));
            }}
          />
          {error('header') && (
            <ToolMessage tone="error" role="status" data-sign-error="header">
              {error('header')}
            </ToolMessage>
          )}
        </ToolPane>
        <ToolPane label={TEXT.options.payload} htmlFor="jwt-sign-payload">
          <Textarea
            id="jwt-sign-payload"
            className="min-h-28 resize-y font-mono text-code"
            spellCheck={false}
            autoComplete="off"
            value={payload}
            onChange={e => {
              const value = e.target.value;
              edit(() => setPayload(value));
            }}
          />
          {error('payload') && (
            <ToolMessage tone="error" role="status" data-sign-error="payload">
              {error('payload')}
            </ToolMessage>
          )}
        </ToolPane>
      </ToolPanes>

      {hmac ? (
        <div className="flex flex-wrap items-center gap-2" data-sign-key="secret">
          <Label htmlFor="jwt-sign-secret">{TEXT.options.signingSecret}</Label>
          <Input
            id="jwt-sign-secret"
            className="w-96 max-w-full font-mono text-code"
            type={showSecret ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            value={secret}
            onChange={e => {
              const value = e.target.value;
              edit(() => setSecret(value));
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={TEXT.options.showSigningSecret}
            title={showSecret ? TEXT.options.hideSigningSecret : TEXT.options.showSigningSecret}
            aria-pressed={showSecret}
            onClick={() => setShowSecret(s => !s)}>
            {showSecret ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
          </Button>
          <Label htmlFor="jwt-sign-secret-format" className="ml-2 text-muted-foreground">
            {TEXT.options.signingSecretFormat}
          </Label>
          <Select value={format} onValueChange={value => edit(() => onOptions({ format: value as SecretFormat }))}>
            <SelectTrigger id="jwt-sign-secret-format" className="min-w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {secretFormats(TEXT).map(f => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <div className="flex flex-col gap-1" data-sign-key="private">
          <Label htmlFor="jwt-sign-private">{TEXT.options.privateKey}</Label>
          <Textarea
            id="jwt-sign-private"
            className="max-h-60 min-h-20 resize-y font-mono text-code break-all"
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            placeholder={TEXT.placeholders.privateKey}
            value={privateKey}
            onChange={e => {
              const value = e.target.value;
              edit(() => setPrivateKey(value));
            }}
          />
        </div>
      )}
      {error('key') && (
        <ToolMessage tone="error" role="status" data-sign-error="key">
          {error('key')}
        </ToolMessage>
      )}
      {noteWords(TEXT, signed?.notes ?? [], signed?.noteReasons).map(n => (
        <ToolMessage key={n}>{n}</ToolMessage>
      ))}

      <ToolPane
        label={TEXT.options.signedToken}
        htmlFor="jwt-signed"
        actions={
          <span className="flex gap-1">
            <CopyButton
              value={signed?.token ?? ''}
              data-copy-signed
              onCopied={() => {
                if (signed)
                  void recorder.commit(
                    signedDraft(TEXT, { header, payload, compact, alg: signed.alg, token: signed.token }),
                  );
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              disabled={!signed}
              data-decode-signed
              onClick={() => signed && onDecode(signed.token, hmac ? { text: secret, format } : undefined)}>
              {TEXT.options.decodeIt}
            </Button>
          </span>
        }>
        <ResultField
          id="jwt-signed"
          className="min-h-20 resize-y font-mono text-code break-all"
          spellCheck={false}
          value={signed?.token ?? ''}
          placeholder={TEXT.placeholders.signed}
        />
      </ToolPane>

      <p className="m-0 text-sm text-muted-foreground" data-sign-hint>
        {TEXT.messages.signHint(signedKept(TEXT, status))}
      </p>
    </div>
  );
};
