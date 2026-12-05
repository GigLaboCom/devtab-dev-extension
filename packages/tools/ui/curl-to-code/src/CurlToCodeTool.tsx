/**
 * The cURL to Code tool's page (docs/tools/specs/curl-to-code.md §8): Target, the command and the code side by side,
 * the command's state under it (an error is a link to its place), the warnings and the credentials note under the code.
 * Up to LIVE_INPUT characters the code follows every change, written on the page; above it Convert (or Ctrl+Enter)
 * works in the worker of the client's family (runner.ts); above MAX_INPUT the command is refused (§12). A client's
 * writer is loaded the first time the client is chosen (the page opens with JavaScript's), so the page holds only the
 * writers it was asked for. The command is text: nothing is
 * sent, no address is fetched or resolved, nothing is run. All logic is in @workspace/tool-logic-curl-to-code.
 *
 * History (D17): one secret kind through the host — `converted`: the command, the language and the code. An edit with
 * a result is a `change`; Copy and Convert are a `commit`. The history keeps them only encrypted, with a master password
 * set and unlocked; the line under the panes says which applies now. An entry opened from History brings the command and
 * the language back and records nothing. The page frame (title, summary, the history line) is the host's.
 *
 * Target is a saved parameter (settings.ts; docs/tools/settings.md): the page opens on the client the person chose last
 * time where the host remembers it; an opened entry shows its own client for the visit without changing what is saved.
 */
import { draftOf, readPayload } from './entries';
import { curlToCodeHistory } from './history';
import { createRunner } from './runner';
import { curlToCodeSettings } from './settings';
import { WORDS, curlReasonWords, groupWords, warningWords } from './text';
import { useText } from '@workspace/i18n/react';
import {
  LIVE_INPUT,
  MAX_INPUT,
  TARGET_GROUPS,
  curlToCode,
  isTarget,
  loadGenerator,
} from '@workspace/tool-logic-curl-to-code';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { CopyButton } from '@workspace/ui/copy-button';
import { InputField } from '@workspace/ui/input-field';
import { Label } from '@workspace/ui/label';
import { ResultField } from '@workspace/ui/result-field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/select';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { CircleAlertIcon, KeyRoundIcon, TriangleAlertIcon } from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CurlText } from './text';
import type { CodeResult, Generator, Target } from '@workspace/tool-logic-curl-to-code';
import type { RecordingStatus, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

// §8 says api.example.com; the build allows only example.com among hosts in shipped code (validate-build.sh, Check 11).
const PLACEHOLDER = "curl https://example.com/users -H 'Accept: application/json'";

/** What the page says about keeping commands, in the words of the host's history line for secrets (§15). */
const keptSentence = (TEXT: CurlText, status: RecordingStatus): string =>
  status.gate !== 'on'
    ? TEXT.hint.historyOff
    : status.secrets === 'unlocked'
      ? TEXT.hint.unlocked
      : status.secrets === 'locked'
        ? TEXT.hint.locked
        : TEXT.hint.noPassword;

interface Ran {
  text: string;
  target: Target;
  result: CodeResult;
}

const CurlToCodeBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const [command, setCommand] = useState(initial ?? '');
  const saved = useSavedSettings(host, 'curl-to-code', curlToCodeSettings);
  const { target } = saved.values;
  const [writers, setWriters] = useState<Partial<Record<Target, Generator>>>({});
  const [ran, setRan] = useState<Ran | null>(null);
  const [working, setWorking] = useState<{ text: string; target: Target } | null>(null);
  const [message, setMessage] = useState<
    { kind: 'not-loaded'; target: Target; detail: string } | { kind: 'stopped'; detail: string } | null
  >(null);
  const [restored, setRestored] = useState<
    { kind: 'refused'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null } | null
  >(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const { history, recorder, status } = useToolHistory(host, 'curl-to-code', curlToCodeHistory);

  const runner = useMemo(() => createRunner(), []);
  useEffect(() => () => runner.dispose(), [runner]);

  const blank = command.trim() === '';
  const tooLarge = command.length > MAX_INPUT;
  const large = !tooLarge && command.length > LIVE_INPUT;

  // The chosen client's writer, loaded on first need (a part of its own per family of clients).
  const writer = writers[target];
  useEffect(() => {
    if (writer) return;
    let current = true;
    loadGenerator(target).then(
      loaded => current && setWriters(w => ({ ...w, [target]: loaded })),
      (error: unknown) => current && setMessage({ kind: 'not-loaded', target, detail: String(error) }),
    );
    return () => void (current = false);
  }, [target, writer]);

  // Live up to LIVE_INPUT (§12): tens of milliseconds at most.
  const live = useMemo(
    () => (blank || tooLarge || large || !writer ? null : curlToCode(command, writer)),
    [command, writer, blank, tooLarge, large],
  );
  const current = live ?? (ran && ran.text === command && ran.target === target ? ran.result : null);

  // A change while Convert is under way makes it out of date: stop it.
  useEffect(() => {
    if (working && (working.text !== command || working.target !== target)) {
      runner.cancel();
      setWorking(null);
    }
  }, [command, target, working, runner]);

  // A person's edit — or the text handed over from the start page — is recorded once it has code; opening an entry is not.
  const edited = useRef(Boolean(initial));
  const code = current?.ok ? current.text : '';
  useEffect(() => {
    if (edited.current && live?.ok && live.text !== '') recorder.change(draftOf(command, target, live.text));
  }, [recorder, live, command, target]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    setMessage(null);
    apply();
  };

  const convert = useCallback((): void => {
    if (!large || working) return;
    const job = { text: command, target };
    setWorking(job);
    runner.run(job).then(
      result => {
        if (!result) return;
        setRan({ ...job, result });
        setWorking(null);
        if (result.ok && result.text !== '') void recorder.commit(draftOf(job.text, job.target, result.text));
      },
      (error: unknown) => {
        setWorking(null);
        setMessage({ kind: 'stopped', detail: error instanceof Error ? error.message : String(error) });
      },
    );
  }, [large, working, command, target, runner, recorder]);

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored({
        kind: 'refused',
        reason: opened.reason === 'locked' || opened.reason === 'newer-schema' ? opened.reason : 'failed',
      });
      return;
    }
    const payload = readPayload(opened.payload);
    const blob = opened.blobs.command;
    if (!payload || !blob) {
      setRestored({ kind: 'refused', reason: 'failed' });
      return;
    }
    void blob.text().then(text => {
      edited.current = false;
      setMessage(null);
      setCommand(text);
      saved.visit({ target: payload.target });
      setRestored({ kind: 'opened', label: opened.label ?? null });
    });
  });

  const goTo = (offset: number, line: number): void => {
    const el = field.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(offset, offset);
    const height = Number.parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.scrollTop = Math.max(0, (line - 1) * height - el.clientHeight / 3);
  };

  let state: ReactElement | string = ' ';
  let tone: 'error' | 'note' = 'note';
  if (message)
    [state, tone] = [
      message.kind === 'not-loaded'
        ? TEXT.status.writerNotLoaded(message.target, message.detail)
        : TEXT.status.convertStopped(message.detail),
      'error',
    ];
  else if (tooLarge) [state, tone] = [TEXT.status.tooLarge(MAX_INPUT), 'error'];
  else if (!blank && !current && large) state = TEXT.status.large;
  else if (current && !current.ok) {
    const { line, column, reason: what, offset } = current.error;
    tone = 'error';
    state = (
      <Button
        variant="link"
        size="sm"
        className="h-auto p-0 text-destructive"
        data-part="error"
        onClick={() => goTo(offset, line)}>
        <CircleAlertIcon aria-hidden="true" />
        {TEXT.status.error(line, column, curlReasonWords(TEXT, what))}
      </Button>
    );
  }

  const warnings = current?.ok ? current.reasons : [];
  const restoredText = restored
    ? restored.kind === 'opened'
      ? restored.label !== null
        ? TEXT.restore.opened(restored.label)
        : TEXT.restore.openedUnnamed
      : restored.reason === 'locked'
        ? TEXT.restore.locked
        : restored.reason === 'newer-schema'
          ? TEXT.restore.newerSchema
          : TEXT.restore.failed
    : null;
  const credentials = current?.ok === true && current.hasCredentials;
  const area = 'h-90 resize-y font-mono text-code field-sizing-fixed [tab-size:4]';

  return (
    <div className="flex flex-col gap-3">
      <ToolOptions>
        <Label htmlFor="curl-to-code-target" className="text-muted-foreground">
          {TEXT.options.target}
        </Label>
        <Select
          value={target}
          onValueChange={value => {
            if (isTarget(value) && value !== target) edit(() => saved.set({ target: value }));
          }}>
          <SelectTrigger id="curl-to-code-target" className="min-w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TARGET_GROUPS.map((group, i) => (
              <Fragment key={group.label}>
                {i > 0 && <SelectSeparator />}
                <SelectGroup>
                  <SelectLabel>{groupWords(TEXT, group.label)}</SelectLabel>
                  {group.targets.map(t => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </Fragment>
            ))}
          </SelectContent>
        </Select>
        {large && (
          <Button className="ml-2" disabled={working !== null} onClick={convert}>
            {working ? TEXT.buttons.working : TEXT.buttons.convert}
          </Button>
        )}
      </ToolOptions>

      {restoredText && <ToolMessage data-restored>{restoredText}</ToolMessage>}
      <ToolPanes>
        <ToolPane label={TEXT.panes.command} htmlFor="curl-to-code-input">
          <InputField
            ref={field}
            id="curl-to-code-input"
            className={area}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            placeholder={PLACEHOLDER}
            value={command}
            onValueChange={next => edit(() => setCommand(next))}
            onKeyDown={e => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && large) {
                e.preventDefault();
                convert();
              }
            }}
          />
          {/* Changes while typing: read out politely (status), never as an alert on every keystroke. */}
          <ToolMessage tone={tone} role="status" data-part="status" data-doc="status">
            {state}
          </ToolMessage>
        </ToolPane>
        <ToolPane
          label={TEXT.panes.code}
          htmlFor="curl-to-code-output"
          actions={
            <CopyButton
              value={code}
              onCopied={() => {
                if (code !== '') void recorder.commit(draftOf(command, target, code));
              }}
            />
          }>
          <ResultField
            id="curl-to-code-output"
            className={area}
            spellCheck={false}
            value={code}
            data-client={writer ? target : undefined}
          />
          <ul
            role="status"
            className="m-0 flex min-h-5 list-none flex-col gap-1 p-0 text-sm"
            data-part="warnings"
            data-doc="warnings">
            {warnings.map(w => {
              const text = warningWords(TEXT, w);
              return (
                <li key={text} className="flex items-start gap-1.5" data-part="warning">
                  <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
                  <span>{text}</span>
                </li>
              );
            })}
            {credentials && (
              <li className="flex items-start gap-1.5 text-muted-foreground" data-part="credentials">
                <KeyRoundIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{TEXT.credentials.note}</span>
              </li>
            )}
          </ul>
        </ToolPane>
      </ToolPanes>
      <p className="m-0 text-sm text-muted-foreground" data-hint>
        {TEXT.hint.line(keptSentence(TEXT, status))}
      </p>
    </div>
  );
};

const CurlToCodeTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <CurlToCodeBody {...props} />
  </ToolLanguage>
);

export default CurlToCodeTool;
