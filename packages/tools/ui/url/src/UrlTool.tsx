/**
 * The URL tool's page (docs/tools/specs/url.md §8): Encode and Decode — input and result side by side, recomputed as
 * you type; Parse — the URL, the normalized URL, its parts and its query parameters. The host wraps it in the kit's
 * ToolPage (title, summary, the history line); this is the body. Logic: @workspace/tool-logic-url. History: through the
 * host — `recorder.change` when a person edits the text, the mode or its option, `recorder.commit` on Swap and when the
 * result is copied; `useRestore` opens an entry the host asks for. Nothing typed here becomes a link or is fetched.
 *
 * The mode and its options are saved parameters (settings.ts; docs/tools/settings.md): the tool opens with what the
 * person chose last time where the host remembers it; a paste opens the mode that recognised it and an opened entry
 * shows its own mode and options, both for the visit only. Swap is the person's change of mode, saved like any other.
 */
import { urlHistory } from './history';
import { carriesCredentials, excerpt, isMode, isStyle, urlLabel } from './record';
import { urlSettings } from './settings';
import { partName, reasonWords, WORDS } from './text';
import { useText } from '@workspace/i18n/react';
import {
  decodeUrl,
  detectedMode,
  encodeUrl,
  isBlankUrl,
  LIVE_INPUT,
  MAX_INPUT,
  MAX_PARAM_ROWS,
  MAX_PARSE_INPUT,
  paramsToJson,
  parseUrl,
} from '@workspace/tool-logic-url';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { CopyButton } from '@workspace/ui/copy-button';
import { Label } from '@workspace/ui/label';
import { ResultField } from '@workspace/ui/result-field';
import { ResultRow, ResultRows } from '@workspace/ui/result-row';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@workspace/ui/table';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { UrlMode, UrlStyle } from './history';
import type { UrlPayload } from './record';
import type { UrlText } from './text';
import type { ParseResult, QueryParam } from '@workspace/tool-logic-url';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

const STYLES: UrlStyle[] = ['component', 'form', 'whole'];

/** How long an icon copy button shows its check (§8). */
const ICON_RESET_MS = 1500;
/** Encode and Decode above LIVE_INPUT: recomputed this long after the last change (§12). */
const SETTLE_MS = 300;

const text = (value: string): Blob => new Blob([value], { type: 'text/plain' });

/** What a decoding noted, as data: a change of the language words it again. */
type Note = { malformed: number } | 'invalid-utf8';

interface Coded {
  result: string;
  notes: Note[];
  tooLarge: boolean;
}

const TOO_LARGE: Coded = { result: '', notes: [], tooLarge: true };

const code = (source: string, mode: 'encode' | 'decode', style: UrlStyle, plusAsSpace: boolean): Coded => {
  if (source.length > MAX_INPUT) return TOO_LARGE;
  if (mode === 'encode') return { result: encodeUrl(source, style), notes: [], tooLarge: false };
  const decoded = decodeUrl(source, { plusAsSpace });
  const notes: Note[] = [];
  if (decoded.malformed > 0) notes.push({ malformed: decoded.malformed });
  if (decoded.invalidUtf8) notes.push('invalid-utf8');
  return { result: decoded.text, notes, tooLarge: false };
};

type Parsed = { state: 'blank' } | { state: 'too-long' } | ({ state: 'parsed' } & ParseResult);

const parse = (input: string): Parsed => {
  if (input.length > MAX_PARSE_INPUT) return { state: 'too-long' };
  if (isBlankUrl(input)) return { state: 'blank' };
  return { state: 'parsed', ...parseUrl(input) };
};

const styleWords = (TEXT: UrlText, style: UrlStyle): string =>
  style === 'component'
    ? TEXT.options.styleComponent
    : style === 'form'
      ? TEXT.options.styleForm
      : TEXT.options.styleWhole;

const noteWords = (TEXT: UrlText, note: Note): string =>
  note === 'invalid-utf8' ? TEXT.messages.invalidUtf8 : TEXT.messages.malformed(note.malformed);

const Muted = ({ children }: { children: string }): ReactElement => (
  <span className="font-sans text-sm text-muted-foreground">{children}</span>
);

const ParamsTable = ({ TEXT, params }: { TEXT: UrlText; params: readonly QueryParam[] }): ReactElement => (
  <Table aria-label={TEXT.parse.queryTable}>
    <TableHeader>
      <TableRow>
        <TableHead className="w-10">{TEXT.parse.number}</TableHead>
        <TableHead>{TEXT.parse.name}</TableHead>
        <TableHead>{TEXT.parse.value}</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {params.slice(0, MAX_PARAM_ROWS).map((p, i) => (
        <TableRow key={i}>
          <TableCell className="text-muted-foreground tabular-nums">{i + 1}</TableCell>
          <TableCell className="font-mono text-code break-all">
            {p.name === '' ? <Muted>{TEXT.parse.empty}</Muted> : p.name}
          </TableCell>
          <TableCell>
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 font-mono text-code break-all">
                {p.value === '' ? <Muted>{TEXT.parse.empty}</Muted> : p.value}
              </span>
              {p.value !== '' && (
                <CopyButton
                  icon
                  value={p.value}
                  label={TEXT.parse.copyValue(p.name === '' ? TEXT.parse.empty : p.name)}
                  resetAfterMs={ICON_RESET_MS}
                />
              )}
            </div>
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

const UrlBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  // Words for the effects that run later: they read the language of the moment, never record a change of it.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [input, setInput] = useState(initial ?? '');
  // Text handed over from the start page opens in the mode that recognised it (§7: a URL — Parse, %XX — Decode).
  const [handedMode] = useState(() => (initial ? detectedMode(initial) : undefined));
  const saved = useSavedSettings(host, 'url', urlSettings, { opening: handedMode ? { mode: handedMode } : undefined });
  const { mode, style, plusAsSpace } = saved.values;
  const [restored, setRestored] = useState<string | null>(null);
  const { history, recorder } = useToolHistory(host, 'url', urlHistory);

  // Above LIVE_INPUT, Encode and Decode wait for the typing to stop.
  const live = mode === 'parse' || input.length <= LIVE_INPUT;
  const [settled, setSettled] = useState(input);
  useEffect(() => {
    if (live) {
      setSettled(input);
      return;
    }
    const timer = setTimeout(() => setSettled(input), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [input, live]);
  const source = live ? input : settled;
  // The refusal is at once: only a computation waits.
  const tooLarge = mode !== 'parse' && input.length > MAX_INPUT;

  const coded = useMemo(
    () => (mode === 'parse' ? null : tooLarge ? TOO_LARGE : code(source, mode, style, plusAsSpace)),
    [source, mode, style, plusAsSpace, tooLarge],
  );
  const parsed = useMemo(() => (mode === 'parse' ? parse(input) : null), [mode, input]);
  const ok = parsed?.state === 'parsed' && parsed.ok ? parsed : null;
  const result = coded ? coded.result : (ok?.href ?? '');
  const json = useMemo(() => (ok && ok.params.length > 0 ? paramsToJson(ok.params) : ''), [ok]);

  // What the history keeps of the current state: the text, the mode with its option, the result.
  const draft = useMemo((): HistoryDraft | null => {
    if (mode === 'parse' ? !ok : source === '' || tooLarge) return null;
    const payload: UrlPayload = { mode, style, plusAsSpace };
    const hostname = ok?.parts.find(p => p.key === 'hostname')?.value;
    return {
      kind: carriesCredentials(source, result) ? 'credentials' : mode,
      payload,
      label: urlLabel(words.current, payload, source, hostname),
      text: excerpt(source),
      blobs: result === '' ? { input: text(source) } : { input: text(source), output: text(result) },
    };
  }, [mode, style, plusAsSpace, source, result, ok, tooLarge]);

  // A snapshot only after a person's edit (handed text counts as one), never after an entry is opened.
  const edited = useRef(Boolean(initial));
  useEffect(() => {
    if (edited.current && draft) recorder.change(draft);
  }, [recorder, draft]);
  const commit = (): void => {
    if (draft) void recorder.commit(draft);
  };

  const edit = (next: { input?: string; mode?: UrlMode; style?: UrlStyle; plusAsSpace?: boolean }): void => {
    edited.current = true;
    setRestored(null);
    if (next.input !== undefined) setInput(next.input);
    // The mode and options the person chose: shown and saved.
    if (next.mode !== undefined || next.style !== undefined || next.plusAsSpace !== undefined)
      saved.set({
        ...(next.mode !== undefined && { mode: next.mode }),
        ...(next.style !== undefined && { style: next.style }),
        ...(next.plusAsSpace !== undefined && { plusAsSpace: next.plusAsSpace }),
      });
  };

  // Swap: the result becomes the input, Encode ↔ Decode; the options stay as they are (§4).
  const swap = (): void => {
    commit();
    edit({ input: result, mode: mode === 'encode' ? 'decode' : 'encode' });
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
    const p = (opened.payload ?? {}) as Partial<UrlPayload>;
    void (opened.blobs.input?.text() ?? Promise.resolve('')).then(source => {
      edited.current = false;
      setInput(source);
      setSettled(source);
      // The entry's mode and options for this visit; what is saved stays as it was.
      saved.visit({
        mode: isMode(p.mode) ? p.mode : 'encode',
        style: isStyle(p.style) ? p.style : 'component',
        plusAsSpace: p.plusAsSpace === true,
      });
      setRestored(TEXT.restore.opened(opened.label ?? TEXT.restore.anEntry));
    });
  });

  const field = (className: string, rows?: number): ReactElement => (
    <Textarea
      id="url-input"
      className={className}
      rows={rows}
      spellCheck={false}
      placeholder={TEXT.placeholders[mode]}
      value={input}
      onChange={e => edit({ input: e.target.value })}
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <ToolOptions>
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-label={TEXT.options.mode}
          value={mode}
          onValueChange={value => {
            if (isMode(value)) edit({ mode: value });
          }}>
          <ToggleGroupItem value="encode">{TEXT.options.encode}</ToggleGroupItem>
          <ToggleGroupItem value="decode">{TEXT.options.decode}</ToggleGroupItem>
          <ToggleGroupItem value="parse">{TEXT.options.parse}</ToggleGroupItem>
        </ToggleGroup>
        {mode === 'encode' && (
          <>
            <Label htmlFor="url-style" className="ml-2 text-muted-foreground">
              {TEXT.options.encodeAs}
            </Label>
            <Select
              value={style}
              onValueChange={value => {
                if (isStyle(value)) edit({ style: value });
              }}>
              <SelectTrigger id="url-style" className="min-w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STYLES.map(s => (
                  <SelectItem key={s} value={s}>
                    {styleWords(TEXT, s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
        {mode === 'decode' && (
          <div className="ml-2 flex items-center gap-2">
            <Checkbox
              id="url-plus"
              checked={plusAsSpace}
              onCheckedChange={checked => edit({ plusAsSpace: checked === true })}
            />
            <Label htmlFor="url-plus" className="font-normal">
              {TEXT.options.plusAsSpace}
            </Label>
          </div>
        )}
        {mode !== 'parse' && (
          <Button variant="outline" className="ml-auto" disabled={result === ''} onClick={swap}>
            {TEXT.options.swap}
          </Button>
        )}
      </ToolOptions>

      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}

      {coded && (
        <ToolPanes>
          <ToolPane label={TEXT.panes.input} htmlFor="url-input">
            {field('h-90 resize-y font-mono text-code field-sizing-fixed')}
            <ToolMessage tone={coded.tooLarge ? 'error' : 'note'}>
              {coded.tooLarge ? TEXT.messages.tooLarge(MAX_INPUT) : null}
            </ToolMessage>
          </ToolPane>
          <ToolPane
            label={TEXT.panes.result}
            htmlFor="url-output"
            actions={<CopyButton value={result} onCopied={commit} />}>
            <ResultField
              id="url-output"
              className="h-90 resize-y font-mono text-code field-sizing-fixed"
              spellCheck={false}
              value={result}
            />
            {coded.notes.length === 0 ? (
              <ToolMessage />
            ) : (
              coded.notes.map(note => {
                const sentence = noteWords(TEXT, note);
                return <ToolMessage key={sentence}>{sentence}</ToolMessage>;
              })
            )}
          </ToolPane>
        </ToolPanes>
      )}

      {parsed && (
        <>
          <ToolPane label={TEXT.panes.url} htmlFor="url-input">
            {field('resize-y font-mono text-code field-sizing-fixed', 4)}
            {/* Live while typing: an error is read out politely (status), not as an alert on every keystroke. */}
            {parsed.state === 'too-long' ? (
              <ToolMessage tone="error" role="status">
                {TEXT.messages.tooLong(MAX_PARSE_INPUT)}
              </ToolMessage>
            ) : parsed.state === 'parsed' && !parsed.ok ? (
              <ToolMessage tone="error" role="status">
                {reasonWords(TEXT, parsed.reason)}
              </ToolMessage>
            ) : (
              <ToolMessage>{ok?.removedWhitespace ? TEXT.messages.removedWhitespace : null}</ToolMessage>
            )}
          </ToolPane>
          {ok && (
            <>
              <ResultRows>
                {/* The button says the kit's Copy (in the host's language), not the row's Copy <name>. */}
                <ResultRow
                  label={TEXT.parse.normalized}
                  value={ok.href}
                  copy={{ icon: false, label: undefined, onCopied: commit }}
                />
              </ResultRows>
              <ResultRows aria-label={TEXT.parse.parts}>
                {ok.parts.map(part => {
                  const label = partName(TEXT, part.key);
                  return (
                    <ResultRow
                      key={part.key}
                      label={label}
                      value={part.value}
                      empty={TEXT.parse.empty}
                      copy={{ resetAfterMs: ICON_RESET_MS }}
                      extra={
                        part.isDefault ? (
                          <Muted>{TEXT.parse.default}</Muted>
                        ) : part.decoded !== undefined ? (
                          <span className="basis-full text-sm break-all text-muted-foreground">
                            {TEXT.parse.decoded} <span className="font-mono text-code">{part.decoded}</span>
                          </span>
                        ) : undefined
                      }
                    />
                  );
                })}
              </ResultRows>
              <ToolPane
                label={TEXT.parse.queryParameters(ok.params.length)}
                actions={
                  json === '' ? undefined : (
                    <CopyButton key={ok.href} value={json} label={TEXT.parse.copyJson} onCopied={commit} />
                  )
                }>
                {ok.params.length === 0 ? (
                  <p className="m-0 text-sm text-muted-foreground">{TEXT.parse.none}</p>
                ) : (
                  <ParamsTable TEXT={TEXT} params={ok.params} />
                )}
                {ok.params.length > MAX_PARAM_ROWS && (
                  <ToolMessage>{TEXT.parse.showing(MAX_PARAM_ROWS, ok.params.length)}</ToolMessage>
                )}
              </ToolPane>
            </>
          )}
        </>
      )}
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const UrlTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <UrlBody {...props} />
  </ToolLanguage>
);

export default UrlTool;
