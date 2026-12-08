/**
 * The tool palette (docs: specs/tool-palette/00-concept.md): a modal over the Terminal and Projects sections that opens
 * one of the tools made for code — those whose definition says `inPalette` (`paletteTools`) — without leaving the
 * page: the terminal's session and the open file stay where they were. It opens by the command `tools:palette`
 * (double Shift unless the person chose another gesture or turned it off: Settings → Shortcuts), which those two
 * sections offer (Shell.tsx).
 *
 * The list: before anything is typed, the tools opened here last (this page's memory: `recentPaletteTools`), then the
 * others in the registry's order; a query finds them the way the palette and the start page's field do (the fuzzy
 * matcher). Text pasted into the empty field goes to the tools' `detect` — the allowed ones only — and the tool that
 * recognises it opens with the text. Enter opens the highlighted tool inside the modal: the same component and chunk as
 * on its page, with a host built as the Tools page builds its own (ToolsPage.tsx): the tool's history and settings, the
 * page's language, and automatic copying as the edition has it — Pro, as everywhere (D24); the modal itself is free.
 *
 * In a tool: ⌘Enter / Ctrl+Enter presses its first Copy button (the tool's main result comes first, docs/tools/README.md
 * «Interface»). Two settings (the shell's, Settings → Shortcuts → Tools in a modal; palette-close): `escCloses` — Escape
 * closes the whole modal, from the list or a tool (default; ⌫ outside a text field or «All tools» goes back to the list);
 * off — Escape in a tool goes back to the list, a second one closes. `copyCloses` — a value copied in the tool (its Copy
 * button, ⌘Enter, Pro's automatic copying: any copy button turning «Copied») closes the modal (default). «Open in
 * Tools» goes to the tool's page. Focus goes back where it was (the terminal's or the editor's frame): the caller's
 * `onClosed`.
 */
import { FinderList } from '../finder/FinderList';
import { SHELL_TEXT } from '../shell/text';
import { richText } from '../start/richText';
import { useHostEdition } from '../useHostEdition';
import { getLocale } from '@src/i18n/text';
import { fuzzyMatcher } from '@src/shared/fuzzy';
import { START_TEXT } from '@src/start/text';
import { pageLocale } from '@src/tools/locale';
import { pageNavigation } from '@src/tools/navigation';
import { PENDING } from '@src/tools/recogniser';
import { componentOf, TOOLS } from '@src/tools/registry';
import { toolRecogniser } from '@src/tools/toolRecogniser';
import { toolSummary, toolTitle } from '@src/tools/words';
import { saveProblemWords, useSaveProblem, useSettingsReset } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@workspace/ui/dialog';
import { ToolPage } from '@workspace/ui/tool-page';
import { ArrowLeftIcon, SearchIcon, SquareArrowOutUpRightIcon, XIcon } from 'lucide-react';
import { Suspense, use, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { HistoryHost } from '@src/history/behaviors';
import type { Destination } from '@src/shared/destinations';
import type { FieldResult, FinderGroup } from '@src/shared/finder';
import type { ToolDefinition } from '@src/tools/registry';
import type { ToolHost } from '@workspace/tools-host';
import type { ClipboardEvent, KeyboardEvent, ReactElement, ReactNode } from 'react';

/** The tools the palette offers: their definitions say so (`inPalette`), in the registry's order. */
export const paletteTools = (tools: readonly ToolDefinition[] = TOOLS): readonly ToolDefinition[] =>
  tools.filter(t => t.inPalette);

const TOOLS_HERE = paletteTools();
const IDS = TOOLS_HERE.map(t => t.id);

/** The tools opened in the palette, last first: this page's memory, never stored. */
const recent: string[] = [];
const RECENT_MAX = 5;

export const recentPaletteTools = (): readonly string[] => recent;

const remember = (id: string): void => {
  const at = recent.indexOf(id);
  if (at >= 0) recent.splice(at, 1);
  recent.unshift(id);
  recent.length = Math.min(recent.length, RECENT_MAX);
};

/** The allowed tools as the finder's places, titled in the page's language (the English title stays a keyword). */
const placesOf = (tools: readonly ToolDefinition[]): Destination[] =>
  tools.map(t => ({
    id: `tools/${t.id}`,
    kind: 'tool',
    title: toolTitle(t),
    keywords: [t.title, ...t.keywords],
    hash: `#/tools/${t.id}`,
    parent: 'tools',
  }));

/** The rows for a query: recent, then all, before anything is typed; the matches after. */
export const paletteGroups = (query: string, places: readonly Destination[], recentIds: readonly string[]) => {
  const text = query.trim();
  const open = (destination: Destination): FieldResult => ({ kind: 'open', destination });
  if (text) {
    const found = fuzzyMatcher.match(
      text,
      places,
      places.length,
      recentIds.map(id => `#/tools/${id}`),
    );
    return [{ id: 'found', results: found.map(f => ({ kind: 'open', ...f }) as FieldResult) }];
  }
  const latest = recentIds.flatMap(id => places.filter(p => p.id === `tools/${id}`));
  const rest = places.filter(p => !latest.includes(p));
  const groups: FinderGroup[] = [];
  if (latest.length) groups.push({ id: 'recent', label: SHELL_TEXT.toolPalette.recent, results: latest.map(open) });
  groups.push({ id: 'all', label: SHELL_TEXT.toolPalette.all, results: rest.map(open) });
  return groups;
};

/** Renders its children once the tool's settings and saved parameters are read. */
const SettingsRead = ({ ready, children }: { ready: Promise<void>; children: ReactNode }): ReactNode => {
  use(ready);
  return children;
};

/** One tool inside the modal; keyed by the tool. */
const ToolInModal = ({
  tool,
  input,
  history,
}: {
  tool: ToolDefinition;
  input?: string;
  history: HistoryHost;
}): ReactElement => {
  const Tool = componentOf(tool);
  const { automaticCopying } = useHostEdition(history);
  const host = useMemo<ToolHost>(
    () => ({
      history: history.factory,
      settings: history.toolSettings,
      navigation: pageNavigation(window),
      automaticCopying,
      locale: pageLocale,
    }),
    [history, automaticCopying],
  );
  const reset = useSettingsReset(history.toolSettings, tool.id);
  const problem = useSaveProblem(history.toolSettings, tool.id);
  return (
    <ToolPage
      title={toolTitle(tool)}
      summary={toolSummary(tool)}
      onResetSettings={reset}
      settingsNotice={problem && saveProblemWords(getLocale())[problem]}>
      <Suspense fallback={<p className="text-sm text-muted-foreground">{SHELL_TEXT.tools.loading}</p>}>
        <SettingsRead ready={history.toolSettings.readyFor(tool.id)}>
          <Tool {...(input !== undefined && { input })} host={host} />
        </SettingsRead>
      </Suspense>
    </ToolPage>
  );
};

/** The first Copy button of the tool that can be pressed: its main result's (ToolPalette's ⌘Enter). */
export const firstCopyButton = (root: ParentNode): HTMLButtonElement | null =>
  [...root.querySelectorAll<HTMLButtonElement>('[data-slot="copy-button"]')].find(b => !b.disabled) ?? null;

export interface ToolPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  history: HistoryHost;
  /** Goes to one of our places (a route hash): «Open in Tools». */
  go: (hash: string) => void;
  /** The modal has closed: `went` — to a tool's page; otherwise focus goes back where it was. */
  onClosed: (went: boolean) => void;
  mac: boolean;
  /** Escape in an opened tool closes the modal (absent: true); false — it goes back to the list. */
  escCloses?: boolean;
  /** A value copied in the tool closes the modal (absent: true). */
  copyCloses?: boolean;
}

/** A copy button turned «Copied» (pressed, ⌘Enter, or an automatic copy shown on it). */
export const copiedIn = (records: readonly MutationRecord[]): boolean =>
  records.some(
    r =>
      r.type === 'attributes' &&
      r.attributeName === 'data-copied' &&
      r.target instanceof Element &&
      r.target.getAttribute('data-slot') === 'copy-button' &&
      r.target.hasAttribute('data-copied') &&
      r.oldValue === null,
  );

/** Where ⌫ edits text, and so does not go back to the list. */
export const editsText = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLInputElement &&
      !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'color', 'file'].includes(target.type)));

const Body = ({
  history,
  leave,
  mac,
  escCloses,
  copyCloses,
  close,
}: Pick<ToolPaletteProps, 'history' | 'mac'> & {
  leave: (hash: string) => void;
  escCloses: boolean;
  copyCloses: boolean;
  close: () => void;
}): ReactElement => {
  const id = useId();
  const listId = `${id}-results`;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [chosen, setChosen] = useState<{ tool: ToolDefinition; input?: string } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const recogniser = useMemo(() => toolRecogniser(IDS), []);
  useEffect(() => void recogniser.ready().catch(() => undefined), [recogniser]);
  const places = useMemo(() => placesOf(TOOLS_HERE), []);
  // `chosen`: the recent tools change when one opens, so the list is worked out again on the way back.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const groups = useMemo(() => paletteGroups(query, places, recent), [query, places, chosen]);
  const results = useMemo(() => groups.flatMap(g => g.results), [groups]);
  const current = results.length ? Math.min(active, results.length - 1) : -1;

  const openTool = (toolId: string, input?: string): void => {
    const tool = TOOLS_HERE.find(t => t.id === toolId);
    if (!tool) return;
    remember(tool.id);
    setChosen({ tool, ...(input !== undefined && { input }) });
  };
  const take = (result: FieldResult): void => {
    if (result.kind === 'open') openTool(result.destination.id.slice('tools/'.length));
  };
  const back = (): void => {
    setChosen(null);
    setActive(0);
    setTimeout(() => field.current?.focus(), 0);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!results.length) return;
      event.preventDefault();
      setActive((current + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (current >= 0) take(results[current]);
    }
  };
  const onPaste = (event: ClipboardEvent<HTMLInputElement>): void => {
    const input = event.currentTarget;
    if (input.value !== '' && !(input.selectionStart === 0 && input.selectionEnd === input.value.length)) return;
    const text = event.clipboardData.getData('text/plain');
    if (!text.trim()) return;
    const found = recogniser.recognise(text);
    if (found === PENDING || !found) return;
    event.preventDefault();
    openTool(found, text);
  };
  // ⌘Enter / Ctrl+Enter anywhere in the modal while a tool is open presses the tool's first Copy button (a listener on
  // the dialog, before the tool's own). Opening a tool puts the keyboard on «All tools»: Tab goes on into the tool.
  const toolOpen = chosen !== null;
  useEffect(() => {
    const frame = body.current;
    const dialog = frame?.closest<HTMLElement>('[data-tool-palette]');
    if (!toolOpen || !frame || !dialog) return;
    dialog.querySelector<HTMLButtonElement>('[data-tool-palette-back]')?.focus();
    const onToolKey = (event: globalThis.KeyboardEvent): void => {
      // ⌫ outside a text field: back to the list, the way back while Escape closes the modal.
      if (
        escCloses &&
        event.key === 'Backspace' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        !editsText(event.target)
      ) {
        event.preventDefault();
        event.stopPropagation();
        dialog.querySelector<HTMLButtonElement>('[data-tool-palette-back]')?.click();
        return;
      }
      if (event.key !== 'Enter' || !(mac ? event.metaKey : event.ctrlKey) || event.shiftKey || event.altKey) return;
      const button = firstCopyButton(frame);
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      button.click();
    };
    dialog.addEventListener('keydown', onToolKey, true);
    return () => dialog.removeEventListener('keydown', onToolKey, true);
  }, [toolOpen, mac, escCloses]);
  // A value copied in the tool closes the modal (`copyCloses`): any copy button turning «Copied».
  const closeNow = useRef(close);
  closeNow.current = close;
  useEffect(() => {
    const frame = body.current;
    if (!toolOpen || !copyCloses || !frame) return;
    const watch = new MutationObserver(records => {
      if (copiedIn(records)) closeNow.current();
    });
    watch.observe(frame, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-copied'],
      attributeOldValue: true,
    });
    return () => watch.disconnect();
  }, [toolOpen, copyCloses]);

  const T = SHELL_TEXT.toolPalette;
  const keys = {
    up: <kbd className="cn-kbd">{SHELL_TEXT.up}</kbd>,
    down: <kbd className="cn-kbd">{SHELL_TEXT.down}</kbd>,
    enter: <kbd className="cn-kbd">{START_TEXT.keys.enter}</kbd>,
    escape: <kbd className="cn-kbd">{START_TEXT.keys.escape}</kbd>,
    copy: <kbd className="cn-kbd">{mac ? '⌘↩' : `Ctrl+${START_TEXT.keys.enter}`}</kbd>,
    backspace: <kbd className="cn-kbd">{mac ? '⌫' : 'Backspace'}</kbd>,
  };

  if (chosen)
    return (
      <div className="kit-tool-palette-tool" data-tool-palette-tool={chosen.tool.id}>
        <DialogTitle className="sr-only">{toolTitle(chosen.tool)}</DialogTitle>
        <div className="kit-tool-palette-bar">
          <Button variant="ghost" size="sm" onClick={back} data-tool-palette-back="">
            <ArrowLeftIcon aria-hidden="true" />
            {T.back}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => leave(`#/tools/${chosen.tool.id}`)}>
            <SquareArrowOutUpRightIcon aria-hidden="true" />
            {T.openInTools}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="ms-auto"
            aria-label={T.close}
            title={T.close}
            onClick={close}
            data-tool-palette-close="">
            <XIcon aria-hidden="true" />
          </Button>
        </div>
        <div ref={body} className="kit-tool-palette-body">
          <ToolInModal
            key={chosen.tool.id}
            tool={chosen.tool}
            history={history}
            {...(chosen.input !== undefined && { input: chosen.input })}
          />
        </div>
        <p className="kit-palette-hint">{richText(escCloses ? T.toolHintClose() : T.toolHint(), keys)}</p>
      </div>
    );

  const nothing = query.trim() !== '' && !results.length;
  return (
    <>
      <DialogTitle className="sr-only">{T.title}</DialogTitle>
      <div className="kit-palette-field">
        <SearchIcon aria-hidden="true" className="kit-palette-icon" />
        <input
          ref={field}
          className="kit-palette-input"
          type="text"
          role="combobox"
          aria-label={T.title}
          aria-autocomplete="list"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={current >= 0 ? `${listId}-${current}` : undefined}
          placeholder={T.placeholder}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          data-autofocus=""
        />
      </div>
      <FinderList
        id={listId}
        className="kit-command-results kit-palette-results kit-tool-palette-results"
        groups={groups}
        current={current}
        onHover={setActive}
        onTake={take}
        hidden={!results.length}
      />
      {nothing && (
        <p className="kit-palette-empty" role="status">
          {richText(T.nothing(), { query: <q>{query.trim()}</q> })}
        </p>
      )}
      <p className="kit-palette-hint">{richText(T.hint(), keys)}</p>
    </>
  );
};

export const ToolPalette = ({
  open,
  onOpenChange,
  history,
  go,
  onClosed,
  mac,
  escCloses = true,
  copyCloses = true,
}: ToolPaletteProps): ReactElement => {
  const went = useRef(false);
  const leave = (hash: string): void => {
    went.current = true;
    onOpenChange(false);
    go(hash);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (next) went.current = false;
        onOpenChange(next);
      }}>
      <DialogContent
        className="kit-palette kit-tool-palette"
        showCloseButton={false}
        aria-describedby={undefined}
        data-tool-palette=""
        onOpenAutoFocus={e => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector<HTMLInputElement>('[data-autofocus]')?.focus();
        }}
        onEscapeKeyDown={e => {
          // Escape closes the modal; with the setting off, in a tool it goes back to the list first.
          if (escCloses) return;
          const back = document.querySelector<HTMLButtonElement>('[data-tool-palette] [data-tool-palette-back]');
          if (back) {
            e.preventDefault();
            back.click();
          }
        }}
        onCloseAutoFocus={e => {
          e.preventDefault();
          onClosed(went.current);
          went.current = false;
        }}>
        <Body
          history={history}
          leave={leave}
          mac={mac}
          escCloses={escCloses}
          copyCloses={copyCloses}
          close={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
};

export default ToolPalette;
