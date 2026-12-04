/**
 * The Compress / Decompress tool's page (docs/tools/specs/compress.md §8). Decompress: Base64, hex or a file — chosen,
 * dropped or pasted — in gzip, zlib, raw deflate, zstd or brotli (Auto by the first bytes), shown as text when the bytes
 * are UTF-8, else in hex or Base64, with the sizes, the ratio and the gzip header's fields. Compress: text, hex, Base64
 * or a file into one of them, shown in Base64 or hex. All work is in the package's workers (runner.ts); a result over
 * 1 MiB is previewed, not shown, and Save writes it as a stream (save.ts). The host wraps it in the kit's ToolPage.
 *
 * History (D17): an edit is a snapshot once its result is there; choosing a file, Copy and Save are commits; an input
 * over 1 MiB is not kept (entries.ts). An entry opens back with its direction, options and input; the result is made
 * again.
 *
 * The direction, formats, input encodings, level, quality, Keep the file's name and time and the views are saved
 * parameters (settings.ts; docs/tools/settings.md): the person's change is saved (`set`); text handed over, a file
 * dropped or chosen, an opened entry and Decompress again choose for the visit only (`visit`).
 */
import { draftOf, readEntry } from './entries';
import { compressHistory } from './history';
import { createRunner, familyOf } from './runner';
import { canWriteFiles, downloadBytes, pickFile, writeBytes } from './save';
import { compressSettings } from './settings';
import {
  WORDS,
  factsWords,
  formatWords,
  headerWords,
  nestedWords,
  reasonWords,
  shortSizeWords,
  sizeWords,
} from './text';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  BROTLI_QUALITIES,
  LIVE_INPUT,
  MAX_KEPT_INPUT,
  MAX_TEXT_INPUT,
  PREVIEW_BYTES,
  PROGRESS_AFTER_MS,
  SETTLE_MS,
  SHOW_LIMITS,
  ZSTD_LEVELS,
  base64View,
  encodeOutput,
  hexView,
  compressedName,
  countControls,
  decompressedName,
  hexInsteadOfBase64,
  parseInput,
  recogniseFormat,
  showControls,
  textBytes,
  textHints,
} from '@workspace/tool-logic-compress';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { CopyButton } from '@workspace/ui/copy-button';
import { FileDrop } from '@workspace/ui/file-drop';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Action, CompressPayload } from './entries';
import type { Work } from './runner';
import type { CompressText, Reason } from './text';
import type {
  Collected,
  CompressInput,
  DecompressInput,
  Format,
  FormatChoice,
  Job,
  OutputEncoding,
  ResultView,
  RunOutcome,
} from '@workspace/tool-logic-compress';
import type { ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

const DECOMPRESS_FORMATS: readonly FormatChoice[] = ['auto', 'gzip', 'zlib', 'deflate-raw', 'zstd', 'brotli'];
const COMPRESS_FORMATS: readonly Format[] = ['gzip', 'zlib', 'deflate-raw', 'zstd', 'brotli'];
const DECOMPRESS_INPUTS: readonly DecompressInput[] = ['base64', 'hex', 'file'];
const COMPRESS_INPUTS: readonly CompressInput[] = ['text', 'hex', 'base64', 'file'];
const VIEWS: readonly ResultView[] = ['text', 'hex', 'base64'];
const ENCODINGS: readonly OutputEncoding[] = ['base64', 'base64url', 'hex'];

/** The names of the encodings are the standards' own and never translated; Text and File are the tool's words. */
const encodingName = (TEXT: CompressText, value: string): string =>
  value === 'text'
    ? TEXT.inputs.text
    : value === 'file'
      ? TEXT.inputs.file
      : value === 'hex'
        ? 'Hex'
        : value === 'base64url'
          ? 'Base64 URL-safe'
          : 'Base64';

/** A sample of what to type: never translated (the Text field's is a word). */
const PLACEHOLDERS: Readonly<Record<string, string>> = {
  base64: 'H4sIAAAAAAAA/…',
  hex: '1f 8b 08 00 …',
};
const CODE = 'h-72 resize-y font-mono text-code field-sizing-fixed';
const DECODER = new TextDecoder('utf-8', { ignoreBOM: true });
const HEXISH = /^[\s0-9a-fA-F]+$/;

type Prepared =
  | { ok: true; bytes: Uint8Array }
  | { ok: true; file: File }
  | { ok: false; reason: Reason; hint?: 'base64' | 'hex' }
  | null;

type Shown =
  | { kind: 'none' }
  | { kind: 'done'; outcome: Extract<RunOutcome, { ok: true }>; collected: Collected; recognised: boolean }
  | { kind: 'failed'; outcome: Extract<RunOutcome, { ok: false }> | null; reason: Reason; hint?: 'base64' | 'hex' };

/** The field's text the result follows: live when small, SETTLE_MS after the last edit when large. */
const useSettled = (text: string): string => {
  const [settled, setSettled] = useState(text);
  const live = text.length <= LIVE_INPUT || text.length > MAX_TEXT_INPUT;
  useEffect(() => {
    if (live) return setSettled(text);
    const timer = setTimeout(() => setSettled(text), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [text, live]);
  return live ? text : settled;
};

const percent = (read: number, total: number): string => `${total > 0 ? Math.floor((read / total) * 100) : 100}%`;

const CompressBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const code = useLocale();
  // What records reads the words through a ref: a change of the language is not an edit.
  const words = useRef({ TEXT, code });
  words.current = { TEXT, code };
  // Text handed over from the start page was recognised as compressed data (detectCompress): it opens Decompress, Auto,
  // in Base64 or hex — for this visit; what is saved stays.
  const saved = useSavedSettings(host, 'compress', compressSettings, {
    opening: initial
      ? { direction: 'decompress', dFormat: 'auto', dInput: HEXISH.test(initial) ? 'hex' : 'base64' }
      : undefined,
  });
  const { direction, dFormat, cFormat, zstdLevel, brotliQuality, keepName } = saved.values;
  const { dInput: dKind, cInput: cKind, encoding } = saved.values;
  const view: ResultView | null = saved.values.view === 'auto' ? null : saved.values.view;
  const [dText, setDText] = useState(initial ?? '');
  const [cText, setCText] = useState('');
  const [dFile, setDFile] = useState<File | null>(null);
  const [cFile, setCFile] = useState<File | null>(null);
  const [shown, setShown] = useState<Shown>({ kind: 'none' });
  const [working, setWorking] = useState<{ read: number; total: number; visible: boolean; saving: boolean } | null>(
    null,
  );
  const [saveNote, setSaveNote] = useState<{ kind: 'saved'; name: string } | { kind: 'reason'; reason: Reason } | null>(
    null,
  );
  const [restored, setRestored] = useState<
    { kind: 'refused'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null } | null
  >(null);
  const { history, recorder } = useToolHistory(host, 'compress', compressHistory);
  const runner = useMemo(() => createRunner(), []);
  useEffect(() => () => runner.dispose(), [runner]);
  /** A person changed something since the page opened or an entry was opened: only then is a result recorded. */
  const edited = useRef(Boolean(initial));
  const chose = useRef(false);
  const lastWork = useRef<Work | null>(null);
  const paramsKey = useRef('');

  const decompressing = direction === 'decompress';
  const kind: DecompressInput | CompressInput = decompressing ? dKind : cKind;
  const text = decompressing ? dText : cText;
  const file = decompressing ? dFile : cFile;
  const format: FormatChoice = decompressing ? dFormat : cFormat;
  const level = cFormat === 'zstd' ? zstdLevel : cFormat === 'brotli' ? brotliQuality : undefined;
  const settled = useSettled(text);

  const prepared: Prepared = useMemo(() => {
    if (kind === 'file') return file ? { ok: true, file } : null;
    if (settled.length > MAX_TEXT_INPUT) return { ok: false, reason: { code: 'text-too-large' } };
    if (settled === '') return null;
    if (kind === 'text') return { ok: true, bytes: textBytes(settled) };
    const parsed = parseInput(settled, kind);
    if (parsed.ok) return parsed.bytes.length ? { ok: true, bytes: parsed.bytes } : null;
    return {
      ok: false,
      reason: { code: 'placed', line: parsed.error.line, column: parsed.error.column, reason: parsed.error.reason },
      ...(parsed.hint ? { hint: kind === 'base64' ? ('hex' as const) : ('base64' as const) } : {}),
    };
  }, [kind, file, settled]);

  // ---- The work: whenever the input or an option changes.
  useEffect(() => {
    setSaveNote(null);
    if (!prepared || !prepared.ok) {
      runner.cancel();
      setWorking(null);
      setShown(
        prepared
          ? {
              kind: 'failed',
              outcome: null,
              reason: prepared.reason,
              ...(prepared.hint ? { hint: prepared.hint } : {}),
            }
          : { kind: 'none' },
      );
      return;
    }
    let live = true;
    const key = [direction, format, level, keepName, kind, 'file' in prepared ? prepared.file : 'text']
      .map(String)
      .join('|');
    const typing = key === paramsKey.current;
    paramsKey.current = key;
    void (async () => {
      let target: Format;
      let recognised = false;
      if (format === 'auto') {
        const head =
          'file' in prepared
            ? new Uint8Array(await prepared.file.slice(0, 4).arrayBuffer())
            : prepared.bytes.subarray(0, 4);
        if (!live) return;
        const found = recogniseFormat(head);
        if (!found) {
          const hint =
            !('file' in prepared) && dKind === 'base64' && hexInsteadOfBase64(settled) ? ('hex' as const) : undefined;
          runner.cancel();
          setWorking(null);
          setShown({
            kind: 'failed',
            outcome: null,
            reason:
              'file' in prepared && prepared.file.size === 0 ? { code: 'file-empty' } : { code: 'not-recognised' },
            ...(hint ? { hint } : {}),
          });
          return;
        }
        target = found;
        recognised = true;
      } else target = format;
      const job: Job = {
        direction,
        format: target,
        ...(level !== undefined && !decompressing ? { level } : {}),
        ...(keepName && !decompressing && target === 'gzip' && 'file' in prepared
          ? { keep: { name: prepared.file.name, mtime: prepared.file.lastModified / 1000 } }
          : {}),
      };
      const work: Work = {
        family: familyOf(target, direction),
        job,
        input:
          'file' in prepared ? { kind: 'file', file: prepared.file } : { kind: 'bytes', bytes: prepared.bytes.slice() },
        sink: { kind: 'collect' },
      };
      lastWork.current = { ...work, input: 'file' in prepared ? work.input : { kind: 'bytes', bytes: prepared.bytes } };
      setWorking({
        read: 0,
        total: 'file' in prepared ? prepared.file.size : prepared.bytes.length,
        visible: false,
        saving: false,
      });
      const onProgress = (read: number, total: number) => live && setWorking(w => (w ? { ...w, read, total } : w));
      const result = await (typing ? runner.submit(work, onProgress) : runner.replace(work, onProgress));
      if (!live || result.type === 'dropped') return;
      setWorking(null);
      if (result.type === 'failure')
        return setShown({
          kind: 'failed',
          outcome: null,
          reason: result.why ? { code: result.why } : { code: 'other', message: result.message },
        });
      const { outcome, collected } = result;
      if (outcome.ok && collected) setShown({ kind: 'done', outcome, collected, recognised });
      else if (!outcome.ok) setShown({ kind: 'failed', outcome, reason: outcome.why });
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepared, direction, format, level, keepName]);

  // The progress line and Cancel appear only for work that takes a while.
  const busy = working !== null;
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setWorking(w => (w ? { ...w, visible: true } : w)), PROGRESS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [busy]);

  // ---- What is shown
  const done = shown.kind === 'done' ? shown : null;
  const collected = done?.collected ?? null;
  const verdict = collected?.verdict;
  const isText = Boolean(verdict?.text);
  const effectiveView: ResultView =
    view === 'text' && done && !isText ? 'hex' : (view ?? (done && !isText ? 'hex' : 'text'));
  const showLimit = SHOW_LIMITS[decompressing ? effectiveView : encoding === 'hex' ? 'plain-hex' : encoding];
  const showable = collected ? collected.size <= showLimit : false;
  const shownBytes = collected ? (showable ? collected.head : collected.head.subarray(0, PREVIEW_BYTES)) : null;
  const rendered = useMemo(() => {
    if (!shownBytes) return { display: '', copy: '' };
    if (decompressing) {
      if (effectiveView === 'text') {
        const decoded = DECODER.decode(shownBytes);
        return { display: showControls(decoded), copy: decoded, controls: countControls(decoded) };
      }
      const out = effectiveView === 'hex' ? hexView(shownBytes) : base64View(shownBytes);
      return { display: out, copy: out };
    }
    const out = encodeOutput(shownBytes, encoding);
    return { display: out, copy: out };
  }, [shownBytes, decompressing, effectiveView, encoding]);

  const fileName = file?.name ?? null;
  const header = done?.outcome.header;
  const saveName = decompressing
    ? decompressedName(kind === 'file' ? fileName : null, header?.name, isText)
    : compressedName(kind === 'file' ? fileName : null, cFormat, cKind);

  // ---- History
  const payloadOf = (action?: Action): CompressPayload => ({
    direction,
    format,
    ...(done?.recognised ? { recognised: done.outcome.format } : {}),
    input: kind,
    ...(level !== undefined && !decompressing ? { level } : {}),
    ...(keepName && !decompressing && cFormat === 'gzip' ? { keepName: true } : {}),
    view: decompressing ? effectiveView : encoding,
    inputBytes: prepared && prepared.ok ? ('file' in prepared ? prepared.file.size : prepared.bytes.length) : 0,
    ...(done ? { outputBytes: done.outcome.outputBytes } : {}),
    ...(shown.kind === 'failed' ? { error: reasonWords(words.current.TEXT, words.current.code, shown.reason) } : {}),
    ...(action ? { action } : {}),
  });
  const inputForHistory = (): { text: string } | { bytes: Blob } | null =>
    kind === 'file' ? (file ? { bytes: new Blob([file]) } : null) : text ? { text } : null;
  const commit = (action: Action): void => {
    const draft = draftOf(words.current, payloadOf(action), inputForHistory());
    if (draft) void recorder.commit(draft);
  };
  useEffect(() => {
    if (!edited.current || shown.kind === 'none') return;
    if (chose.current && shown.kind === 'done') {
      chose.current = false;
      commit('chose');
      return;
    }
    const draft = draftOf(words.current, payloadOf(), inputForHistory());
    if (draft) recorder.change(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  const inputSize = kind === 'file' ? (file?.size ?? 0) : text.length;
  const notKept = inputSize > MAX_KEPT_INPUT;

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    apply();
  };

  // ---- Files: chosen, dropped, or pasted anywhere on the page
  const takeFile = (f: File | undefined): void => {
    if (!f) return;
    // The file chose File for this visit: what is saved stays.
    edit(() => {
      chose.current = true;
      if (decompressing) {
        saved.visit({ dInput: 'file' });
        setDFile(f);
      } else {
        saved.visit({ cInput: 'file' });
        setCFile(f);
      }
    });
  };
  const latestTake = useRef(takeFile);
  latestTake.current = takeFile;
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      latestTake.current(files[0]);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);

  // ---- Opening an entry of the history
  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored({
        kind: 'refused',
        reason: opened.reason === 'locked' || opened.reason === 'newer-schema' ? opened.reason : 'failed',
      });
      return;
    }
    const entry = readEntry(opened);
    if (!entry) return setRestored({ kind: 'refused', reason: 'failed' });
    void (entry.input === 'file' ? Promise.resolve('') : entry.blob.text()).then(content => {
      edited.current = false;
      // The entry's direction and the parameters it carries, for this visit; what is saved stays as it was. The other
      // direction's parameters are not in the entry: they stay as saved.
      if (entry.direction === 'decompress') {
        saved.visit({
          direction: 'decompress',
          dFormat: entry.format,
          dInput: entry.input as DecompressInput,
          view: VIEWS.some(v => v === entry.view) ? (entry.view as ResultView) : 'auto',
        });
        if (entry.input === 'file') setDFile(new File([entry.blob], 'input.bin'));
        else setDText(content);
      } else {
        const cFormat: Format = entry.format === 'auto' ? 'gzip' : entry.format;
        saved.visit({
          direction: 'compress',
          cFormat,
          ...(entry.level !== undefined && cFormat === 'zstd' && ZSTD_LEVELS.includes(entry.level)
            ? { zstdLevel: entry.level }
            : {}),
          ...(entry.level !== undefined && cFormat === 'brotli' && BROTLI_QUALITIES.includes(entry.level)
            ? { brotliQuality: entry.level }
            : {}),
          keepName: entry.keepName,
          cInput: entry.input as CompressInput,
          ...(ENCODINGS.some(e => e === entry.view) ? { encoding: entry.view as OutputEncoding } : {}),
        });
        if (entry.input === 'file') setCFile(new File([entry.blob], 'input.bin'));
        else setCText(content);
      }
      setRestored({ kind: 'opened', label: opened.label ?? null });
    });
  });

  // ---- Save
  const save = async (): Promise<void> => {
    if (!collected || !done) return;
    setSaveNote(null);
    try {
      if (canWriteFiles()) {
        const handle = await pickFile(saveName);
        if (!handle) return;
        if (collected.bytes) await writeBytes(handle, collected.bytes);
        else {
          const work = lastWork.current;
          if (!work) return;
          setWorking({ read: 0, total: 0, visible: true, saving: true });
          const input =
            work.input.kind === 'bytes' ? { kind: 'bytes' as const, bytes: work.input.bytes.slice() } : work.input;
          const result = await runner.replace({ ...work, input, sink: { kind: 'file', handle } }, (read, total) =>
            setWorking(w => (w ? { ...w, read, total } : w)),
          );
          setWorking(null);
          if (result.type !== 'done' || !result.outcome.ok)
            return setSaveNote({
              kind: 'reason',
              reason: result.type === 'done' && !result.outcome.ok ? result.outcome.why : { code: 'not-saved' },
            });
        }
        setSaveNote({ kind: 'saved', name: handle.name });
        commit('save');
      } else if (collected.bytes) {
        downloadBytes(collected.bytes, saveName);
        commit('save');
      } else setSaveNote({ kind: 'reason', reason: { code: 'save-needs-files' } });
    } catch {
      setWorking(null);
      setSaveNote({ kind: 'reason', reason: { code: 'not-saved' } });
    }
  };

  const decompressAgain = (): void => {
    if (!collected?.bytes) return;
    const bytes = collected.bytes;
    // The result's own bytes choose the format, the input and the view: for this visit, like a file dropped on the page.
    edit(() => {
      saved.visit({ direction: 'decompress', dFormat: 'auto', dInput: 'file', view: 'auto' });
      setDFile(new File([bytes as Uint8Array<ArrayBuffer>], saveName));
    });
  };

  const clear = (): void =>
    edit(() => {
      runner.cancel();
      if (decompressing) {
        setDText('');
        setDFile(null);
      } else {
        setCText('');
        setCFile(null);
      }
    });

  // ---- Notes and facts
  const notes: string[] = [];
  if (done && decompressing && verdict) {
    const n = TEXT.notes;
    if (verdict.bom) notes.push(n.bom);
    if (!verdict.text)
      notes.push(verdict.firstInvalid !== null ? n.notUtf8(verdict.firstInvalid) : n.nulByte(verdict.firstNul!));
    if (effectiveView === 'text' && rendered.controls) notes.push(n.controls(rendered.controls));
    const t = done.outcome.trailing;
    if (t && t.bytes > 0)
      notes.push(
        done.outcome.format === 'gzip' ? n.gzipTrailing(t.bytes, t.at + 1) : n.streamTrailing(t.bytes, t.at + 1),
      );
    if ((done.outcome.members ?? 1) > 1) notes.push(n.gzipMembers(done.outcome.members!));
  }
  const nested = done && decompressing && collected ? recogniseFormat(collected.head.subarray(0, 4)) : null;
  if (nested) notes.push(nestedWords(TEXT, nested));
  const hints = kind === 'text' ? textHints(text) : [];
  const failed = shown.kind === 'failed' ? shown : null;
  const stopped = failed?.outcome?.reason === 'limit';
  const facts = done
    ? factsWords(
        TEXT,
        code,
        done.outcome.format,
        done.recognised,
        done.outcome.inputBytes,
        done.outcome.outputBytes,
        direction,
      )
    : '';
  const failureText = failed ? reasonWords(TEXT, code, failed.reason) : '';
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
  const saveText = saveNote
    ? saveNote.kind === 'saved'
      ? TEXT.notes.savedAs(saveNote.name)
      : reasonWords(TEXT, code, saveNote.reason)
    : null;

  const formats = decompressing ? DECOMPRESS_FORMATS : COMPRESS_FORMATS;
  const inputs = decompressing ? DECOMPRESS_INPUTS : COMPRESS_INPUTS;
  const hintText = failed?.hint === 'hex' ? TEXT.hints.hex : failed?.hint === 'base64' ? TEXT.hints.base64 : null;

  return (
    <div className="flex flex-col gap-3" data-direction={direction}>
      <ToolOptions>
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-label={TEXT.options.direction}
          value={direction}
          onValueChange={value => {
            if ((value === 'decompress' || value === 'compress') && value !== direction)
              edit(() => saved.set({ direction: value }));
          }}>
          <ToggleGroupItem value="decompress">{TEXT.options.decompress}</ToggleGroupItem>
          <ToggleGroupItem value="compress">{TEXT.options.compress}</ToggleGroupItem>
        </ToggleGroup>
        <Label htmlFor="compress-format" className="ml-2 text-muted-foreground">
          {TEXT.options.format}
        </Label>
        <Select
          value={format}
          onValueChange={value => {
            if (!formats.includes(value as Format)) return;
            edit(() => saved.set(decompressing ? { dFormat: value as FormatChoice } : { cFormat: value as Format }));
          }}>
          <SelectTrigger id="compress-format" className="min-w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {formats.map(f => (
              <SelectItem key={f} value={f}>
                {formatWords(TEXT, f)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!decompressing && (cFormat === 'zstd' || cFormat === 'brotli') && (
          <>
            <Label htmlFor="compress-level" className="ml-2 text-muted-foreground">
              {cFormat === 'zstd' ? TEXT.options.level : TEXT.options.quality}
            </Label>
            <Select
              value={String(cFormat === 'zstd' ? zstdLevel : brotliQuality)}
              onValueChange={value =>
                edit(() =>
                  saved.set(cFormat === 'zstd' ? { zstdLevel: Number(value) } : { brotliQuality: Number(value) }),
                )
              }>
              <SelectTrigger id="compress-level" className="min-w-16">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(cFormat === 'zstd' ? ZSTD_LEVELS : BROTLI_QUALITIES).map(n => (
                  <SelectItem key={n} value={String(n)}>
                    {String(n)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
        {!decompressing && cFormat === 'gzip' && cKind === 'file' && (
          <div className="ml-2 flex items-center gap-2">
            <Checkbox
              id="compress-keep-name"
              checked={keepName}
              onCheckedChange={c => edit(() => saved.set({ keepName: c === true }))}
            />
            <Label htmlFor="compress-keep-name">{TEXT.options.keepName}</Label>
          </div>
        )}
        <Button variant="outline" className="ml-auto" onClick={clear}>
          {TEXT.options.clear}
        </Button>
      </ToolOptions>

      {restoredText && <ToolMessage data-restored>{restoredText}</ToolMessage>}

      <ToolPanes>
        <ToolPane
          label={TEXT.panes.input}
          htmlFor={kind === 'file' ? undefined : 'compress-input'}
          actions={
            <ToggleGroup
              type="single"
              variant="segmented"
              aria-label={TEXT.options.inputEncoding}
              value={kind}
              onValueChange={value => {
                if (!value || value === kind) return;
                edit(() =>
                  saved.set(decompressing ? { dInput: value as DecompressInput } : { cInput: value as CompressInput }),
                );
              }}>
              {inputs.map(value => (
                <ToggleGroupItem key={value} value={value}>
                  {encodingName(TEXT, value)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          }>
          {kind === 'file' ? (
            <FileDrop className="grow" onFiles={files => latestTake.current(files[0])}>
              {file && (
                <p className="m-0 font-mono text-code" data-part="file">
                  {TEXT.facts.file(file.name, sizeWords(TEXT, code, file.size))}
                </p>
              )}
            </FileDrop>
          ) : (
            <Textarea
              id="compress-input"
              className={CODE}
              spellCheck={false}
              placeholder={kind === 'text' ? TEXT.placeholders.text : PLACEHOLDERS[kind]}
              value={text}
              onChange={event => {
                const next = event.target.value;
                edit(() => (decompressing ? setDText(next) : setCText(next)));
              }}
            />
          )}
          {/* Changes while typing: coloured as an error, read out politely (status), as the recipe says. */}
          <ToolMessage tone="error" role="status" data-part="error" data-doc="status">
            {failed && !stopped ? failureText : ' '}
          </ToolMessage>
          <div className="flex flex-col" role="status" data-part="hints">
            {hintText && <ToolMessage role={undefined}>{hintText}</ToolMessage>}
            {hints.includes('trailing-newline') && (
              <ToolMessage role={undefined}>{TEXT.notes.trailingNewline}</ToolMessage>
            )}
            {hints.includes('edge-space') && <ToolMessage role={undefined}>{TEXT.notes.edgeSpace}</ToolMessage>}
            {notKept && <ToolMessage role={undefined}>{TEXT.notes.notKept}</ToolMessage>}
          </div>
          {working?.visible && (
            <div className="flex items-center gap-2" data-part="progress">
              <p className="m-0 text-sm text-muted-foreground" role="status">
                {working.saving
                  ? TEXT.progress.saving(percent(working.read, working.total))
                  : decompressing
                    ? TEXT.progress.decompressing(percent(working.read, working.total))
                    : TEXT.progress.compressing(percent(working.read, working.total))}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  edit(() => {
                    runner.cancel();
                    setWorking(null);
                    setShown({ kind: 'failed', outcome: null, reason: { code: 'cancelled' } });
                  })
                }>
                {TEXT.buttons.cancel}
              </Button>
            </div>
          )}
        </ToolPane>

        <ToolPane
          label={TEXT.panes.result}
          htmlFor="compress-result"
          actions={
            <>
              <ToggleGroup
                type="single"
                variant="segmented"
                aria-label={TEXT.options.view}
                value={decompressing ? effectiveView : encoding}
                onValueChange={value => {
                  if (!value) return;
                  if (decompressing) saved.set({ view: value as ResultView });
                  else saved.set({ encoding: value as OutputEncoding });
                }}>
                {(decompressing ? VIEWS : ENCODINGS).map(value => (
                  <ToggleGroupItem
                    key={value}
                    value={value}
                    disabled={decompressing && value === 'text' && Boolean(done) && !isText}>
                    {encodingName(TEXT, value)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <CopyButton
                value={showable ? rendered.copy : ''}
                size="sm"
                disabled={!showable || rendered.copy === ''}
                onCopied={() => commit('copy')}
              />
              <Button variant="ghost" size="sm" disabled={!done} onClick={() => void save()}>
                {TEXT.buttons.save}
              </Button>
            </>
          }>
          {done && !showable && (
            <ToolMessage role={undefined} data-part="too-large">
              {TEXT.notes.tooLarge(shortSizeWords(TEXT, code, done.outcome.outputBytes))}{' '}
              {TEXT.notes.preview(shortSizeWords(TEXT, code, Math.min(PREVIEW_BYTES, done.outcome.outputBytes)))}
            </ToolMessage>
          )}
          <Textarea
            id="compress-result"
            className={CODE}
            spellCheck={false}
            readOnly
            wrap={decompressing && effectiveView === 'hex' ? 'off' : 'soft'}
            value={rendered.display}
          />
          <div className="flex flex-col" role="status" data-part="notes">
            {notes.map(note => (
              <ToolMessage key={note} role={undefined}>
                {note}
              </ToolMessage>
            ))}
            {saveText && <ToolMessage role={undefined}>{saveText}</ToolMessage>}
          </div>
          {nested && collected?.bytes && (
            <div>
              <Button variant="outline" size="sm" onClick={decompressAgain}>
                {TEXT.buttons.decompressAgain}
              </Button>
            </div>
          )}
        </ToolPane>
      </ToolPanes>

      <div className="flex flex-col gap-2" data-part="facts">
        <ToolMessage role="status" data-part="sizes" data-doc="sizes">
          {facts || ' '}
        </ToolMessage>
        {stopped && (
          <ToolMessage tone="error" role="status" data-part="stopped">
            {failureText}
          </ToolMessage>
        )}
        {header && (
          <dl
            className="m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm"
            aria-label={TEXT.header.label}
            data-part="header">
            {headerWords(TEXT, header).map(row => (
              <div key={row.label} className="contents">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="m-0 font-mono text-code break-all">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
};

const CompressTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <CompressBody {...props} />
  </ToolLanguage>
);

export default CompressTool;
