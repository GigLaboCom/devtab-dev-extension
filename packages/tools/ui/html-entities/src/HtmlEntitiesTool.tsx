/**
 * The HTML Entities tool's page (docs/tools/specs/html-entities.md §8): the direction and the Encode options, input and
 * result side by side, the size refusal under the input and notes under the result. All logic is in
 * @workspace/tool-logic-html-entities; the table of names (about 23 KB) is loaded on first need — an `&` before a
 * letter in the input — never with the page. The result follows every edit up to LIVE_INPUT characters,
 * SETTLE_MS after the last edit up to MAX_INPUT, and above that the tool refuses (§12). It records into the tool history
 * through its host: an edit snapshot (`change`) and a commit when the result is taken — Copy or Swap; an entry the host
 * asks to open comes back as the input and the options. The page frame (title, summary, the history line) is the host's.
 *
 * The direction and the Encode options are saved parameters (settings.ts; docs/tools/settings.md): the tool opens with
 * what the person chose last. A paste from the start page opens Decode and an opened entry shows its own direction and
 * options, both for the visit only. Swap is the person's change of direction, saved like any other.
 */
import { entryLabel, excerpt, isFormat, isMode, isScope, unknownWords } from './entries';
import { htmlEntitiesHistory } from './history';
import { htmlEntitiesSettings } from './settings';
import { WORDS } from './text';
import { useText } from '@workspace/i18n/react';
import {
  LIVE_INPUT,
  MAX_INPUT,
  SETTLE_MS,
  containsReferences,
  decodeHtml,
  encodeHtml,
  loadReferenceTable,
  mayContainNames,
} from '@workspace/tool-logic-html-entities';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { CopyButton } from '@workspace/ui/copy-button';
import { Label } from '@workspace/ui/label';
import { ResultField } from '@workspace/ui/result-field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { HtmlEntitiesPayload, Mode } from './history';
import type { HtmlEntitiesText } from './text';
import type { EncodeScope, NumericFormat, ReferenceTable } from '@workspace/tool-logic-html-entities';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

interface Outcome {
  output: string;
  /** Under the input. */
  error: string | null;
  /** Under the result, one line each. */
  notes: string[];
  /** For the history; null when there is nothing to record (empty, refused or still waiting for the table). */
  payload: Omit<HtmlEntitiesPayload, 'action'> | null;
}

const EMPTY: Outcome = { output: '', error: null, notes: [], payload: null };
/** Numbers decode by rule; until the table is there, no name is known. */
const NO_NAMES: ReferenceTable = new Map();

/** Does this input need the table of names — is there an `&` before a letter? Numbers decode without it. */
const needsTable = (input: string): boolean => input.length <= MAX_INPUT && mayContainNames(input);

const work = (
  input: string,
  mode: Mode,
  scope: EncodeScope,
  format: NumericFormat,
  table: ReferenceTable | null,
  TEXT: HtmlEntitiesText,
): Outcome => {
  if (input.length > MAX_INPUT) return { ...EMPTY, error: TEXT.errors.tooLarge(MAX_INPUT) };
  if (input === '') return EMPTY;
  const payload = { mode, scope, format };
  if (mode === 'encode') {
    const { text, keptC1 } = encodeHtml(input, { scope, format });
    const notes: string[] = [];
    if (containsReferences(input, table ?? NO_NAMES)) notes.push(TEXT.notes.encodedAgain);
    if (keptC1 > 0) notes.push(TEXT.notes.keptC1(keptC1));
    return { output: text, error: null, notes, payload };
  }
  if (table === null && needsTable(input)) return EMPTY; // the table arrives within a frame or two
  const { text, unknown } = decodeHtml(input, table ?? NO_NAMES);
  return { output: text, error: null, notes: unknown.length > 0 ? [unknownWords(TEXT, unknown)] : [], payload };
};

const plain = (value: string): Blob => new Blob([value], { type: 'text/plain' });

const draftOf = (
  TEXT: HtmlEntitiesText,
  input: string,
  outcome: Outcome,
  action?: 'copy' | 'swap',
): HistoryDraft | null => {
  if (input === '' || !outcome.payload) return null;
  const payload: HtmlEntitiesPayload = { ...outcome.payload, ...(action ? { action } : {}) };
  return {
    kind: payload.mode,
    payload,
    label: entryLabel(TEXT, payload, input.length),
    text: excerpt(input, outcome.output),
    blobs: { input: plain(input), output: plain(outcome.output) },
  };
};

/** The input the result is computed from: the live one when small, the one SETTLE_MS after the last edit when large. */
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

/** The table of names, loaded the first time `needed` is true (a chunk of its own); null until then. */
const useReferenceTable = (needed: boolean): ReferenceTable | null => {
  const [table, setTable] = useState<ReferenceTable | null>(null);
  useEffect(() => {
    if (!needed || table !== null) return;
    let live = true;
    void loadReferenceTable().then(loaded => {
      if (live) setTable(loaded);
    });
    return () => {
      live = false;
    };
  }, [needed, table]);
  return table;
};

const HtmlEntitiesBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  // What records reads the words through a ref: a change of the language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [input, setInput] = useState(initial ?? '');
  // Text handed over from the start page was recognised as text with references (detect): it is there to be decoded,
  // for this visit; what is saved stays.
  const saved = useSavedSettings(host, 'html-entities', htmlEntitiesSettings, {
    opening: initial ? { mode: 'decode' } : undefined,
  });
  const { mode, scope, format } = saved.values;
  const [restored, setRestored] = useState<
    { kind: 'refused'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null } | null
  >(null);
  const { history, recorder } = useToolHistory(host, 'html-entities', htmlEntitiesHistory);

  const source = useSettled(input);
  const table = useReferenceTable(needsTable(source));
  const outcome = useMemo(
    () => work(source, mode, scope, format, table, TEXT),
    [source, mode, scope, format, table, TEXT],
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
  }, [recorder, source, mode, scope, format, outcome.output, outcome.error]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    apply();
  };

  const take = (action: 'copy' | 'swap'): void => {
    const draft = draftOf(words.current, source, outcome, action);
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
      setRestored({
        kind: 'refused',
        reason: opened.reason === 'locked' || opened.reason === 'newer-schema' ? opened.reason : 'failed',
      });
      return;
    }
    const p = (opened.payload ?? {}) as Partial<HtmlEntitiesPayload>;
    void (opened.blobs.input?.text() ?? Promise.resolve('')).then(text => {
      edited.current = false;
      setInput(text);
      // The entry's direction and options for this visit; what is saved stays as it was.
      saved.visit({
        mode: isMode(p.mode) ? p.mode : opened.entry.kind === 'decode' ? 'decode' : 'encode',
        scope: isScope(p.scope) ? p.scope : 'special',
        format: isFormat(p.format) ? p.format : 'decimal',
      });
      setRestored({ kind: 'opened', label: opened.label ?? null });
    });
  });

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
        {mode === 'encode' && (
          <>
            <Label htmlFor="html-entities-scope" className="ml-2 text-muted-foreground">
              {TEXT.options.scope}
            </Label>
            <Select
              value={scope}
              onValueChange={value => {
                if (isScope(value)) edit(() => saved.set({ scope: value }));
              }}>
              <SelectTrigger id="html-entities-scope" className="min-w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="special">{TEXT.scopes.special}</SelectItem>
                <SelectItem value="nonAscii">{TEXT.scopes.nonAscii}</SelectItem>
              </SelectContent>
            </Select>
            <Label htmlFor="html-entities-format" className="ml-2 text-muted-foreground">
              {TEXT.options.numbersAs}
            </Label>
            <Select
              value={format}
              disabled={scope === 'special'}
              onValueChange={value => {
                if (isFormat(value)) edit(() => saved.set({ format: value }));
              }}>
              <SelectTrigger id="html-entities-format" className="min-w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="decimal">{TEXT.formats.decimal}</SelectItem>
                <SelectItem value="hex">{TEXT.formats.hex}</SelectItem>
              </SelectContent>
            </Select>
          </>
        )}
        <Button variant="outline" className="ml-auto" disabled={outcome.output === ''} onClick={swap}>
          {TEXT.options.swap}
        </Button>
      </ToolOptions>

      {restoredText && <ToolMessage data-restored>{restoredText}</ToolMessage>}
      <ToolPanes>
        <ToolPane label={TEXT.panes.input} htmlFor="html-entities-input">
          <Textarea
            id="html-entities-input"
            className={code}
            spellCheck={false}
            placeholder={mode === 'encode' ? TEXT.placeholders.encode : TEXT.placeholders.decode}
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
        </ToolPane>
        <ToolPane
          label={TEXT.panes.result}
          htmlFor="html-entities-output"
          doc="result"
          actions={<CopyButton value={outcome.output} onCopied={() => take('copy')} />}>
          <ResultField id="html-entities-output" className={code} spellCheck={false} value={outcome.output} />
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

const HtmlEntitiesTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <HtmlEntitiesBody {...props} />
  </ToolLanguage>
);

export default HtmlEntitiesTool;
