/**
 * «Compare code» (D11): a toolbar and the two-editor view filling the rest. The editors are the page: text gets in by
 * dropping files (anywhere on the section, the editor included), opening files, pasting, or typing into a side
 * switched to edit mode; with nothing loaded the example of the selected language is shown. The editor page in the
 * iframe (src/viewer/) owns the two texts and compares them in its wasm module (crates/review-view: the comparison
 * lives in Rust, D13) — on a request, and by itself as the user edits. This page keeps what it says about each side
 * (compare/state.ts), and its toolbar is the list of compare/actions.ts. Nothing opened or typed here is stored; the
 * only writes are the user's Save and Save as. The editor keeps the keys pressed in it, so it hands up the page's
 * shortcuts and the frame's (`frameKeys`: ⌘K for the shell's palette).
 *
 * Indentation (D39): each side opens with what applies to its own text (../editor/useEditorIndent.ts — detected from
 * it, the language's values, the settings), and each side's bar has its indent indicator: what applies there and the
 * person's choice for that side's text, which lasts until another text replaces it (a swap carries it along).
 *
 * After the counts, «Previous change» and «Next change» (../editor/ChangeNav.tsx): the editor brings the change before
 * or after the one shown last into view, past the last back to the first; the same commands as the Projects section's
 * diff, with the same keys. A new comparison opens at its first change (not one whose right side is being edited:
 * the reveal selects the change's lines), and «Next change» goes on from there.
 *
 * Under the side bars, one strip of the editor's buttons over each side (../editor/EditorStrip.tsx): the editor's own
 * commands on that side and its two view toggles (Wrap long lines greyed: side by side nothing wraps). The side bar
 * keeps its own actions — Save among them, so the strip has none; what does not fit a narrow side goes into the strip's
 * more menu.
 */
import { ChangeNav, NEXT_CHANGE, PREVIOUS_CHANGE, changeStep } from '../editor/ChangeNav';
import { EditorStrip } from '../editor/EditorStrip';
import { IndentIndicator } from '../editor/IndentIndicator';
import { runStripCommand, viewChoice } from '../editor/strip';
import { EDITOR_TEXT } from '../editor/text';
import { useEditorCompletion } from '../editor/useEditorCompletion';
import { useEditorIndent } from '../editor/useEditorIndent';
import { routeHash } from '../route';
import { useOffer } from '../shell/sectionKeys';
import { createDebug } from '@extension/logger';
import { sideWord } from '@src/compare/actions';
import { collectDrop } from '@src/compare/files';
import { isOpenedFileOrigin } from '@src/compare/handoff';
import { LANGUAGES, labelOf, languageOfFile } from '@src/compare/languages';
import {
  SIDES,
  initialState,
  isEmptyComparison,
  languageAfter,
  other,
  place,
  reduce,
  sideName,
} from '@src/compare/state';
import { COMPARE_TEXT } from '@src/compare/text';
import { DEFAULT_PROFILE } from '@src/editorSettings/profiles';
import { keyLabel } from '@src/shared/keyLabels';
import { VIEWER_PAGE } from '@src/shared/pages';
import { chordOf, isFromViewer, isMac, keepsThroughReplacement, sameChord } from '@src/shared/viewerProtocol';
import { Button } from '@workspace/ui/button';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@workspace/ui/tooltip';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { StripPort } from '../editor/strip';
import type { SectionKeys } from '../shell/sectionKeys';
import type { EditorStanding } from '@extension/review-wasm';
import type { ActionContext, CompareAction, ComparePort } from '@src/compare/actions';
import type { CompareBehaviors } from '@src/compare/behaviors';
import type { SideText } from '@src/compare/files';
import type { Arrival, CompareState, Notice, Side, Tone } from '@src/compare/state';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { FrameKeys } from '@src/shared/keys';
import type { DroppedEntry, KeyChord, ToViewer, ViewerCommand } from '@src/shared/viewerProtocol';
import type { DragEvent, ReactElement } from 'react';

const debug = createDebug('app:compare');

/** The language of the example the page opens with. */
export const DEFAULT_LANGUAGE = 'rust';

/** Where the texts of the module's status line come from: the changed side's name, else the original's. */
const pathOf = (state: CompareState): string => state.sides.new.fileName ?? state.sides.old.fileName ?? 'untitled';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, iframe, [tabindex]';

const ActionButton = ({
  action,
  side,
  state,
  mac,
  onRun,
}: {
  action: CompareAction;
  side: Side | null;
  state: CompareState;
  mac: boolean;
  onRun: (action: CompareAction, side: Side | null) => void;
}): ReactElement => {
  const Icon = action.icon;
  const pressed = action.pressed?.(state, side);
  const label = side ? COMPARE_TEXT.actionOnSide(action.title, sideWord(side)) : action.title;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={pressed === undefined ? undefined : pressed}
          data-action={action.id}
          data-pressed={pressed ? '' : undefined}
          className="kit-compare-action"
          disabled={!action.enabled(state, side)}
          onClick={() => onRun(action, side)}>
          <Icon aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {action.title}
        {action.shortcut && <kbd className="cn-kbd">{keyLabel(action.shortcut, mac)}</kbd>}
      </TooltipContent>
    </Tooltip>
  );
};

/** Where the editor page comes from: the extension's own page, or a document of its own (the product site's frame). */
export type ViewerFrame = { readonly src: string } | { readonly srcDoc: string };

export interface ComparePageProps {
  behaviors: CompareBehaviors;
  /** The editor's page in the frame; absent: the extension's (src/viewer/). */
  viewer?: ViewerFrame;
  /** Settings → Editor's address, offered by the indent indicators; null: none (a page without the extension's settings). */
  editorSettingsHref?: string | null;
  /** The level of the page's title: a section of the shell (1, the default), or a part of another page. */
  titleLevel?: 1 | 2 | 3;
  /** The shortcuts of the frame around the page (the shell's palette), handed up from the editor as well. */
  frameKeys?: FrameKeys;
  /** The editor's settings (D39); absent: the editors keep their own defaults and there are no indicators. */
  editorSettings?: EditorSettingsBehaviors;
  /** The user's shortcuts as the section gets them (the shell's); absent: no keys. */
  keys?: SectionKeys;
}

export const ComparePage = ({
  behaviors,
  viewer = { src: `/${VIEWER_PAGE}` },
  editorSettingsHref = routeHash({ section: 'settings', area: 'editor' }),
  titleLevel = 1,
  frameKeys,
  editorSettings,
  keys,
}: ComparePageProps): ReactElement => {
  const [state, dispatch] = useReducer(reduce, DEFAULT_LANGUAGE, initialState);
  const frameKeysRef = useRef(frameKeys);
  frameKeysRef.current = frameKeys;
  // The page's shortcuts and the frame's: the editor keeps every key it is not told to hand up.
  const keysMessage = useCallback(
    (): ToViewer => ({
      type: 'viewer/keys',
      keys: [
        ...behaviors.actions.flatMap(a => (a.shortcut ? [a.shortcut] : [])),
        ...(frameKeysRef.current?.keys ?? []),
      ],
    }),
    [behaviors.actions],
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const frame = useRef<HTMLIFrameElement>(null);
  const mac = useMemo(() => isMac(), []);
  const sideActions = behaviors.actions.filter(a => a.scope === 'side');
  const commonActions = behaviors.actions.filter(a => a.scope === 'common');

  // ---- the editor page: requests, reads, answers --------------------------------------------------------------
  const viewerReady = useRef(false);
  // Messages for an editor that has not drawn yet; a full comparison drops what waited before it.
  const outbox = useRef<ToViewer[]>([]);
  const nextId = useRef(0);
  // The latest request that changes what is shown: only its answer (or an edit's) is taken.
  const latest = useRef(0);
  const reads = useRef(new Map<number, { resolve: (text: string) => void; reject: (error: Error) => void }>());
  const commands = useRef(
    new Map<number, { resolve: (done: { copied?: string }) => void; reject: (error: Error) => void }>(),
  );
  const [shown, setShown] = useState({ count: 0, path: '' });
  // The change «Previous change» / «Next change» brought into view last; -1: none yet in what is shown.
  const hunk = useRef(-1);
  // What the sides offer the editor's commands, as the module last said; before it has: nothing.
  const [standing, setStanding] = useState<EditorStanding>({
    old: { editable: false, empty: true, selection: false },
    new: { editable: false, empty: true, selection: false },
  });

  const post = useCallback((message: ToViewer) => {
    if (viewerReady.current) frame.current?.contentWindow?.postMessage(message, location.origin);
    else
      outbox.current =
        message.type === 'viewer/compare'
          ? [...outbox.current.filter(keepsThroughReplacement), message]
          : [...outbox.current, message];
  }, []);
  // The user changed a shortcut (on any page): the editor hands up the new set from now on.
  const frameKeyList = frameKeys?.keys;
  useEffect(() => {
    if (viewerReady.current) frame.current?.contentWindow?.postMessage(keysMessage(), location.origin);
  }, [frameKeyList, keysMessage]);
  const request = useCallback(
    (make: (id: number) => ToViewer) => {
      const id = ++nextId.current;
      latest.current = id;
      post(make(id));
    },
    [post],
  );
  const read = useCallback(
    (side: Side) =>
      new Promise<string>((resolve, reject) => {
        if (!viewerReady.current) return reject(new Error(COMPARE_TEXT.editorLoading));
        const id = ++nextId.current;
        reads.current.set(id, { resolve, reject });
        post({ type: 'viewer/read', id, side });
      }),
    [post],
  );
  const say = useCallback(
    (text: string, tone: Tone = 'info') => dispatch({ type: 'notice', notice: { tone, text } }),
    [],
  );
  // The strips' roads to the editor: its commands on a side, and a side's text.
  const stripPort: StripPort = useMemo(
    () => ({
      command: (side: Side, command: ViewerCommand, text?: string) =>
        new Promise<{ copied?: string }>((resolve, reject) => {
          if (!viewerReady.current) return reject(new Error(COMPARE_TEXT.editorLoading));
          // The keyboard goes into the frame, and there into the side's editor (the editor page focuses it).
          frame.current?.focus();
          frame.current?.contentWindow?.focus();
          const id = ++nextId.current;
          commands.current.set(id, { resolve, reject });
          post({ type: 'viewer/command', id, side, command, ...(text !== undefined && { text }) });
        }),
      read,
    }),
    [post, read],
  );
  const indent = useEditorIndent(editorSettings, post, DEFAULT_LANGUAGE);
  // Completion (D66): level 1 on both sides; no project here, so never level 2.
  useEditorCompletion(editorSettings, post);
  const indentRef = useRef(indent);
  indentRef.current = indent;
  // The side whose indicator a shortcut opened.
  const [indentOpen, setIndentOpen] = useState<Side | null>(null);

  // ---- the example ---------------------------------------------------------------------------------------------
  // Bumped whenever the user's own text arrives, so an example still loading does not land over it.
  const generation = useRef(0);
  const showExample = useCallback(
    async (language: string) => {
      const ticket = ++generation.current;
      let pair;
      try {
        pair = await behaviors.examples.load(language);
      } catch {
        // The examples are a file of their own, loaded on the first use: a page left open over a rebuilt or updated
        // extension asks for a file that is no longer there. Said, not swallowed — the button would seem dead.
        if (ticket === generation.current) say(COMPARE_TEXT.exampleNotLoaded, 'error');
        return;
      }
      if (ticket !== generation.current) return;
      if (!pair) {
        dispatch({ type: 'language', language });
        indentRef.current.setLanguage(language);
        request(id => ({ type: 'viewer/set-language', id, language }));
        return;
      }
      for (const side of SIDES)
        if (stateRef.current.sides[side].editable)
          post({ type: 'viewer/set-editable', side, editable: false, focus: false });
      dispatch({
        type: 'example',
        language,
        names: { old: pair.before.name, new: pair.after.name },
        empty: { old: !pair.before.text, new: !pair.after.text },
      });
      const editor = indentRef.current.open({ old: pair.before.text, new: pair.after.text }, language);
      request(id => ({
        type: 'viewer/compare',
        id,
        request: {
          path: pair.after.name,
          language,
          oldText: pair.before.text,
          newText: pair.after.text,
          ...(editor && { editor }),
        },
      }));
    },
    [behaviors.examples, post, request, say],
  );
  // Texts another part of the page handed over (a tool sending the person here: TextSource.handed) come instead of the
  // example — two: the original and the changed text; one: the original. Taken once, so StrictMode's second run finds
  // none and the example it asks for is dropped by the generation the arrival bumps.
  const portRef = useRef<ComparePort | null>(null);
  useEffect(() => {
    const handed = behaviors.texts.handed?.() ?? [];
    if (!handed.length) return void showExample(DEFAULT_LANGUAGE);
    // As when the example goes away: plain text unless a name tells the language.
    stateRef.current = reduce(stateRef.current, { type: 'language', language: 'text' });
    dispatch({ type: 'language', language: 'text' });
    // One text: an empty changed side — both go in one comparison, the editor's first.
    const pair = [handed[0]!, handed[1] ?? { text: '', fileName: null, handle: null, bom: false }];
    void portRef.current?.load(pair, null, 'handed');
  }, [behaviors.texts, showExample]);

  // ---- what the actions may do (ComparePort) -------------------------------------------------------------------
  const lastSide = useRef<Side>('new');
  const confirmLoss = useCallback(
    async (sides: readonly Side[]) => {
      const losing = sides.filter(side => stateRef.current.sides[side].modified);
      if (!losing.length) return true;
      return behaviors.confirmDiscard(COMPARE_TEXT.confirmLoss(losing.length === 2 ? null : sideWord(losing[0]!)));
    },
    [behaviors],
  );

  const port: ComparePort = useMemo(
    () => ({
      async load(texts: readonly SideText[], side: Side | null, origin: Arrival['origin']) {
        const placed = place(texts, side, origin);
        if ('problem' in placed) return say(placed.problem, 'error');
        const { arrivals } = placed;
        if (!(await confirmLoss(arrivals.map(a => a.side)))) return say(COMPARE_TEXT.keptEdits);
        generation.current++;
        const before = stateRef.current;
        const language = languageAfter(before, arrivals, languageOfFile);
        for (const { side: target } of arrivals)
          if (before.sides[target].editable)
            post({ type: 'viewer/set-editable', side: target, editable: false, focus: false });
        dispatch({ type: 'arrived', arrivals, language });
        const after = reduce(before, { type: 'arrived', arrivals, language });
        const textOf = (target: Side): string | undefined => arrivals.find(a => a.side === target)?.text.text;
        const first = arrivals[0]!;
        if (arrivals.length === 2 || before.sides[other(first.side)].origin === 'example') {
          // Both sides change: the other side's example goes too.
          const oldText = textOf('old') ?? '';
          const newText = textOf('new') ?? '';
          const editor = indentRef.current.open({ old: oldText, new: newText }, language);
          request(id => ({
            type: 'viewer/compare',
            id,
            request: { path: pathOf(after), language, oldText, newText, ...(editor && { editor }) },
          }));
        } else {
          if (language !== before.language) request(id => ({ type: 'viewer/set-language', id, language }));
          request(id => ({
            type: 'viewer/set-side',
            id,
            request: { side: first.side, text: first.text.text, path: pathOf(after) },
          }));
          // After the text: its indentation is detected and sent as a change of that side.
          indentRef.current.setLanguage(language);
          indentRef.current.replaceSide(first.side, first.text.text);
        }
        const named = arrivals.map(
          a =>
            a.text.fileName ??
            (origin === 'clipboard'
              ? COMPARE_TEXT.arrivedName.clipboard
              : origin === 'handed'
                ? COMPARE_TEXT.arrivedName.handed
                : COMPARE_TEXT.arrivedName.dropped),
        );
        const projectSide = arrivals.find(a => a.text.project);
        const pairSaid = (): string => {
          const project = projectSide?.text.project;
          if (!projectSide || !project) return COMPARE_TEXT.arrived.pair(named[0]!, named[1]!);
          const said = isOpenedFileOrigin(project) ? COMPARE_TEXT.arrived.pairOpened : COMPARE_TEXT.arrived.pairProject;
          return said(named[0]!, named[1]!, sideWord(projectSide.side));
        };
        say(
          origin === 'handed' && arrivals.length === 2 && arrivals.every(a => !a.text.fileName)
            ? COMPARE_TEXT.arrived.pastedPair
            : arrivals.length === 2
              ? pairSaid()
              : COMPARE_TEXT.arrived.single(named[0]!, sideWord(first.side)),
          'success',
        );
      },
      read,
      setEditable(side: Side, editable: boolean) {
        lastSide.current = side;
        dispatch({ type: 'editable', side, editable });
        if (editable) frame.current?.contentWindow?.focus();
        post({ type: 'viewer/set-editable', side, editable, focus: editable });
        say(COMPARE_TEXT.editing(editable, sideWord(side)));
      },
      async clear(side: Side) {
        if (!(await confirmLoss([side]))) return;
        generation.current++;
        const before = stateRef.current;
        if (before.sides[side].editable) post({ type: 'viewer/set-editable', side, editable: false, focus: false });
        dispatch({ type: 'cleared', side });
        if (before.sides[other(side)].origin === 'example') {
          const editor = indentRef.current.open({ old: '', new: '' }, before.language);
          request(id => ({
            type: 'viewer/compare',
            id,
            request: {
              path: 'untitled',
              language: before.language,
              oldText: '',
              newText: '',
              ...(editor && { editor }),
            },
          }));
        } else {
          request(id => ({
            type: 'viewer/set-side',
            id,
            request: { side, text: '', path: pathOf(reduce(before, { type: 'cleared', side })) },
          }));
          indentRef.current.replaceSide(side, '');
        }
      },
      swap() {
        dispatch({ type: 'swapped' });
        request(id => ({ type: 'viewer/swap', id }));
        indentRef.current.swap();
        say(COMPARE_TEXT.swapped);
      },
      saved(side: Side, text: string, fileName: string, handle: FileSystemFileHandle | null, leftProject?: boolean) {
        dispatch({ type: 'saved', side, fileName, handle, ...(leftProject && { leftProject }) });
        request(id => ({ type: 'viewer/mark-saved', id, side, text }));
      },
      say,
    }),
    [confirmLoss, post, read, request, say],
  );
  portRef.current = port;

  const runAction = useCallback(
    (action: CompareAction, side: Side | null) => {
      if (side) lastSide.current = side;
      const context: ActionContext = { side, state: stateRef.current, page: port, behaviors };
      if (!action.enabled(context.state, side)) return;
      action
        .run(context)
        .catch((error: unknown) => say(error instanceof Error ? error.message : String(error), 'error'));
    },
    [behaviors, port, say],
  );
  const runShortcut = useCallback(
    (chord: KeyChord, side: Side | null): boolean => {
      const action = behaviors.actions.find(a => a.shortcut && sameChord(a.shortcut, chord));
      if (!action) return false;
      runAction(action, action.scope === 'side' ? (side ?? lastSide.current) : null);
      return true;
    },
    [behaviors.actions, runAction],
  );

  // ---- drops --------------------------------------------------------------------------------------------------
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState<Side | null>(null);
  const handleDrop = useCallback(
    async (entries: readonly DroppedEntry[], side: Side | null) => {
      setDragging(false);
      setOver(null);
      if (!entries.length) return;
      const incoming = await behaviors.texts.drop(entries);
      if (incoming.problems.length) return say(COMPARE_TEXT.nothingOpened(incoming.problems.join('; ')), 'error');
      await port.load(incoming.texts, side, entries.every(e => e.text !== null) ? 'dropped' : 'file');
    },
    [behaviors.texts, port, say],
  );
  const dropOn = (side: Side) => (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    void collectDrop(event.dataTransfer).then(entries => handleDrop(entries, side));
  };
  const dragOver = (side: Side) => (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (over !== side) setOver(side);
  };

  // Window-wide: a drag entering the page shows the drop targets; a drop beside them never navigates the tab away.
  useEffect(() => {
    const carriesText = (event: globalThis.DragEvent): boolean =>
      !!event.dataTransfer &&
      (event.dataTransfer.types.includes('Files') || event.dataTransfer.types.includes('text/plain'));
    const onEnter = (event: globalThis.DragEvent): void => {
      if (carriesText(event)) setDragging(true);
    };
    const onOver = (event: globalThis.DragEvent): void => {
      if (carriesText(event)) event.preventDefault();
    };
    const onLeave = (event: globalThis.DragEvent): void => {
      if (!event.relatedTarget) {
        setDragging(false);
        setOver(null);
      }
    };
    const onDrop = (event: globalThis.DragEvent): void => {
      if (!event.dataTransfer) return;
      event.preventDefault();
      void collectDrop(event.dataTransfer).then(entries => handleDrop(entries, null));
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleDrop]);

  // ---- keyboard: the shortcuts, Tab into and out of the editor -------------------------------------------------
  const tabbed = useRef({ at: -Infinity, backwards: false });
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Tab') tabbed.current = { at: performance.now(), backwards: event.shiftKey };
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-side]') : null;
      const side = (target?.dataset.side as Side | undefined) ?? null;
      if (runShortcut(chordOf(event, mac), side)) event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mac, runShortcut]);
  const leaveEditor = useCallback((backwards: boolean) => {
    const all = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      el => el.tabIndex >= 0 && el.offsetParent !== null,
    );
    const at = all.indexOf(frame.current!);
    const target = backwards ? all[at - 1] : (all[at + 1] ?? all[0]);
    target?.focus();
  }, []);
  const enterEditor = (): void => {
    // Keyboard only: a click places the caret itself.
    if (performance.now() - tabbed.current.at > 300) return;
    post({ type: 'viewer/focus', side: tabbed.current.backwards ? 'new' : 'old' });
  };

  // ---- the editor page's messages ------------------------------------------------------------------------------
  const handlers = useRef({ runShortcut, handleDrop, leaveEditor });
  handlers.current = { runShortcut, handleDrop, leaveEditor };
  const grammarNotes = useRef(new Set<string>());
  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      const data: unknown = event.data;
      if (!isFromViewer(data)) return;
      switch (data.type) {
        case 'viewer/ready': {
          viewerReady.current = true;
          dispatch({ type: 'viewer', viewer: 'ready' });
          for (const message of [keysMessage(), ...outbox.current])
            frame.current?.contentWindow?.postMessage(message, location.origin);
          outbox.current = [];
          return;
        }
        case 'viewer/shown': {
          if (data.id === undefined ? data.shown.cause !== 'edit' : data.id !== latest.current) return;
          dispatch({ type: 'shown', shown: data.shown });
          setShown(s => ({ count: s.count + 1, path: data.shown.path }));
          hunk.current = -1;
          // A new comparison (a request's answer, not an edit) opens at its first change; on a side being edited
          // nothing moves, as the reveal selects the change's lines there.
          if (data.id !== undefined && data.shown.changes > 0 && !data.shown.sides.new.editable) {
            hunk.current = 0;
            frame.current?.contentWindow?.postMessage({ type: 'viewer/reveal-hunk', index: 0 }, location.origin);
          }
          return;
        }
        case 'viewer/text':
          reads.current.get(data.id)?.resolve(data.text);
          reads.current.delete(data.id);
          return;
        case 'viewer/standing':
          setStanding(data.standing);
          return;
        case 'viewer/done':
          commands.current.get(data.id)?.resolve(data.copied !== undefined ? { copied: data.copied } : {});
          commands.current.delete(data.id);
          return;
        case 'viewer/error': {
          const pending =
            data.id !== undefined ? (reads.current.get(data.id) ?? commands.current.get(data.id)) : undefined;
          if (pending) {
            pending.reject(new Error(data.message));
            reads.current.delete(data.id!);
            commands.current.delete(data.id!);
          } else if (data.id === undefined) {
            if (!viewerReady.current) dispatch({ type: 'viewer', viewer: 'error', failure: data.message });
            dispatch({ type: 'notice', notice: { tone: 'error', text: data.message } });
          } else if (data.id === latest.current) {
            dispatch({ type: 'notice', notice: { tone: 'error', text: data.message } });
          }
          return;
        }
        case 'viewer/drag':
          setDragging(true);
          return;
        case 'viewer/drop':
          void handlers.current.handleDrop(data.entries, data.side);
          return;
        case 'viewer/key':
          if (data.side) lastSide.current = data.side;
          if (!handlers.current.runShortcut(data.chord, data.side)) frameKeysRef.current?.run(data.chord);
          return;
        case 'viewer/leave':
          handlers.current.leaveEditor(data.backwards);
          return;
        case 'viewer/grammar':
          // A grammar file of the mixed highlighter build that could not be used: texts in that language stay plain.
          // A note, not the editor's error — logged once.
          if (data.state === 'failed' && !grammarNotes.current.has(data.language)) {
            grammarNotes.current.add(data.language);
            debug.warn(`grammar ${data.language}: ${data.message}`);
          }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [behaviors.actions, keysMessage]);

  const onLanguage = (language: string): void => {
    if (stateRef.current.example !== null) void showExample(language);
    else {
      dispatch({ type: 'language', language });
      request(id => ({ type: 'viewer/set-language', id, language }));
      indent.setLanguage(language);
    }
  };
  // «Previous change» / «Next change»: the editor brings the hunk before or after the one shown last into view; a new
  // comparison starts at its first change, an edit again before the first.
  const changeCount = state.viewer === 'ready' ? (state.counts?.changes ?? 0) : 0;
  const stepChange = (by: 1 | -1): void => {
    if (!changeCount) return;
    hunk.current = changeStep(hunk.current, by, changeCount);
    post({ type: 'viewer/reveal-hunk', index: hunk.current });
  };
  // The indent indicator of the side used last (D39), by its shortcut; the changes, by theirs.
  useOffer(keys, {
    'editor:indentation': indent.enabled && (() => setIndentOpen(lastSide.current)),
    [NEXT_CHANGE]: changeCount > 0 && (() => stepChange(1)),
    [PREVIOUS_CHANGE]: changeCount > 0 && (() => stepChange(-1)),
  });

  // ---- rendering ------------------------------------------------------------------------------------------------
  const { counts, failure } = state;
  // Without an editor nothing else the page would say holds: the example is not shown, a text opened goes nowhere.
  const notice: Notice | null =
    failure === null ? state.notice : { tone: 'error', text: COMPARE_TEXT.editorFailed(failure) };
  const empty = state.viewer === 'ready' && isEmptyComparison(state);
  const noticeText = notice?.text ?? (state.example !== null ? COMPARE_TEXT.exampleNotice : '');
  const Title = `h${titleLevel}` as const;

  return (
    <TooltipProvider>
      <section className="kit-compare" aria-labelledby="compare-title">
        <div className="kit-compare-bar">
          <Title id="compare-title" className="kit-compare-title">
            {COMPARE_TEXT.title}
          </Title>
          <p className="kit-compare-notice" role="status" data-tone={notice?.tone ?? 'info'}>
            {noticeText}
          </p>
          <div className="kit-compare-tools">
            <Label htmlFor="compare-language" className="sr-only">
              {COMPARE_TEXT.language}
            </Label>
            <Select value={state.language} onValueChange={onLanguage}>
              <SelectTrigger id="compare-language" className="min-w-36" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map(l => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {commonActions.map(action => (
              <ActionButton key={action.id} action={action} side={null} state={state} mac={mac} onRun={runAction} />
            ))}
            <span
              className="kit-compare-counts"
              data-viewer-state={state.viewer}
              data-shown={shown.count}
              data-shown-path={shown.path}
              data-changes={counts?.changes}
              data-added={counts?.added}
              data-removed={counts?.removed}
              title={counts ? COMPARE_TEXT.countsTitle(counts.changes, counts.added, counts.removed) : undefined}>
              {state.viewer === 'loading' && COMPARE_TEXT.loadingEditor}
              {state.viewer === 'ready' &&
                counts &&
                (counts.changes === 0 ? (
                  COMPARE_TEXT.noDifferences
                ) : (
                  <>
                    {COMPARE_TEXT.changes(counts.changes)}
                    <span className="kit-compare-added">+{counts.added}</span>
                    <span className="kit-compare-removed">−{counts.removed}</span>
                  </>
                ))}
            </span>
            <ChangeNav
              count={changeCount}
              keys={keys}
              ready={state.viewer === 'ready' && !!counts}
              onStep={stepChange}
            />
          </div>
        </div>

        <div className="kit-compare-sides">
          {SIDES.map(side => {
            const meta = state.sides[side];
            return (
              <div
                key={side}
                className="kit-compare-side"
                role="group"
                aria-label={COMPARE_TEXT.sideGroup(side)}
                data-side={side}
                onFocus={() => (lastSide.current = side)}>
                <span className="kit-compare-side-role">{COMPARE_TEXT.role[side]}</span>
                <span className="kit-compare-side-name" title={meta.fileName ?? undefined} data-origin={meta.origin}>
                  {sideName(meta)}
                </span>
                {meta.origin === 'example' && <span className="kit-compare-badge">{COMPARE_TEXT.badge.example}</span>}
                {meta.project &&
                  (isOpenedFileOrigin(meta.project) ? (
                    <span
                      className="kit-compare-badge"
                      data-badge="opened-file"
                      title={COMPARE_TEXT.badge.openedFileTitle(meta.project.displayPath)}>
                      {COMPARE_TEXT.badge.openedFile}
                    </span>
                  ) : (
                    <span
                      className="kit-compare-badge"
                      data-badge="project"
                      title={COMPARE_TEXT.badge.projectTitle(meta.project.path)}>
                      {COMPARE_TEXT.badge.project}
                    </span>
                  ))}
                {meta.editable && (
                  <span className="kit-compare-badge" data-badge="editing">
                    {COMPARE_TEXT.badge.editing}
                  </span>
                )}
                {meta.modified && (
                  <span className="kit-compare-badge" data-badge="modified" title={COMPARE_TEXT.badge.editedTitle}>
                    {COMPARE_TEXT.badge.edited}
                  </span>
                )}
                {indent.enabled && (
                  <IndentIndicator
                    effective={indent.effective[side]}
                    choice={indent.choice[side]}
                    languageLabel={labelOf(state.language)}
                    onChoose={choice => indent.choose(side, choice)}
                    side={sideWord(side)}
                    compact
                    open={indentOpen === side}
                    onOpenChange={open => setIndentOpen(open ? side : null)}
                    {...(editorSettingsHref !== null && { settingsHref: editorSettingsHref })}
                    {...(indent.profile.id !== DEFAULT_PROFILE && { profileName: indent.profile.name })}
                  />
                )}
                <div className="kit-compare-side-actions">
                  {sideActions.map(action => (
                    <ActionButton
                      key={action.id}
                      action={action}
                      side={side}
                      state={state}
                      mac={mac}
                      onRun={runAction}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="kit-compare-strips">
          {SIDES.map(side => (
            <EditorStrip
              key={side}
              side={side}
              label={EDITOR_TEXT.stripLabelSide(sideWord(side))}
              state={{
                ready: state.viewer === 'ready',
                standing: standing[side],
                layout: 'diff',
                view: {
                  softWrap: indent.effective[side].values.softWrap,
                  whitespace: indent.effective[side].values.whitespace,
                },
                save: null,
                mac,
              }}
              onCommand={command => {
                lastSide.current = side;
                void runStripCommand(command, side, stripPort, behaviors.clipboard, say).catch((error: unknown) =>
                  say(error instanceof Error ? error.message : String(error), 'error'),
                );
              }}
              onView={(view, on) => indent.chooseView(side, viewChoice(view, on))}
            />
          ))}
        </div>

        <div className="kit-compare-view">
          <iframe
            ref={frame}
            className="kit-compare-frame"
            {...viewer}
            title={COMPARE_TEXT.frameTitle}
            onFocus={enterEditor}
          />
          {empty && !dragging && (
            <div className="kit-compare-empty">
              <p className="kit-compare-empty-title">{COMPARE_TEXT.empty.title}</p>
              <p className="kit-compare-empty-hint">{COMPARE_TEXT.empty.hint}</p>
              <Button variant="outline" size="sm" onClick={() => void showExample(state.language)}>
                {COMPARE_TEXT.empty.showExample}
              </Button>
            </div>
          )}
        </div>

        {dragging && (
          <div className="kit-compare-drop" data-testid="drop-targets">
            {SIDES.map(side => (
              <div
                key={side}
                className="kit-compare-drop-target"
                data-side={side}
                data-over={over === side ? '' : undefined}
                onDragOver={dragOver(side)}
                onDrop={dropOn(side)}>
                <span className="kit-compare-drop-label">
                  {COMPARE_TEXT.drop.label(sideWord(side))}
                  <span className="kit-compare-drop-hint">{COMPARE_TEXT.drop.hint}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </TooltipProvider>
  );
};
