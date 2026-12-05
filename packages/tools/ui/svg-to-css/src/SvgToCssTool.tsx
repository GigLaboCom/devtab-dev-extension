/**
 * The SVG to CSS tool's page (docs/tools/specs/svg-to-css.md §8): options in one row (Output, Encoding, Minify, Open
 * file); the SVG on the left with its error under it (a link to the place when the parser named one); on the right the
 * CSS with Copy, the sizes of both encodings and the notes, and the preview (preview.tsx). The host wraps it in the
 * kit's ToolPage; this is the body. Logic: @workspace/tool-logic-svg-to-css, given the page's `DOMParser`.
 *
 * The result follows every edit up to 256 Ki characters, 300 ms after the last edit up to 4 Mi — checked on the page,
 * converted in a worker (converter.ts); above, the input is refused (§12). A result over 1 Mi characters is shown by
 * its first 64 Ki in the field (the field itself costs a quarter of a second at 4 Mi); Copy takes all of it. A file —
 * chosen, or dropped on the SVG field — is read as UTF-8 into the field, up to 4 MiB.
 *
 * History (D17): an edit that gives a result is a snapshot; Copy and Open file are commits; an SVG over 1 MiB is not
 * kept (entries.ts). An entry opens back with its SVG and options; the result is made again.
 *
 * The options are saved parameters (settings.ts; docs/tools/settings.md): the tool opens with what the person chose
 * last; an opened entry shows its own for the visit only.
 */
import { createConverter } from './converter';
import { MAX_KEPT_BYTES, OUTPUTS, draftOf, readEntry } from './entries';
import { svgToCssHistory } from './history';
import { Preview, useObjectUrl } from './preview';
import { svgToCssSettings } from './settings';
import { encodingName, noteWords, reasonWords, sizesWords, WORDS } from './text';
import { useText } from '@workspace/i18n/react';
import {
  LIVE_INPUT,
  MAX_INPUT,
  SETTLE_MS,
  SHOWN_RESULT_CHARS,
  SHOW_RESULT_CHARS,
  checkSvg,
  svgToCss,
} from '@workspace/tool-logic-svg-to-css';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { CopyButton } from '@workspace/ui/copy-button';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { CircleAlertIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Action } from './entries';
import type { Output, SvgOptions, SvgResult } from '@workspace/tool-logic-svg-to-css';
import type { ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

const ACCEPT = '.svg,image/svg+xml';

interface Current {
  text: string;
  options: SvgOptions;
  result: SvgResult;
}

const parseXml = (text: string): Document => new DOMParser().parseFromString(text, 'image/svg+xml');

/** The input the result follows: the live one when small (or refused), the one 300 ms after the last edit when large. */
const useSettled = (input: string): string => {
  const [settled, setSettled] = useState(input);
  const live = input.length <= LIVE_INPUT || input.length > MAX_INPUT;
  useEffect(() => {
    if (live) return setSettled(input);
    const timer = setTimeout(() => setSettled(input), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [input, live]);
  return live ? input : settled;
};

/** The offset of a 1-based line and column in the field's text (lines split at `\n`). */
const offsetAt = (text: string, line: number, column: number): number => {
  let start = 0;
  for (let l = 1; l < line; l++) {
    const next = text.indexOf('\n', start);
    if (next < 0) break;
    start = next + 1;
  }
  const end = text.indexOf('\n', start);
  return Math.min(start + column - 1, end < 0 ? text.length : end);
};

const SvgToCssBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  // The words are read through a ref where they must not restart work: a change of language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [input, setInput] = useState(initial ?? '');
  const saved = useSavedSettings(host, 'svg-to-css', svgToCssSettings);
  const { output: chosenOutput, encoding, minify } = saved.values;
  // One object while the options stay the same: a worker's result is matched to the options it was made with.
  const options = useMemo<SvgOptions>(
    () => ({ output: chosenOutput, encoding, minify }),
    [chosenOutput, encoding, minify],
  );
  const [fileError, setFileError] = useState<string | null>(null);
  const [restored, setRestored] = useState<string | null>(null);
  const { history, recorder, status } = useToolHistory(host, 'svg-to-css', svgToCssHistory);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  /** A person changed something since the page opened or an entry was opened: only then is a result recorded. */
  const edited = useRef(Boolean(initial));
  /** A commit the next result is for (a file was opened). */
  const pendingCommit = useRef<Action | null>(null);

  const settled = useSettled(input);
  const tooLarge = input.length > MAX_INPUT;
  const live = settled.length <= LIVE_INPUT;
  // Small: on the page at once. Large: the check on the page, the rest in the worker; the result names what it is of.
  const liveResult = useMemo(
    () => (live ? { text: settled, options, result: svgToCss(settled, options, parseXml) } : null),
    [live, settled, options],
  );
  const converter = useMemo(() => createConverter(), []);
  useEffect(() => () => converter.dispose(), [converter]);
  const largeError = useMemo(
    () => (live || settled.length > MAX_INPUT ? null : checkSvg(settled, parseXml)),
    [live, settled],
  );
  const [converted, setConverted] = useState<Current | null>(null);
  useEffect(() => {
    if (live || settled.length > MAX_INPUT) return;
    if (largeError) return setConverted({ text: settled, options, result: { ok: false, error: largeError } });
    let alive = true;
    converter.convert(settled, options).then(
      result => alive && result && setConverted({ text: settled, options, result }),
      (error: unknown) =>
        alive &&
        setConverted({
          text: settled,
          options,
          result: {
            ok: false,
            error: {
              message: (error instanceof Error ? error.message : String(error)) || words.current.messages.workerStopped,
            },
          },
        }),
    );
    return () => {
      alive = false;
    };
  }, [live, settled, options, largeError, converter]);
  const current: Current | null = live
    ? liveResult
    : converted && converted.text === settled && converted.options === options
      ? converted
      : null;
  const working = !tooLarge && !live && current === null;
  const result = current?.result ?? null;
  const done = !tooLarge && result?.ok && result.text !== '' ? result : null;
  const output = done ? done.text : '';
  const cut = output.length > SHOW_RESULT_CHARS;
  const url = useObjectUrl(done ? done.svg : '');

  // ---- History
  useEffect(() => {
    if (!edited.current || !done || !current) return;
    const action = pendingCommit.current;
    pendingCommit.current = null;
    const draft = draftOf(words.current, current.text, done.text, current.options, done.sizes, action ?? undefined);
    if (!draft) return;
    if (action) void recorder.commit(draft);
    else recorder.change(draft);
    // `current` is what `done` was made of.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, recorder]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    setFileError(null);
    apply();
  };
  const setOption = <K extends keyof SvgOptions>(key: K, value: SvgOptions[K]): void =>
    edit(() => saved.set({ [key]: value }));

  const openFile = (file: File): void => {
    edit(() => undefined);
    if (file.size > MAX_INPUT) return setFileError(TEXT.messages.fileTooLarge(MAX_INPUT));
    file.text().then(
      text => {
        pendingCommit.current = 'open';
        setInput(text);
      },
      () => setFileError(TEXT.messages.unreadable),
    );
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
    const entry = readEntry(opened);
    if (!entry) return setRestored(TEXT.restore.failed);
    void entry.svg.text().then(text => {
      edited.current = false;
      pendingCommit.current = null;
      setFileError(null);
      setInput(text);
      // The entry's options for this visit; what is saved stays as it was.
      saved.visit({ output: entry.options.output, encoding: entry.options.encoding, minify: entry.options.minify });
      setRestored(TEXT.restore.opened(opened.label ?? TEXT.restore.anEntry));
    });
  });

  const goTo = (line: number, column: number): void => {
    const el = field.current;
    if (!el) return;
    const at = offsetAt(input, line, column);
    el.focus();
    el.setSelectionRange(at, at);
    const height = Number.parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.scrollTop = Math.max(0, (line - 1) * height - el.clientHeight / 3);
  };

  // ---- The line under the input
  let error: ReactElement | null = null;
  const errorWords =
    fileError ??
    (tooLarge ? TEXT.messages.tooLarge(MAX_INPUT) : result && !result.ok ? reasonWords(TEXT, result.error) : null);
  if (errorWords) {
    const place =
      !fileError && !tooLarge && result && !result.ok && result.error.line !== undefined ? result.error : null;
    error = place ? (
      <Button
        variant="link"
        size="sm"
        className="h-auto p-0 text-destructive"
        data-part="error"
        onClick={() => goTo(place.line!, place.column!)}>
        <CircleAlertIcon aria-hidden="true" />
        {errorWords}
      </Button>
    ) : (
      <span className="inline-flex items-center gap-1" data-part="error">
        <CircleAlertIcon aria-hidden="true" className="size-4" />
        {errorWords}
      </span>
    );
  }

  const notes = done ? noteWords(TEXT, done.notes) : [];
  if (cut) notes.unshift(TEXT.messages.shown(SHOWN_RESULT_CHARS, output.length));
  // UTF-8 is at most three bytes per UTF-16 unit: the exact count only when it could matter.
  const overKept =
    settled.length > MAX_KEPT_BYTES ||
    (settled.length * 3 > MAX_KEPT_BYTES && new Blob([settled]).size > MAX_KEPT_BYTES);
  if (done && status.gate === 'on' && overKept) notes.push(TEXT.messages.notKept);

  const recordCopy = (): void => {
    if (!done || !current) return;
    const draft = draftOf(TEXT, current.text, done.text, current.options, done.sizes, 'copy');
    if (draft) void recorder.commit(draft);
  };

  return (
    <div className="flex flex-col gap-3">
      <ToolOptions>
        <Label htmlFor="svg-to-css-output" className="text-muted-foreground">
          {TEXT.options.output}
        </Label>
        <Select
          value={options.output}
          onValueChange={value => {
            if (OUTPUTS.includes(value as Output)) setOption('output', value as Output);
          }}>
          <SelectTrigger id="svg-to-css-output" className="min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OUTPUTS.map(o => (
              <SelectItem key={o} value={o}>
                {TEXT.outputs[o]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-label={TEXT.options.encoding}
          className="ml-2"
          value={options.encoding}
          onValueChange={value => {
            if ((value === 'url' || value === 'base64') && value !== options.encoding) setOption('encoding', value);
          }}>
          <ToggleGroupItem value="url">{encodingName(TEXT, 'url')}</ToggleGroupItem>
          <ToggleGroupItem value="base64" data-doc="base64">
            {encodingName(TEXT, 'base64')}
          </ToggleGroupItem>
        </ToggleGroup>
        <div className="ml-2 flex items-center gap-2">
          <Checkbox
            id="svg-to-css-minify"
            checked={options.minify}
            onCheckedChange={checked => setOption('minify', checked === true)}
          />
          <Label htmlFor="svg-to-css-minify" className="font-normal">
            {TEXT.options.minify}
          </Label>
        </div>
        <Button variant="outline" className="ml-auto" onClick={() => picker.current?.click()}>
          {TEXT.options.openFile}
        </Button>
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
          hidden
          tabIndex={-1}
          aria-hidden="true"
          data-part="file-input"
          onChange={e => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            if (picked) openFile(picked);
          }}
        />
      </ToolOptions>

      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}

      <ToolPanes>
        <ToolPane
          label={TEXT.svg}
          htmlFor="svg-to-css-input"
          onDragOver={e => {
            if (Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault();
          }}
          onDrop={e => {
            const file = e.dataTransfer.files[0];
            if (!file) return;
            e.preventDefault();
            openFile(file);
          }}>
          <Textarea
            ref={field}
            id="svg-to-css-input"
            data-doc="svg"
            className="h-90 resize-y font-mono text-code field-sizing-fixed"
            spellCheck={false}
            placeholder={TEXT.placeholder}
            value={input}
            onChange={e => {
              const next = e.target.value;
              edit(() => setInput(next));
            }}
          />
          {/* Changes while typing: coloured as an error, read out politely (status), as the recipe says. */}
          <ToolMessage tone="error" role="status" data-part="status" data-doc="status">
            {error ?? ' '}
          </ToolMessage>
        </ToolPane>
        <ToolPane
          label={TEXT.css}
          htmlFor="svg-to-css-result"
          doc="result"
          actions={<CopyButton value={output} size="sm" onCopied={recordCopy} />}>
          <Textarea
            id="svg-to-css-result"
            data-doc="css"
            className="h-40 resize-y font-mono text-code break-all field-sizing-fixed"
            spellCheck={false}
            readOnly
            value={cut ? output.slice(0, SHOWN_RESULT_CHARS) : output}
          />
          <div className="flex flex-col text-sm text-muted-foreground" role="status" data-part="facts" data-doc="facts">
            <p className="m-0 min-h-5" data-part="sizes">
              {working ? TEXT.messages.working : done ? sizesWords(TEXT, done.sizes, current!.options.encoding) : ' '}
            </p>
            {notes.map(note => (
              <p key={note} className="m-0" data-part="note">
                {note}
              </p>
            ))}
          </div>
          <span className="cn-label">{TEXT.panes.preview}</span>
          <Preview key={url ?? 'none'} url={url} mask={options.output === 'mask-image'} />
        </ToolPane>
      </ToolPanes>
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const SvgToCssTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <SvgToCssBody {...props} />
  </ToolLanguage>
);

export default SvgToCssTool;
