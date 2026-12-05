/**
 * The Hex and Text tool's page (docs/tools/specs/hex-ascii.md §8): the direction, the encoding and the Text to hex
 * options in one row, the input and the result side by side, the byte count under the hex side, an error under the input
 * and notes under the result. All logic is in @workspace/tool-logic-hex-ascii. The result follows every edit up to
 * LIVE_INPUT characters and comes SETTLE_MS after the last edit above that; above MAX_TEXT_INPUT characters of text or
 * MAX_HEX_INPUT of hex the tool refuses (§12). It records into the tool history through its host: an edit snapshot (`change`) and a commit when the
 * result is taken — Copy or Swap; an entry the host asks to open comes back as the input and the options. The page frame
 * (title, summary, the history line) is the host's.
 *
 * The direction, the encoding and the Text to hex options are saved parameters (settings.ts; docs/tools/settings.md):
 * the tool opens with what the person chose last. A paste from the start page opens Hex to text and an opened entry
 * shows its own direction and options, both for the visit only. Swap is the person's change of direction, saved like any
 * other.
 */
import {
  BYTES_PER_LINE,
  ENCODINGS,
  FORMATS,
  entryLabel,
  excerpt,
  isBytesPerLine,
  isEncoding,
  isFormat,
  isMode,
} from './entries';
import { hexAsciiHistory } from './history';
import { hexAsciiSettings } from './settings';
import { WORDS, controlsWords, formatLabel, invalidWords, placedWords } from './text';
import { useText } from '@workspace/i18n/react';
import {
  LIVE_INPUT,
  MAX_HEX_INPUT,
  MAX_TEXT_INPUT,
  SETTLE_MS,
  bytesToText,
  formatBytes,
  parseHex,
  showControls,
  textToBytes,
} from '@workspace/tool-logic-hex-ascii';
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
import type { BytesPerLine, HexAsciiPayload, Mode } from './history';
import type { HexAsciiText } from './text';
import type { HexError, OutputFormat, TextEncodingId } from '@workspace/tool-logic-hex-ascii';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

interface Options {
  encoding: TextEncodingId;
  format: OutputFormat;
  uppercase: boolean;
  bytesPerLine: BytesPerLine;
}

interface Outcome {
  /** The real result: what Copy and Swap take. */
  output: string;
  /** What the result field shows: control characters as symbols (§5). */
  shown: string;
  /** Under the input. */
  error: string | null;
  /** Under the hex side; null when there are no bytes to count (an error, a refusal). */
  byteCount: number | null;
  /** Under the result, one line each. */
  notes: string[];
  /** For the history; null when there is nothing to record. */
  payload: Omit<HexAsciiPayload, 'action'> | null;
}

const EMPTY: Outcome = { output: '', shown: '', error: null, byteCount: 0, notes: [], payload: null };

const limitOf = (mode: Mode): number => (mode === 'to-hex' ? MAX_TEXT_INPUT : MAX_HEX_INPUT);

const work = (input: string, mode: Mode, options: Options, TEXT: HexAsciiText): Outcome => {
  if (input.length > limitOf(mode))
    return {
      ...EMPTY,
      byteCount: null,
      error: mode === 'to-hex' ? TEXT.errors.textTooLarge(MAX_TEXT_INPUT) : TEXT.errors.hexTooLarge(MAX_HEX_INPUT),
    };
  const base = { mode, ...options };
  const failed = (e: HexError): Outcome => ({
    ...EMPTY,
    byteCount: null,
    error: placedWords(TEXT, e),
    payload: { ...base, outcome: 'error', error: { message: e.message, line: e.line, column: e.column } },
  });
  const recorded = input === '' ? null : base;
  if (mode === 'to-hex') {
    const r = textToBytes(input, options.encoding);
    if (!r.ok) return failed(r.error);
    const output = formatBytes(r.bytes, options);
    return {
      output,
      shown: output,
      error: null,
      byteCount: r.bytes.length,
      notes: r.replacedSurrogates ? [TEXT.notes.surrogates] : [],
      payload: recorded && { ...recorded, outcome: 'ok', byteCount: r.bytes.length },
    };
  }
  const parsed = parseHex(input);
  if (!parsed.ok) return failed(parsed.error);
  const t = bytesToText(parsed.bytes, options.encoding);
  const notes = [
    t.firstInvalidByte === null ? '' : invalidWords(TEXT, options.encoding, t.firstInvalidByte),
    t.bom ? TEXT.notes.bom : '',
    t.controlCount > 0 ? controlsWords(TEXT, t.controlCount, t.c1Count) : '',
  ].filter(Boolean);
  return {
    output: t.text,
    shown: showControls(t.text),
    error: null,
    byteCount: parsed.bytes.length,
    notes,
    payload: recorded && {
      ...recorded,
      outcome: 'ok',
      byteCount: parsed.bytes.length,
      ...(t.firstInvalidByte === null ? {} : { firstInvalidByte: t.firstInvalidByte }),
    },
  };
};

const plain = (value: string): Blob => new Blob([value], { type: 'text/plain' });

const draftOf = (
  TEXT: HexAsciiText,
  input: string,
  outcome: Outcome,
  action?: 'copy' | 'swap',
): HistoryDraft | null => {
  if (input === '' || !outcome.payload) return null;
  const payload: HexAsciiPayload = { ...outcome.payload, ...(action ? { action } : {}) };
  return {
    kind: payload.mode,
    payload,
    label: entryLabel(TEXT, payload, input.length),
    text: excerpt(input, outcome.output),
    blobs: outcome.output === '' ? { input: plain(input) } : { input: plain(input), output: plain(outcome.output) },
  };
};

/** The input the result is computed from: the live one when small, the one SETTLE_MS after the last edit when large. */
const useSettled = (input: string, limit: number): string => {
  const now = input.length <= LIVE_INPUT || input.length > limit;
  const [settled, setSettled] = useState(input);
  useEffect(() => {
    if (now) {
      setSettled(input);
      return;
    }
    const timer = setTimeout(() => setSettled(input), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [input, now]);
  // A refused input needs no wait: the refusal is said at once.
  return now ? input : settled;
};

const HexAsciiBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  // What records reads the words through a ref: a change of the language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [input, setInput] = useState(initial ?? '');
  // Text handed over from the start page was recognised as hex of text (detectHex): it is there to be read, for this
  // visit; what is saved stays.
  const saved = useSavedSettings(host, 'hex-ascii', hexAsciiSettings, {
    opening: initial ? { mode: 'to-text' } : undefined,
  });
  const { mode, encoding, format, uppercase, bytesPerLine } = saved.values;
  const [restored, setRestored] = useState<
    { kind: 'refused'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null } | null
  >(null);
  const { history, recorder } = useToolHistory(host, 'hex-ascii', hexAsciiHistory);

  const source = useSettled(input, limitOf(mode));
  const outcome = useMemo(
    () => work(source, mode, { encoding, format, uppercase, bytesPerLine }, TEXT),
    [source, mode, encoding, format, uppercase, bytesPerLine, TEXT],
  );

  // A person's edit (or text handed over from the start page) is recorded once its result is there; opening an entry
  // from History is not an edit.
  const edited = useRef(Boolean(initial));
  useEffect(() => {
    if (!edited.current) return;
    const draft = draftOf(words.current, source, outcome);
    if (draft) recorder.change(draft);
    // A change of the language rewords the result but is not an edit: it records nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder, source, mode, encoding, format, uppercase, bytesPerLine, outcome.output, outcome.error]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    apply();
  };

  const take = (action: 'copy' | 'swap'): void => {
    const draft = draftOf(words.current, source, outcome, action);
    if (draft) void recorder.commit(draft);
  };

  const swappable = outcome.output !== '' && !(mode === 'to-hex' && format === 'dump');
  const swap = (): void => {
    take('swap');
    edit(() => {
      setInput(outcome.output);
      saved.set({ mode: mode === 'to-hex' ? 'to-text' : 'to-hex' });
    });
  };

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored({
        kind: 'refused',
        reason: opened.reason === 'locked' || opened.reason === 'newer-schema' ? opened.reason : 'failed',
      });
      return;
    }
    const p = (opened.payload ?? {}) as Partial<HexAsciiPayload>;
    void (opened.blobs.input?.text() ?? Promise.resolve('')).then(text => {
      edited.current = false;
      setInput(text);
      // The entry's direction and options for this visit; what is saved stays as it was.
      saved.visit({
        mode: isMode(p.mode) ? p.mode : opened.entry.kind === 'to-text' ? 'to-text' : 'to-hex',
        encoding: isEncoding(p.encoding) ? p.encoding : 'utf-8',
        format: isFormat(p.format) ? p.format : 'plain',
        uppercase: p.uppercase === true,
        bytesPerLine: isBytesPerLine(p.bytesPerLine) ? p.bytesPerLine : 0,
      });
      setRestored({ kind: 'opened', label: opened.label ?? null });
    });
  });

  const toHex = mode === 'to-hex';
  const count = (
    <ToolMessage role="status" data-part="bytes" data-doc="bytes">
      {outcome.byteCount === null ? ' ' : TEXT.bytes(outcome.byteCount)}
    </ToolMessage>
  );
  const code = 'h-90 resize-y font-mono text-code field-sizing-fixed';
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
          <ToggleGroupItem value="to-hex">{TEXT.options.toHex}</ToggleGroupItem>
          <ToggleGroupItem value="to-text">{TEXT.options.toText}</ToggleGroupItem>
        </ToggleGroup>
        <Label htmlFor="hex-ascii-encoding" className="ml-2 text-muted-foreground">
          {TEXT.options.encoding}
        </Label>
        <Select
          value={encoding}
          onValueChange={value => {
            if (isEncoding(value)) edit(() => saved.set({ encoding: value }));
          }}>
          <SelectTrigger id="hex-ascii-encoding" className="min-w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ENCODINGS.map(e => (
              <SelectItem key={e.value} value={e.value}>
                {e.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {toHex && (
          <>
            <Label htmlFor="hex-ascii-format" className="ml-2 text-muted-foreground">
              {TEXT.options.format}
            </Label>
            <Select
              value={format}
              onValueChange={value => {
                if (isFormat(value)) edit(() => saved.set({ format: value }));
              }}>
              <SelectTrigger id="hex-ascii-format" className="min-w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FORMATS.map(f => (
                  <SelectItem key={f.value} value={f.value}>
                    {formatLabel(TEXT, f.value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="ml-2 flex items-center gap-2">
              <Checkbox
                id="hex-ascii-uppercase"
                checked={uppercase}
                onCheckedChange={checked => edit(() => saved.set({ uppercase: checked === true }))}
              />
              <Label htmlFor="hex-ascii-uppercase" className="font-normal">
                {TEXT.options.uppercase}
              </Label>
            </div>
            <Label htmlFor="hex-ascii-per-line" className="ml-2 text-muted-foreground">
              {TEXT.options.perLine}
            </Label>
            <Select
              value={String(bytesPerLine)}
              disabled={format === 'dump'}
              onValueChange={value => {
                const next = Number(value);
                if (isBytesPerLine(next)) edit(() => saved.set({ bytesPerLine: next }));
              }}>
              <SelectTrigger id="hex-ascii-per-line" className="min-w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BYTES_PER_LINE.map(b => (
                  <SelectItem key={b.value} value={String(b.value)}>
                    {b.value === 0 ? TEXT.options.noWrapping : String(b.value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
        <Button variant="outline" className="ml-auto" disabled={!swappable} onClick={swap}>
          {TEXT.options.swap}
        </Button>
      </ToolOptions>

      {restoredText && <ToolMessage data-restored>{restoredText}</ToolMessage>}
      <ToolPanes>
        <ToolPane label={toHex ? TEXT.panes.text : 'Hex'} htmlFor="hex-ascii-input">
          <Textarea
            id="hex-ascii-input"
            data-doc="input"
            className={code}
            spellCheck={false}
            placeholder={toHex ? TEXT.placeholders.text : TEXT.placeholders.hex}
            value={input}
            onChange={e => {
              const next = e.target.value;
              edit(() => setInput(next));
            }}
          />
          {/* Changes while typing: colored as an error, read out politely (status), as the recipe says. */}
          <ToolMessage tone="error" role="status" data-part="error">
            {outcome.error ?? ' '}
          </ToolMessage>
          {!toHex && count}
        </ToolPane>
        <ToolPane
          doc="result"
          label={toHex ? 'Hex' : TEXT.panes.text}
          htmlFor="hex-ascii-output"
          actions={<CopyButton value={outcome.output} onCopied={() => take('copy')} />}>
          {/* The dump's columns line up only unwrapped: it scrolls sideways instead. */}
          <ResultField
            id="hex-ascii-output"
            data-doc="output"
            className={code}
            spellCheck={false}
            wrap={toHex && format === 'dump' ? 'off' : undefined}
            value={outcome.shown}
          />
          {toHex && count}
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

const HexAsciiTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <HexAsciiBody {...props} />
  </ToolLanguage>
);

export default HexAsciiTool;
