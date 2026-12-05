/**
 * The Base64 tool's page (docs/tools/specs/base64.md §8): the direction and the Encode options, input and result side
 * by side, an error under the input and notes under the result. All logic is in @workspace/tool-logic-base64. The result
 * follows every edit up to LIVE_INPUT characters, 300 ms after the last edit up to MAX_INPUT, and above that the tool
 * refuses (§12). It records into the tool history through its host: an edit snapshot of the input, the options and the
 * result (`change`), and a commit when the result is taken — Copy or Swap; an entry the host asks to open comes back as
 * the input and the options. The page frame (title, summary, the history line) is the host's.
 *
 * The direction and the options are saved parameters (settings.ts; docs/tools/settings.md): the tool opens with what
 * the person chose last time where the host remembers it; a paste opens Decode and an opened entry shows its own
 * options, both for the visit only. Swap is the person's change of direction, saved like any other.
 *
 * Its words are in the language its host hands it (`ToolHost.locale`, D55; none: English): the root puts it into the
 * context, and the body and the kit's components read their words from there (./text.ts).
 */
import { entryLabel, excerpt, isAlphabet, isLineLength, isMode } from './entries';
import { base64History } from './history';
import { base64Settings } from './settings';
import { reasonWords, WORDS } from './text';
import { useText } from '@workspace/i18n/react';
import { LIVE_INPUT, MAX_INPUT, SETTLE_MS, decodeText, defaultPadding, encodeText } from '@workspace/tool-logic-base64';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { CopyButton } from '@workspace/ui/copy-button';
import { Label } from '@workspace/ui/label';
import { ResultField } from '@workspace/ui/result-field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Base64Payload, LineLength, Mode } from './history';
import type { Base64Text } from './text';
import type { Base64Options } from '@workspace/tool-logic-base64';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

/** The line lengths offered; 0 is named in the tool's language when drawn. */
const LINE_LENGTHS: readonly LineLength[] = [0, 64, 76];

interface Outcome {
  output: string;
  /** Under the input. */
  error: string | null;
  /** Under the result, one line each. */
  notes: string[];
  /** The result is text Swap can take back (not hex, not an error). */
  swappable: boolean;
  /** For the history; null when there is nothing to record. */
  payload: Omit<Base64Payload, 'action'> | null;
}

const EMPTY: Outcome = { output: '', error: null, notes: [], swappable: false, payload: null };

const work = (TEXT: Base64Text, input: string, mode: Mode, options: Base64Options): Outcome => {
  if (input.length > MAX_INPUT) return { ...EMPTY, error: TEXT.messages.tooLarge(MAX_INPUT) };
  if (mode === 'encode') {
    const output = encodeText(input, options);
    return {
      output,
      error: null,
      notes: [],
      swappable: output !== '',
      payload: { mode, ...options, outcome: 'text' },
    };
  }
  const base = { mode, ...options };
  const result = decodeText(input);
  if (!result.ok) {
    const { message, reason, line, column } = result.error;
    const placed = line !== undefined && column !== undefined;
    const words = reasonWords(TEXT, reason);
    return {
      ...EMPTY,
      error: placed ? TEXT.messages.at(line, column, words) : words,
      payload: { ...base, outcome: 'error', error: placed ? { message, line, column } : { message } },
    };
  }
  if (result.kind === 'hex')
    return {
      output: result.text,
      error: null,
      notes: [TEXT.messages.notUtf8(result.byteCount)],
      swappable: false,
      payload: { ...base, outcome: 'hex', byteCount: result.byteCount },
    };
  return {
    output: result.text,
    error: null,
    notes: result.bom ? [TEXT.messages.bom] : [],
    swappable: result.text !== '',
    payload: { ...base, outcome: 'text' },
  };
};

const plain = (value: string): Blob => new Blob([value], { type: 'text/plain' });

const draftOf = (TEXT: Base64Text, input: string, outcome: Outcome, action?: 'copy' | 'swap'): HistoryDraft | null => {
  if (input === '' || !outcome.payload) return null;
  const payload: Base64Payload = { ...outcome.payload, ...(action ? { action } : {}) };
  return {
    kind: payload.mode,
    payload,
    label: entryLabel(TEXT, payload, input.length),
    text: excerpt(input, outcome.output),
    blobs: outcome.output === '' ? { input: plain(input) } : { input: plain(input), output: plain(outcome.output) },
  };
};

/** The input the result is computed from: the live one when small, the one 300 ms after the last edit when large. */
const useSettled = (input: string): string => {
  const [settled, setSettled] = useState(input);
  useEffect(() => {
    if (input.length <= LIVE_INPUT || input.length > MAX_INPUT) {
      setSettled(input);
      return;
    }
    const timer = setTimeout(() => setSettled(input), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [input]);
  // A refused input needs no wait: the refusal is said at once.
  return input.length <= LIVE_INPUT || input.length > MAX_INPUT ? input : settled;
};

const Base64Body = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const [input, setInput] = useState(initial ?? '');
  // Text handed over from the start page was recognised as Base64 (detectBase64): it is there to be decoded.
  const saved = useSavedSettings(host, 'base64', base64Settings, { opening: initial ? { mode: 'decode' } : undefined });
  const { mode, alphabet, padding, lineLength } = saved.values;
  const [restored, setRestored] = useState<string | null>(null);
  const { history, recorder } = useToolHistory(host, 'base64', base64History);

  const source = useSettled(input);
  const outcome = useMemo(
    () => work(TEXT, source, mode, { alphabet, padding, lineLength }),
    [TEXT, source, mode, alphabet, padding, lineLength],
  );

  // A person's edit (or text handed over from the start page) is recorded once its result is there; opening an entry
  // from History is not an edit, and neither is a change of the host's language (the words are read, not followed).
  const edited = useRef(Boolean(initial));
  const shown = useRef({ TEXT, outcome });
  shown.current = { TEXT, outcome };
  useEffect(() => {
    if (!edited.current) return;
    const draft = draftOf(shown.current.TEXT, source, shown.current.outcome);
    if (draft) recorder.change(draft);
  }, [recorder, source, mode, alphabet, padding, lineLength]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    apply();
  };

  const take = (action: 'copy' | 'swap'): void => {
    const draft = draftOf(TEXT, source, outcome, action);
    if (draft) void recorder.commit(draft);
  };

  const swap = (): void => {
    take('swap');
    edit(() => {
      setInput(outcome.output);
      saved.set({ mode: mode === 'encode' ? 'decode' : 'encode' });
    });
  };

  useRestore(history, restore, opened => {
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
    const p = (opened.payload ?? {}) as Partial<Base64Payload>;
    void (opened.blobs.input?.text() ?? Promise.resolve('')).then(text => {
      edited.current = false;
      setInput(text);
      // The entry's direction and options for this visit; what is saved stays as it was.
      saved.visit({
        mode: isMode(p.mode) ? p.mode : opened.entry.kind === 'decode' ? 'decode' : 'encode',
        alphabet: isAlphabet(p.alphabet) ? p.alphabet : 'standard',
        padding:
          typeof p.padding === 'boolean' ? p.padding : defaultPadding(isAlphabet(p.alphabet) ? p.alphabet : 'standard'),
        lineLength: isLineLength(p.lineLength) ? p.lineLength : 0,
      });
      setRestored(TEXT.restore.opened(opened.label ?? TEXT.restore.anEntry));
    });
  });

  const code = 'h-90 resize-y font-mono text-code field-sizing-fixed';
  return (
    <div className="flex flex-col gap-3">
      <ToolOptions>
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-label={TEXT.options.direction}
          value={mode}
          onValueChange={value => {
            if (isMode(value) && value !== mode) edit(() => saved.set({ mode: value }));
          }}>
          <ToggleGroupItem value="encode">{TEXT.options.encode}</ToggleGroupItem>
          <ToggleGroupItem value="decode">{TEXT.options.decode}</ToggleGroupItem>
        </ToggleGroup>
        {mode === 'encode' ? (
          <>
            <Label htmlFor="base64-alphabet" className="ml-2 text-muted-foreground">
              {TEXT.options.alphabet}
            </Label>
            <Select
              value={alphabet}
              onValueChange={value => {
                if (!isAlphabet(value)) return;
                // The alphabet brings its usual padding: the person's change of both.
                edit(() => saved.set({ alphabet: value, padding: defaultPadding(value) }));
              }}>
              <SelectTrigger id="base64-alphabet" className="min-w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="standard">{TEXT.options.standard}</SelectItem>
                <SelectItem value="url">{TEXT.options.urlSafe}</SelectItem>
              </SelectContent>
            </Select>
            <div className="ml-2 flex items-center gap-2">
              <Checkbox
                id="base64-padding"
                checked={padding}
                onCheckedChange={checked => edit(() => saved.set({ padding: checked === true }))}
              />
              <Label htmlFor="base64-padding" className="font-normal">
                {TEXT.options.padding}
              </Label>
            </div>
            <Label htmlFor="base64-line-length" className="ml-2 text-muted-foreground">
              {TEXT.options.lineLength}
            </Label>
            <Select
              value={String(lineLength)}
              onValueChange={value => {
                const next = Number(value);
                if (isLineLength(next)) edit(() => saved.set({ lineLength: next }));
              }}>
              <SelectTrigger id="base64-line-length" className="min-w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LINE_LENGTHS.map(length => (
                  <SelectItem key={length} value={String(length)}>
                    {length === 0 ? TEXT.options.noWrapping : String(length)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        ) : (
          <p className="m-0 ml-2 text-sm text-muted-foreground">{TEXT.options.accepts}</p>
        )}
        <Button variant="outline" className="ml-auto" disabled={!outcome.swappable} onClick={swap}>
          {TEXT.options.swap}
        </Button>
      </ToolOptions>

      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}
      <ToolPanes>
        <ToolPane label={TEXT.panes.input} htmlFor="base64-input">
          <Textarea
            id="base64-input"
            className={code}
            spellCheck={false}
            placeholder={mode === 'encode' ? TEXT.panes.toEncode : TEXT.panes.toDecode}
            value={input}
            onChange={e => {
              const next = e.target.value;
              edit(() => setInput(next));
            }}
          />
          {/* Changes while typing: colored as an error, read out politely (status), as the JSON tool does. */}
          <ToolMessage tone="error" role="status" data-part="error" data-doc="status">
            {outcome.error ?? ' '}
          </ToolMessage>
        </ToolPane>
        <ToolPane
          label={TEXT.panes.result}
          doc="result"
          htmlFor="base64-output"
          actions={<CopyButton value={outcome.output} onCopied={() => take('copy')} />}>
          <ResultField id="base64-output" className={code} spellCheck={false} value={outcome.output} />
          {outcome.notes.length === 0 ? (
            <ToolMessage data-part="note" />
          ) : (
            outcome.notes.map(note => (
              <ToolMessage key={note} data-part="note">
                {note}
              </ToolMessage>
            ))
          )}
        </ToolPane>
      </ToolPanes>
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const Base64Tool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <Base64Body {...props} />
  </ToolLanguage>
);

export default Base64Tool;
