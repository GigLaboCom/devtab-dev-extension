/**
 * The editor part (§8.4 «Редактор», §8.6, §8.6а): the open file in the editor module (the page in the iframe, the same
 * module as «Compare code») — the file itself, editable in a writable project and saved by itself (Р22); or a diff with
 * HEAD or with a point of the history, or two points compared. A binary, a too-large file and a link out of the
 * project are said, not opened; a secret and a file of a read-only project open read only. A file changed on disk
 * under an unsaved edit stops its saving and offers the three choices (Р23); without an unsaved edit the disk's text is
 * taken by itself — the editor is asked for its text first, so a keystroke whose edit has not reached the page yet still
 * counts. Each write goes through the composition root's saver (`projectSaver`: `file.save` from the version read); a
 * refusal of the companion's write policy is said in the page's words (./errors.ts), and the mark «runs code» that a
 * write names (a hooks folder among them, which a read does not) stays.
 *
 * A point compared with the previous one (`previous`, research local-history §9 item 14; ./comparePrevious.ts): the
 * previous version on the left — or an empty side where the file was not there — the point on the right, both read
 * only, each side named for what it is. The bar says when both texts are the same, how many rows without a text were
 * passed over, the newest stretch the companion did not watch between the two, and the newest rename the page made
 * between them (a feed asked across renames: «Renamed from …»); «Older» and «Newer» step through the feed as it was
 * when asked, without closing the comparison.
 *
 * Keys (D38): while a diff with changes is shown the part offers "next change" and "previous change" (the editor
 * brings the hunk into view, `viewer/reveal-hunk`; past the last one it starts again at the first, as the IDEs' diff
 * viewers do), while the file / diff switch is there, "switch file and diff", and while a point is compared with the
 * previous one, "older comparison" and "newer comparison" where the step is there (no default key). The bar of a diff
 * has the first two as buttons (../editor/ChangeNav.tsx) after how many changes there are — «No changes» where the two
 * sides are the same, a file committed meanwhile among them. A diff opened, or switched to from the file, starts at its
 * first change unless a line or a hunk is asked for or the caret stood further down the file (it is brought back
 * there); the file or diff chosen for a path holds while the project is open (./useWorkspace.ts `open`).
 *
 * Indentation (D39): each text is opened with what applies to it (../editor/useEditorIndent.ts — detected from its
 * content, its language's values, the settings), and the indent indicator in the bar shows it and changes it for this
 * file; the choice holds across the file and diff views of the same path and is forgotten when another file opens.
 * The project's own settings (its `.editorconfig`, Pro) are asked for with the file's text — both reads at once — so
 * the file opens with them; when the project's settings change (the `files.changed` event names an `.editorconfig`)
 * the open file is resolved again. The profile in force is the project's own, if it names one, else the active one;
 * the indicator's popup chooses the project's own where profiles exist. In the free edition the popup says that a
 * project's `.editorconfig` is part of Pro only for a project that has one in its root, as the Files tree listed it —
 * nothing is read for that (D40).
 *
 * The strip of the editor's buttons (../editor/EditorStrip.tsx) stands over the editor while a file or a diff is shown,
 * acting on the file (the right side of a diff): the editor's own commands, and at its head — while that side is the open file — the
 * section's Save, the very action of ⌘S (`flush('explicit')`), greyed with the reason when the file is read only or
 * there is nothing new to save. Its Wrap long lines and Show whitespace are a choice for this file over the saved
 * settings, kept like the indicator's (the file and diff views of one path share it).
 *
 * Navigation by name (D64; ./useEditorNavigation.ts): while the file itself is shown and «Code navigation» is not Off,
 * ⌘-click (Ctrl-click) on a name and «Go to declaration» open where it is declared — one place at once, several in a
 * list (./SymbolPicker.tsx), none as a quiet line in the bar —; «Back to where I was» returns, «File structure» lists
 * what the file declares. Only with a companion that lists the index's methods; with an older one the keys say so.
 *
 * The git history (D71): the file between two revisions (`revs`, from the Commits view — `git.diff`), and, at the file
 * itself, «Blame» — who last changed each line, in a column on the editor's left (the module draws it from the page's
 * words, ./commitParts.tsx); over a line, its commit's card; a click shows the commit (`onShowCommit`). The blame is asked
 * again when the file is shown, saved or HEAD moves; edits in between are carried over by the module. «History of these
 * lines» asks the Commits view for the commits that changed the lines the selection covers (`onShowBlock`). Neither for
 * a secret, nor without a companion that lists the methods.
 *
 * Editing beside an older version: where the right side of a diff is the file on disk — HEAD, a point of the history or
 * a revision against «now» — it is edited and saved exactly as the file alone. Between the file and such a diff of it
 * the editor keeps its text (the left side alone is replaced), and the autosave goes on: no edit is read again from the
 * disk, or dropped. Two old versions, and a secret or a file of a read-only project, are never edited.
 *
 * A long action of git (D77, ./gitActivity.ts): what waits to be saved is written before one that rewrites files, the
 * file takes no edit while one runs, and once it ends the file is read again — the disk's text taken when nothing was
 * unsaved, the conflict's choices when something was; a file the branch does not have is closed and said («not on this
 * branch»), or, with an unsaved edit, stays open with the question (save it as a new file, or discard it and close).
 */
import { byLine, whoOf } from './commitParts';
import { gapBetween, junctionBetween, junctionLine, newerOf, previousOf, sideTitle } from './comparePrevious';
import { errorLine } from './errors';
import { placeOf } from './ProjectTree';
import { SymbolPicker } from './SymbolPicker';
import { TEXT, formatSize, formatTime, gapLine, printable } from './text';
import { textNow, useEditorFrame } from './useEditorFrame';
import { useEditorNavigation } from './useEditorNavigation';
import { ChangeNav, NEXT_CHANGE, PREVIOUS_CHANGE, changeStep } from '../editor/ChangeNav';
import { EditorPath } from '../editor/EditorPath';
import { EditorStatus } from '../editor/EditorStatus';
import { EditorStrip } from '../editor/EditorStrip';
import { IndentIndicator } from '../editor/IndentIndicator';
import { utf16Column } from '../editor/status';
import { runStripCommand, viewChoice } from '../editor/strip';
import { EDITOR_TEXT } from '../editor/text';
import { useEditorCompletion } from '../editor/useEditorCompletion';
import { useEditorIndent } from '../editor/useEditorIndent';
import { go, routeHash } from '../route';
import { hintOf, useOffer } from '../shell/sectionKeys';
import { labelOf, languageOfFile } from '@src/compare/languages';
import { DEFAULT_PROFILE, DEFAULT_PROFILE_NAME, chooseForProject, nameOf } from '@src/editorSettings/profiles';
import { decidingFiles } from '@src/editorSettings/project';
import { createAutosave } from '@src/projects/autosave';
import { backendCompletions, offersCompletions } from '@src/projects/completions';
import { toLineHunks } from '@src/projects/hunks';
import { backendSymbols, offersSymbols } from '@src/projects/symbols';
import { CompanionError, isCompanionError } from '@src/projects/types';
import { createUnsavedEdits, unsavedKey } from '@src/projects/unsaved';
import { VIEWER_PAGE } from '@src/shared/pages';
import { isMac, sameChord } from '@src/shared/viewerProtocol';
import { Button } from '@workspace/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { GitCommitVerticalIcon, HistoryIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FileFormat } from '../editor/status';
import type { SectionKeys } from '../shell/sectionKeys';
import type { EditorView, Workspace } from './useWorkspace';
import type { BlamePayload } from '@extension/review-wasm';
import type { Clipboard } from '@src/compare/clipboard';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { ProjectEditorSettings, ProjectFiles, ProjectSettings } from '@src/editorSettings/project';
import type { Autosave, SaveState } from '@src/projects/autosave';
import type { NavigationSourceFactory } from '@src/projects/navigation';
import type { ProjectSaverFactory } from '@src/projects/projectSaver';
import type { FilePoint, FileText, GitBlame, HistoryGap, Hunk, RenameJunction } from '@src/projects/types';
import type { UnsavedEdit, UnsavedEdits } from '@src/projects/unsaved';
import type { FrameKeys, KeyChord } from '@src/shared/keys';
import type { ReactElement } from 'react';

const SAVE_KEY: KeyChord = { key: 's', mod: true, shift: false };

type Content =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'card'; text: string }
  | { kind: 'file'; readOnly: string | null; runsCode: boolean }
  /**
   * `edits`: the right side is the open file, as in `file` — null when it is not (two old versions, a deleted file).
   * `previous`: what the bar says of a point compared with the previous one.
   */
  | {
      kind: 'diff';
      title: string;
      edits: { readOnly: string | null; runsCode: boolean } | null;
      previous?: PreviousNotes;
    }
  | { kind: 'compare' };

/**
 * What the bar says over a point compared with the previous one: both texts the same, rows without a text passed over
 * between the two, the newest stretch the companion did not watch between them, the newest rename the page made
 * between them (where the feed goes on across renames).
 */
interface PreviousNotes {
  same: boolean;
  skipped: number;
  gap: HistoryGap | null;
  renamed: RenameJunction | null;
}

/** The open file itself is in the editor (alone, or the right side of a diff): why it is read only, what marks it. */
const editsOf = (content: Content): { readOnly: string | null; runsCode: boolean } | null =>
  content.kind === 'file' ? content : content.kind === 'diff' ? content.edits : null;

/** The views whose text — the right side's, in a diff — is the file on disk. */
const showsWorkingFile = (view: EditorView): boolean =>
  view.kind === 'file' || view.kind === 'diff' || view.kind === 'point' || (view.kind === 'revs' && view.to === 'now');

/** The open file as the editor holds it: kept there while only the way it is shown changes. */
interface Held {
  path: string;
  /** What the text came from: another one is read anew. */
  backend: Workspace['backend'];
  project: string;
  readOnly: string | null;
  runsCode: boolean;
  /** What the left side holds; null: not a version the page put there. */
  left: string | null;
}

/** The left side of a diff with the working file, and what the companion says of its right side. */
interface Beside {
  title: string;
  oldText: string;
  newText: string;
  exists: boolean;
  hunks: readonly Hunk[];
}

export interface EditorPaneProps {
  workspace: Workspace;
  frameKeys?: FrameKeys;
  /** The user's shortcuts as the section gets them; absent: no keys. */
  keys?: SectionKeys;
  autosaveDelayMs?: number;
  /** Asks for the open file's history (the panel holding it opens); without it the editor offers none. */
  onShowHistory?: () => void;
  /** The editor's settings (D39); absent: the editor keeps its own defaults and there is no indicator. */
  editorSettings?: EditorSettingsBehaviors;
  /** How the open file is saved (seam `SideSaver`, the composition root's `projectSaver`). */
  fileSaver: ProjectSaverFactory;
  /** Where an edit goes that could not be written before the file is left; absent: kept by the part itself. */
  unsaved?: UnsavedEdits;
  /** The editor strip's clipboard (seam `Clipboard`); absent: no strip. */
  clipboard?: Clipboard;
  /** Makes the source behind «Code navigation» (seam `NavigationSource`, D64); absent: the default factory. */
  navigation?: NavigationSourceFactory;
  /** A commit chosen in the blame's column (D71): the Commits view shows it; without it, the column is not offered. */
  onShowCommit?: (sha: string) => void;
  /** «History of these lines» (D71): the commits that changed a block of the open file; absent, not offered. */
  onShowBlock?: (block: { path: string; start: number; end: number; text?: string }) => void;
}

/** A blame in the module's terms: the page's words for each commit, how old each is among them, the lines. */
export const blamePayload = (blame: GitBlame, text: string): BlamePayload => {
  const times = blame.commits.map(c => c.timeMs);
  const newest = Math.max(...times);
  const oldest = Math.min(...times);
  return {
    text,
    commits: blame.commits.map(c => ({
      id: c.sha,
      label: byLine(c),
      tip: [printable(c.summary), `${whoOf(c)} · ${formatTime(c.timeMs)}`, `${c.short} · ${TEXT.log.blameClick}`].join(
        '\n',
      ),
      age: newest === oldest ? 0 : (newest - c.timeMs) / (newest - oldest),
    })),
    lines: blame.lines,
  };
};

const saveText = (state: SaveState): string => {
  switch (state.kind) {
    case 'saved':
      return TEXT.savedState;
    case 'pending':
      return TEXT.pendingState;
    case 'saving':
      return TEXT.savingState;
    case 'conflict':
      return TEXT.conflictState;
    case 'offline':
      return TEXT.offlineState;
    case 'interrupted':
      return TEXT.interruptedState;
    case 'refused':
      // Why — a sentence — goes under the bar (`kit-projects-refused`): the bar keeps the short state.
      return TEXT.refusedShort;
  }
};

const languageOf = (path: string): string => languageOfFile(path.slice(path.lastIndexOf('/') + 1)) ?? 'text';

/**
 * What a comparison with the previous one shows, as a key: both points with their times, the rows passed over and the
 * stretch said between them — a new «Compare with previous» over a feed read again shows what changed in it.
 */
const previousKey = (view: Extract<EditorView, { kind: 'previous' }>): string => {
  const right = view.points[view.at]!;
  const before = previousOf(view.points, view.at);
  if (before.kind === 'none') return `previous:${right.point}@${right.timeMs}`;
  const left = view.points[before.index]!;
  const gap = gapBetween(view.gaps, left.timeMs, right.timeMs);
  return `previous:${right.point}@${right.timeMs}:${left.point}@${left.timeMs}:${before.skipped}:${gap ? `${gap.from}-${gap.to}` : ''}`;
};

const viewKey = (view: EditorView): string =>
  view.kind === 'point'
    ? `point:${view.point}`
    : view.kind === 'points'
      ? `points:${view.a.point}:${view.b.point}`
      : view.kind === 'previous'
        ? previousKey(view)
        : view.kind === 'revs'
          ? `revs:${view.from ?? ''}:${view.to}:${view.oldPath ?? ''}:${view.mergeBase ? 'base' : ''}`
          : view.kind;

export const EditorPane = ({
  workspace,
  frameKeys,
  keys,
  autosaveDelayMs,
  onShowHistory,
  editorSettings,
  fileSaver,
  unsaved: givenUnsaved,
  clipboard,
  navigation: navigationFactory,
  onShowCommit,
  onShowBlock,
}: EditorPaneProps): ReactElement => {
  const { backend, project, path, view, reveal, changed, generation } = workspace;
  // A file's address: the project's (its own records are by it), with the folder when it has several (project-parts).
  const addressOf = workspace.placeOf;
  // The editor's profile is chosen for the project, not the folder (D39; project-parts §3.2).
  const profileProject = workspace.entity.id;
  const [content, setContent] = useState<Content>({ kind: 'none' });
  const [saveState, setSaveState] = useState<SaveState>({ kind: 'saved' });
  const [note, setNote] = useState<string | null>(null);
  // The open file's line ends and encoding on disk, as the companion read them (the status bar says them).
  const [format, setFormat] = useState<FileFormat | null>(null);
  const [ownUnsaved] = useState(() => createUnsavedEdits());
  const unsavedEdits = givenUnsaved ?? ownUnsaved;
  const [gone, setGone] = useState<string | null>(null);
  const autosave = useRef<Autosave | null>(null);
  // The unsaved edit of a file that is not there (`gone`, below): nothing writes it until the person says so.
  const goneEdit = useRef<Omit<UnsavedEdit, 'text'> | null>(null);
  const contentRef = useRef(content);
  contentRef.current = content;
  // The open file in the editor (alone, or a diff's right side): null while the editor holds something else.
  const held = useRef<Held | null>(null);
  // Where the autosave takes the text it writes: the editor, or — the file left — the text read as it was left.
  const source = useRef<{ text: string | null }>({ text: null });
  // The editor's text as of its latest edit: what leaving writes once the editor's page is gone and cannot be asked.
  const latest = useRef<string | null>(null);
  const gonePage = useRef(false);
  const displayPath = useRef(project.displayPath);
  displayPath.current = project.displayPath;
  // The file the autosave (or `goneEdit`) is of.
  const leftPath = useRef<string | null>(null);
  // The last leave of a file (its edit being written): what is opened next waits for it.
  const leaving = useRef<Promise<void>>(Promise.resolve());
  const pendingReveal = useRef(reveal);
  const loading = useRef(false);
  /**
   * The diff being opened starts at its first change once the editor has shown it, nothing else revealed: the caret at
   * the start of the first hunk's line (`line`, 0-based, from the companion's hunks; null: not known, nothing moves).
   */
  const firstChange = useRef<{ line: number | null } | null>(null);
  const session = useRef('');
  // A long action of git running (D77): the file takes no edit meanwhile.
  const activity = workspace.activity;
  const busy = activity.running !== null;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const frameKeysRef = useRef(frameKeys);
  frameKeysRef.current = frameKeys;

  const handedUp = useMemo(() => [SAVE_KEY, ...(frameKeys?.keys ?? [])], [frameKeys?.keys]);
  // ⌘S and the strip's Save: one action.
  const saveNow = useCallback(() => void autosave.current?.flush('explicit'), []);
  const readRef = useRef<((side: 'old' | 'new') => Promise<string>) | null>(null);
  const editor = useEditorFrame(handedUp, {
    onKey: chord => {
      if (sameChord(chord, SAVE_KEY)) saveNow();
      else frameKeysRef.current?.run(chord);
    },
    onShown: shown => {
      const current = autosave.current;
      if (shown.cause !== 'edit' || !current || !editsOf(contentRef.current)) return;
      current.edited();
      readRef.current?.('new').then(
        text => {
          if (autosave.current === current) latest.current = text;
        },
        () => undefined,
      );
    },
    onError: message => workspace.setError(message),
    onCompletion: message => completionAsk.current(message),
    onDeclaration: request => declare.current(request),
    onBlameCommit: sha => showCommitRef.current?.(sha),
  });
  const showCommitRef = useRef(onShowCommit);
  showCommitRef.current = onShowCommit;
  // Blame (D71): on for the open file until another opens; asked again on each `blameTick` (shown, saved, HEAD moved).
  const [blameOn, setBlameOn] = useState(false);
  const [blameTick, setBlameTick] = useState(0);
  const [blameNote, setBlameNote] = useState<string | null>(null);
  const { request, post, read, peek } = editor;
  readRef.current = read;
  const caretRef = useRef(editor.caret);
  caretRef.current = editor.caret;
  // Where the caret stood in the open file when it is left — another file, another project, the tab hidden or gone —
  // kept with the project's recent files (seam `ProjectMemory`): the 0-based line and the UTF-16 column, never text.
  const noteCaretRef = useRef(workspace.noteCaret);
  noteCaretRef.current = workspace.noteCaret;
  const shownFile = useRef<string | undefined>(undefined);
  const noteLeft = useCallback((target: string | undefined): void => {
    const note = noteCaretRef.current;
    const caret = caretRef.current?.new;
    if (!note || !target || !caret || !editsOf(contentRef.current) || caret.cursors !== 1) return;
    const line = Math.max(0, caret.line - 1);
    const text = editor.peek('new');
    const lineText = text === null ? null : (text.split('\n', line + 1)[line] ?? '');
    const column =
      lineText === null
        ? Math.max(0, caret.column - 1)
        : utf16Column(lineText, caret.column, indentRef.current.effective.new.values.indentSize);
    note(target, line, column);
    // `editor.peek` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    shownFile.current = path;
    return () => noteLeft(path);
  }, [path, noteLeft]);
  useEffect(() => {
    const hidden = (): void => {
      if (document.visibilityState === 'hidden') noteLeft(shownFile.current);
    };
    const gone = (): void => noteLeft(shownFile.current);
    window.addEventListener('pagehide', gone);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', gone);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [noteLeft]);
  const indent = useEditorIndent(editorSettings, post, 'text', profileProject);
  // Completion (D66): level 1, and level 2 — the project's names and paths — at its files where the companion lists the
  // methods (a later welcome may: followed through the capabilities on each render).
  const offersCompletion = offersCompletions(backend.capabilities().methods);
  const completions = useMemo(
    () => (offersCompletion ? backendCompletions(backend) : undefined),
    [backend, offersCompletion],
  );
  const frameRef = editor.frame;
  const onCompletionAnswer = useCallback(
    (ms: number) => {
      // For the e2e (D61): how many answers, and how long the companion's latest took.
      const el = frameRef.current;
      if (!el) return;
      el.dataset.completionAnswers = String(Number(el.dataset.completionAnswers ?? 0) + 1);
      el.dataset.completionMs = String(Math.round(ms));
    },
    [frameRef],
  );
  const completion = useEditorCompletion(editorSettings, post, {
    project: project.id,
    path,
    ...(completions && { completions }),
    onAnswer: onCompletionAnswer,
  });
  const completionAsk = useRef(completion.ask);
  completionAsk.current = completion.ask;
  // Navigation by name (D64): with the companion's symbol methods, where it lists them (followed like completion's).
  const offersNavigation = offersSymbols(backend.capabilities().methods);
  const symbols = useMemo(() => (offersNavigation ? backendSymbols(backend) : undefined), [backend, offersNavigation]);
  const navigation = useEditorNavigation(editorSettings, navigationFactory, post, keys, {
    backend,
    project: project.id,
    path,
    showing: content.kind === 'file',
    symbols,
    open: (target, at) => workspace.open(target, { kind: 'file' }, at),
    say: setNote,
    ...(workspace.memory && { keep: workspace.memory }),
    onJump: place => {
      // For the e2e: where the latest jump sent the caret.
      const el = frameRef.current;
      if (el) el.dataset.navigated = `${place.path}:${place.line}:${place.column}`;
    },
  });
  const declare = useRef(navigation.declare);
  declare.current = navigation.declare;
  const indentRef = useRef(indent);
  indentRef.current = indent;
  const { profiles } = indent;

  // The project's own settings (seam ProjectEditorSettings, the edition's): one for the open project, made in an effect
  // (and let go in its cleanup), read through the backend's `file.read` and told of `files.changed` — and of a
  // connection that came back (below), as an older companion's `server.restarted` told it.
  const settingsChanged = useRef<Parameters<ProjectFiles['onChanged']>[0] | null>(null);
  const projectFiles = useMemo<ProjectFiles>(
    () => ({
      read: settingsPath =>
        backend.call('file.read', { project: project.id, path: settingsPath }).then(
          file => ({ text: file.text, size: file.size }),
          (error: unknown) => {
            if (isCompanionError(error, 'not-found')) return null;
            // Larger than the API reads at all: over every limit of ours too.
            if (isCompanionError(error, 'too-large')) return { text: '', size: Number.MAX_SAFE_INTEGER };
            throw error;
          },
        ),
      onChanged: listener => {
        settingsChanged.current = listener;
        const undo = backend.subscribe(project.id, event => {
          if (event.name === 'files.changed') listener(event.data.more ? 'all' : event.data.paths);
          else if (event.name === 'server.restarted') listener('all');
        });
        return () => {
          undo();
          if (settingsChanged.current === listener) settingsChanged.current = null;
        };
      },
    }),
    [backend, project.id],
  );
  const projectFactory = editorSettings?.projectSettings;
  const projectSettings = useRef<ProjectEditorSettings | null>(null);
  const [projectGeneration, setProjectGeneration] = useState(0);
  useEffect(() => {
    const made = projectFactory?.(projectFiles) ?? null;
    projectSettings.current = made;
    setProjectGeneration(g => g + 1);
    const undo = made?.onChange(() => setProjectGeneration(g => g + 1));
    return () => {
      undo?.();
      made?.dispose();
      if (projectSettings.current === made) projectSettings.current = null;
    };
  }, [projectFactory, projectFiles]);
  /** What the project says about a file; null without project settings. Never rejects. */
  const projectFor = useCallback(
    (target: string): Promise<ProjectSettings | null> =>
      projectSettings.current ? projectSettings.current.forFile(target) : Promise.resolve(null),
    [],
  );

  // The path the indentation was last opened for: the same file in another view keeps the person's choice.
  const indentPath = useRef<string | null>(null);
  /**
   * What a text opened for `target` carries: detected, resolved; the choice kept for the same path. `settings`: what the
   * project says about it (absent: the same file again, what it said before).
   */
  const openIndent = useCallback(
    (texts: { old?: string; new: string }, target: string, settings?: ProjectSettings | null) => {
      const keep = indentPath.current === target;
      indentPath.current = target;
      const project = settings === undefined ? (keep ? indentRef.current.project : null) : settings;
      return indentRef.current.open(texts, languageOf(target), keep, project);
    },
    [],
  );
  // The project's settings changed, or its source did (another edition): the open file is resolved again.
  useEffect(() => {
    if (!projectGeneration || !path) return;
    let live = true;
    void projectFor(path).then(settings => {
      if (live && indentPath.current === path) indentRef.current.setProject(settings);
    });
    return () => {
      live = false;
    };
    // `path` is followed through the opening itself; this answers the project's changes only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectGeneration, projectFor]);
  const [indentOpen, setIndentOpen] = useState(false);

  const postReveal = useCallback(() => {
    const wanted = pendingReveal.current;
    pendingReveal.current = null;
    if (wanted) firstChange.current = null;
    if (wanted?.hunk !== undefined) post({ type: 'viewer/reveal-hunk', index: wanted.hunk });
    else if (wanted?.line !== undefined)
      post({
        type: 'viewer/reveal-line',
        line: wanted.line,
        ...(wanted.column !== undefined && { column: wanted.column }),
      });
  }, [post]);

  useEffect(() => {
    pendingReveal.current = reveal;
    if (!loading.current) postReveal();
  }, [reveal, postReveal]);

  /** Tells the autosave of an edit the editor has not reported yet, if its text is not what the disk holds. */
  const hear = useCallback(async () => {
    const current = autosave.current;
    if (!current) return;
    const mine = await textNow(read);
    if (autosave.current === current && mine !== null && mine !== current.savedText) current.edited();
  }, [read]);

  /** Leaves the file: what waits is written now. */
  const leave = useCallback((): Promise<void> => {
    const current = autosave.current;
    const gone = goneEdit.current;
    const target = leftPath.current;
    held.current = null;
    if ((!current && !gone) || target === null) return leaving.current;
    autosave.current = null;
    goneEdit.current = null;
    const from = source.current;
    const known = latest.current;
    leaving.current = (async () => {
      let mine: string | null = null;
      if (!gonePage.current) {
        // No edit after this one: it would have nowhere to go.
        post({ type: 'viewer/set-editable', side: 'new', editable: false, focus: false });
        mine = await textNow(read);
      } else mine = peek('new');
      // Written from here on is this text, whatever the editor shows next.
      from.text = mine ?? known;
      if (current) {
        if (mine !== null && mine !== current.savedText) current.edited();
        if (from.text !== null) await current.flush('auto').catch(() => undefined);
        current.dispose();
      }
      const edit = current ?? gone!;
      // Not written: kept for when the file is opened again, with the version it started from.
      if (from.text !== null && from.text !== edit.savedText)
        unsavedEdits.keep(
          {
            key: unsavedKey.project(project.id, target),
            label: placeOf(displayPath.current, target),
            name: target.slice(target.lastIndexOf('/') + 1),
            hash: addressOf(target),
            project: project.id,
          },
          {
            text: from.text,
            baseHash: edit.baseHash,
            savedText: edit.savedText,
            state: edit.state,
            cutText: edit.cutText,
          },
        );
    })();
    unsavedEdits.leaving(unsavedKey.project(project.id, target), leaving.current);
    return leaving.current;
  }, [post, read, peek, project.id, unsavedEdits, addressOf]);

  /** Why the open file is read only here; null: it is edited. */
  const readOnlyOf = (file: FileText): string | null =>
    project.class !== 'mine'
      ? TEXT.readOnlyView
      : file.secret
        ? TEXT.readOnlySecret
        : !workspace.can('file.save')
          ? TEXT.notOffered
          : null;

  /** The open file saves itself from now on, from the version read. */
  const startSaving = (
    target: string,
    file: Pick<FileText, 'hash' | 'text'>,
    kept: UnsavedEdit | null = null,
  ): void => {
    leftPath.current = target;
    goneEdit.current = null;
    session.current = `${target}:${Date.now().toString(36)}`;
    const saver = fileSaver(backend, project.id, target, file.hash, { session: session.current });
    const from = { text: null as string | null };
    source.current = from;
    latest.current = kept?.text ?? null;
    autosave.current = createAutosave({
      delayMs: autosaveDelayMs,
      baseHash: file.hash,
      savedText: file.text,
      ...(kept && { resume: kept }),
      read: () => (from.text !== null ? Promise.resolve(from.text) : read('new')),
      save: (text, baseHash, reason) => saver.write(text, baseHash, reason),
      onSaved: (text, _hash, marked) => {
        // The file was left meanwhile: the editor holds another.
        if (from.text === null) {
          request(id => ({ type: 'viewer/mark-saved', id, side: 'new', text }));
          setBlameTick(t => t + 1);
          // The companion names what marks a file as running code on each write (a hooks folder too, which a read
          // does not): the mark stays once it was given.
          if (marked) {
            if (held.current) held.current.runsCode = true;
            setContent(c =>
              c.kind === 'file'
                ? { ...c, runsCode: true }
                : c.kind === 'diff' && c.edits
                  ? { ...c, edits: { ...c.edits, runsCode: true } }
                  : c,
            );
          }
        }
        workspace.refresh();
      },
      onState: state => {
        if (from.text === null) setSaveState(state);
      },
    });
    setSaveState(autosave.current.state);
  };

  /** An edit kept as its file was left, its file not readable now: in the editor again, for what the page can do. */
  const showKept = (target: string, kept: UnsavedEdit, error: unknown): void => {
    const editorSettings = openIndent({ new: kept.text }, target, null)?.new;
    request(id => ({
      type: 'viewer/show-file',
      id,
      request: {
        path: target,
        language: languageOf(target),
        text: kept.text,
        readOnly: busyRef.current,
        ...(editorSettings && { editor: editorSettings }),
      },
    }));
    setContent({ kind: 'file', readOnly: null, runsCode: false });
    setFormat(null);
    if (view.kind !== 'file') workspace.setView({ kind: 'file' });
    held.current = { path: target, backend, project: project.id, readOnly: null, runsCode: false, left: null };
    if (isCompanionError(error, 'not-found')) {
      // Not there any more: nothing is written to its path until the person says so.
      leftPath.current = target;
      source.current = { text: null };
      latest.current = kept.text;
      goneEdit.current = kept;
      setSaveState(kept.state);
      setGone(target);
      return;
    }
    startSaving(target, { hash: kept.baseHash, text: kept.savedText }, kept);
    // From the version it started from: a file that moved on meanwhile refuses it as a conflict.
    void autosave.current?.flush('auto');
    setNote(errorLine(error, 'read'));
  };

  /** What stands on the left of a diff with the working file (`diff`, `point`, `revs` to now); a string: a card instead. */
  const readBeside = async (target: string, wanted: EditorView): Promise<Beside | string | null> => {
    if (wanted.kind === 'file' || wanted.kind === 'points' || wanted.kind === 'previous') return null;
    const sides =
      wanted.kind === 'revs'
        ? await backend.call('git.diff', {
            project: project.id,
            path: target,
            to: wanted.to,
            ...(wanted.from !== undefined && { from: wanted.from }),
            ...(wanted.oldPath !== undefined && { oldPath: wanted.oldPath }),
            ...(wanted.mergeBase && { mergeBase: true }),
          })
        : await backend.call('diff.sides', {
            project: project.id,
            path: target,
            base: wanted.kind === 'diff' ? ('HEAD' as const) : { point: wanted.point },
          });
    if (firstChange.current) firstChange.current.line = sides.hunks[0]?.start ?? null;
    if ('secret' in sides && sides.secret) return TEXT.log.secretShown(printable(target));
    if (sides.flags.binary) return TEXT.binary('');
    return {
      title:
        wanted.kind === 'revs'
          ? wanted.title
          : wanted.kind === 'diff'
            ? TEXT.comparing(TEXT.lastCommit, TEXT.now)
            : TEXT.comparing(wanted.label, TEXT.current),
      oldText: sides.old.text ?? '',
      newText: sides.new.text ?? '',
      exists: sides.new.exists,
      hunks: sides.hunks,
    };
  };

  /**
   * The file the editor already holds, shown another way (alone, or beside an older version): its text stays — with
   * what is not saved, the caret, the undo — and only the left side is replaced. The disk's text is taken when it
   * moved on and nothing was unsaved, as anywhere.
   */
  const reshow = async (
    kept: Held,
    beside: Beside | null,
    file: FileText,
    settings: ProjectSettings | null,
    baseHash: string | null,
    ticket: () => boolean,
  ): Promise<void> => {
    const mine = await textNow(read);
    if (!ticket() || held.current !== kept) return;
    const current = autosave.current;
    let disk = false;
    let moved = false;
    const caret = caretRef.current?.new;
    // The caret the person put somewhere stays there: the diff does not move to its first change.
    if (caret && (caret.line > 1 || caret.column > 1 || caret.selectedChars > 0 || caret.cursors > 1))
      firstChange.current = null;
    if (mine !== null) {
      // A write that went through since the file was read makes what was read old: it says nothing of the disk now.
      if (current && current.baseHash === baseHash) {
        const outcome = current.reconcile({ text: file.text, hash: file.hash }, mine);
        disk = outcome === 'disk';
        if (outcome === 'saved') request(id => ({ type: 'viewer/mark-saved', id, side: 'new', text: file.text }));
      } else if (!current) disk = mine !== file.text;
    }
    if (disk) request(id => ({ type: 'viewer/set-side', id, request: { side: 'new', text: file.text } }));
    if (beside && kept.left !== beside.oldText) {
      request(id => ({ type: 'viewer/set-side', id, request: { side: 'old', text: beside.oldText } }));
      kept.left = beside.oldText;
      moved = true;
    }
    request(id => ({ type: 'viewer/set-mode', id, mode: beside ? 'diff' : 'file' }));
    // A new left side puts both at their tops: the caret, where it was, is brought into view again — but where a line or
    // a hunk is wanted, and never at the cost of a selection.
    if (moved && !disk && mine !== null && caret && caret.cursors === 1 && caret.selectedChars === 0 && caret.line > 1)
      pendingReveal.current ??= {
        line: caret.line - 1,
        column: utf16Column(
          mine.split('\n')[caret.line - 1] ?? '',
          caret.column,
          indentRef.current.effective.new.values.indentSize,
        ),
        n: 0,
      };
    post({ type: 'viewer/set-editable', side: 'old', editable: false, focus: false });
    post({
      type: 'viewer/set-editable',
      side: 'new',
      editable: kept.readOnly === null && !busyRef.current,
      focus: false,
    });
    indentRef.current.setProject(settings);
    kept.runsCode ||= !!file.protected;
    const edits = { readOnly: kept.readOnly, runsCode: kept.runsCode };
    setContent(beside ? { kind: 'diff', title: beside.title, edits } : { kind: 'file', ...edits });
    setFormat({ lineEnding: file.lineEnding, encoding: file.encoding, bom: file.bom });
    setBlameTick(t => t + 1);
    // A new left side drops a comparison of the typing that waited, and with it the report of that edit.
    await hear();
  };

  /** The working file, alone or beside an older version, read and shown. */
  const showWorking = async (
    target: string,
    wanted: EditorView,
    kept: Held | null,
    ticket: () => boolean,
  ): Promise<void> => {
    const baseHash = autosave.current?.baseHash ?? null;
    const unsaved = (): boolean =>
      kept !== null && autosave.current !== null && autosave.current.state.kind !== 'saved';
    /** An unsaved edit that cannot be shown this way stays where it is, and the page says why. */
    const stay = (why: string): void => {
      workspace.setError(why);
      if (wanted.kind !== 'file' && contentRef.current.kind === 'file') workspace.setView({ kind: 'file' });
    };
    let file: FileText | null = null;
    let unread: unknown;
    let beside: Beside | string | null;
    let settings: ProjectSettings | null;
    try {
      [beside, settings] = await Promise.all([
        readBeside(target, wanted),
        projectFor(target),
        backend.call('file.read', { project: project.id, path: target }).then(
          read => {
            file = read;
          },
          (error: unknown) => {
            unread = error;
          },
        ),
      ]);
      // Alone there is nothing else to show; beside an older version, the diff stands without the file (a deleted one).
      if (!file && wanted.kind === 'file') throw unread;
    } catch (error) {
      if (!ticket()) return;
      if (!kept || (isCompanionError(error, 'not-found') && !unsaved())) {
        await leave();
        if (!ticket()) return;
        const edit = unsavedEdits.take(unsavedKey.project(project.id, target));
        if (edit) return showKept(target, edit, error);
        throw error;
      }
      if (wanted.kind === 'file') {
        // Nothing to read is needed to show the file the editor holds.
        request(id => ({ type: 'viewer/set-mode', id, mode: 'file' }));
        setContent({ kind: 'file', readOnly: kept.readOnly, runsCode: kept.runsCode });
      }
      return stay(errorLine(error, 'read'));
    }
    if (!ticket()) return;
    const disk = file as FileText | null;
    const works = disk !== null && (beside === null || (typeof beside !== 'string' && beside.exists));
    const readOnly = disk ? readOnlyOf(disk) : null;
    if (kept && held.current === kept) {
      if (works && kept.readOnly === readOnly)
        return reshow(kept, beside as Beside | null, disk, settings, baseHash, ticket);
      // Not what the editor holds any more: shown anew, unless that would drop an edit.
      if (unsaved()) return stay(unread !== undefined ? errorLine(unread, 'read') : saveText(autosave.current!.state));
      await leave();
      if (!ticket()) return;
    }
    held.current = null;
    if (typeof beside === 'string') return setContent({ kind: 'card', text: beside });
    const language = languageOf(target);
    // An edit of it that could not be written when it was left: its text instead of the disk's.
    const back = works ? unsavedEdits.take(unsavedKey.project(project.id, target)) : null;
    if (beside === null) {
      const text = back?.text ?? disk!.text;
      const editorSettings = openIndent({ new: text }, target, settings)?.new;
      request(id => ({
        type: 'viewer/show-file',
        id,
        request: {
          path: target,
          language,
          text,
          // While an action of git runs (D77) the file takes no edit; it does once the action ends.
          readOnly: readOnly !== null || busyRef.current,
          ...(editorSettings && { editor: editorSettings }),
        },
      }));
    } else {
      const { oldText } = beside;
      // The right side is what the file's hash names — the text a save starts from. Where the disk moved on between
      // the two reads, the companion's hunks are another text's: the editor compares by itself.
      const newText = back?.text ?? (works ? disk.text : beside.newText);
      const editorSettings = openIndent({ old: oldText, new: newText }, target, settings);
      const texts = { path: target, language, oldText, newText, ...(editorSettings && { editor: editorSettings }) };
      const hunks = newText === beside.newText ? toLineHunks(oldText, beside.hunks) : null;
      request(id =>
        hunks
          ? { type: 'viewer/show-diff', id, payload: { ...texts, hunks } }
          : { type: 'viewer/compare', id, request: texts },
      );
      // The editor keeps each side's permission through a diff: both are said.
      post({ type: 'viewer/set-editable', side: 'old', editable: false, focus: false });
      post({
        type: 'viewer/set-editable',
        side: 'new',
        editable: works && readOnly === null && !busyRef.current,
        focus: false,
      });
    }
    const edits = works ? { readOnly, runsCode: !!disk.protected } : null;
    setContent(beside ? { kind: 'diff', title: beside.title, edits } : { kind: 'file', ...edits! });
    setFormat(disk && { lineEnding: disk.lineEnding, encoding: disk.encoding, bom: disk.bom });
    setSaveState({ kind: 'saved' });
    if (unread !== undefined && beside?.exists) setNote(errorLine(unread, 'read'));
    setBlameTick(t => t + 1);
    if (!edits || !works) return;
    held.current = { path: target, backend, project: project.id, ...edits, left: beside?.oldText ?? null };
    if (!back) {
      if (readOnly === null) startSaving(target, disk);
      return;
    }
    // What stands unsaved is told from the disk's text, not from the edit itself.
    request(id => ({ type: 'viewer/mark-saved', id, side: 'new', text: disk.text }));
    if (readOnly !== null) {
      // It cannot be written here now: shown, said, and the person's to drop.
      const refused: SaveState =
        back.state.kind === 'refused'
          ? back.state
          : { kind: 'refused', error: new CompanionError(disk.secret ? 'secret-file' : 'not-mine', readOnly) };
      startSaving(target, { hash: back.baseHash, text: back.savedText }, { ...back, state: refused });
      return;
    }
    // Writable now, a refusal of before is tried again; a disk that moved on is a conflict.
    const state: SaveState = back.state.kind === 'refused' ? { kind: 'pending' } : back.state;
    startSaving(target, { hash: back.baseHash, text: back.savedText }, { ...back, state });
    autosave.current?.reconcile({ text: disk.text, hash: disk.hash }, back.text);
  };

  /** Two versions of the past: neither side is the file, and neither is edited. */
  const showPast = async (
    target: string,
    wanted: Extract<EditorView, { kind: 'points' | 'previous' | 'revs' }>,
    ticket: () => boolean,
  ): Promise<void> => {
    const language = languageOf(target);
    /** Two texts of the past compared by the editor itself. */
    const compare = (oldText: string, newText: string, settings: ProjectSettings | null): void => {
      const editorSettings = openIndent({ old: oldText, new: newText }, target, settings);
      request(id => ({
        type: 'viewer/compare',
        id,
        request: { path: target, language, oldText, newText, ...(editorSettings && { editor: editorSettings }) },
      }));
    };
    const textOf = (point: FilePoint): Promise<string> =>
      backend.call('history.content', { project: project.id, point: point.point }).then(r => r.text);
    if (wanted.kind === 'points') {
      const [[a, b], settings] = await Promise.all([
        Promise.all([textOf(wanted.a), textOf(wanted.b)]),
        projectFor(target),
      ]);
      if (!ticket()) return;
      compare(a!, b!, settings);
      setContent({
        kind: 'diff',
        title: TEXT.comparing(
          TEXT.pointName(wanted.a.label, formatTime(wanted.a.timeMs)),
          TEXT.pointName(wanted.b.label, formatTime(wanted.b.timeMs)),
        ),
        edits: null,
      });
    } else if (wanted.kind === 'previous') {
      // The point on the right, the previous one on the left — or an empty side where the file was not there.
      const right = wanted.points[wanted.at]!;
      const before = previousOf(wanted.points, wanted.at);
      if (before.kind === 'none') return setContent({ kind: 'card', text: TEXT.history.comparePreviousNone });
      const left = wanted.points[before.index]!;
      const empty = before.kind === 'absent';
      const [[oldText, newText], settings] = await Promise.all([
        Promise.all([empty ? '' : textOf(left), textOf(right)]),
        projectFor(target),
      ]);
      if (!ticket()) return;
      compare(oldText!, newText!, settings);
      setContent({
        kind: 'diff',
        title: TEXT.comparing(sideTitle(left, empty), sideTitle(right, false)),
        edits: null,
        previous: {
          same: oldText === newText,
          skipped: before.skipped,
          gap: gapBetween(wanted.gaps, left.timeMs, right.timeMs),
          renamed: junctionBetween(wanted.points, wanted.renames ?? [], target, wanted.at, before.index),
        },
      });
    } else {
      const [beside, settings] = await Promise.all([readBeside(target, wanted), projectFor(target)]);
      if (!ticket()) return;
      if (beside === null || typeof beside === 'string') return setContent({ kind: 'card', text: beside ?? '' });
      const { oldText, newText } = beside;
      const editorSettings = openIndent({ old: oldText, new: newText }, target, settings);
      request(id => ({
        type: 'viewer/show-diff',
        id,
        payload: {
          path: target,
          language,
          oldText,
          newText,
          hunks: toLineHunks(oldText, beside.hunks),
          ...(editorSettings && { editor: editorSettings }),
        },
      }));
      setContent({ kind: 'diff', title: beside.title, edits: null });
    }
    for (const side of ['old', 'new'] as const)
      post({ type: 'viewer/set-editable', side, editable: false, focus: false });
  };

  const load = useCallback(
    async (target: string | undefined, wanted: EditorView, ticket: () => boolean) => {
      // Loading from the first moment, before the file left is written: a line asked for meanwhile (the file the address
      // names just opened from the system) waits to be revealed in the file shown, not before it.
      loading.current = !!target;
      const now = held.current;
      const kept =
        now && now.path === target && now.backend === backend && now.project === project.id && showsWorkingFile(wanted)
          ? now
          : null;
      if (kept) {
        // The file stays in the editor: what is typed is written, and the editing goes on.
        await hear();
        await autosave.current?.flush('auto');
      } else await leave();
      // Left in another editor (another project, another section) a moment ago: its edit is written, or kept, first.
      if (target && !kept) await unsavedEdits.ready(unsavedKey.project(project.id, target));
      if (!ticket()) return;
      setNote(null);
      if (!target) return setContent({ kind: 'none' });
      setContent(c => (c.kind === 'none' || c.kind === 'card' ? { kind: 'loading' } : c));
      try {
        if (wanted.kind === 'points' || wanted.kind === 'previous' || (wanted.kind === 'revs' && wanted.to !== 'now'))
          await showPast(target, wanted, ticket);
        else await showWorking(target, wanted, kept, ticket);
        if (ticket()) postReveal();
      } catch (error) {
        if (!ticket()) return;
        // Gone (deleted, another branch, renamed): it leaves the recent files; the memory's file opens no more.
        if (isCompanionError(error, 'not-found')) workspace.fileGone?.(target);
        const data = isCompanionError(error) ? error.data : undefined;
        const size = typeof data?.size === 'number' ? formatSize(data.size) : '';
        setContent({
          kind: 'card',
          text: isCompanionError(error, 'binary')
            ? TEXT.binary(size)
            : isCompanionError(error, 'too-large')
              ? TEXT.tooLarge(size)
              : isCompanionError(error, 'outside-project')
                ? TEXT.outsideLink
                : errorLine(error, 'read'),
        });
      } finally {
        loading.current = false;
      }
    },
    // `workspace.refresh`, `can` and `setView` change nothing here; the rest is what a file is opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      autosaveDelayMs,
      backend,
      fileSaver,
      hear,
      leave,
      openIndent,
      post,
      postReveal,
      project.class,
      project.id,
      unsavedEdits,
      projectFor,
      read,
      request,
    ],
  );

  const key = viewKey(view);
  useEffect(() => {
    let live = true;
    firstChange.current = !!path && view.kind !== 'file' && reveal === null ? { line: null } : null;
    void load(path, view, () => live);
    return () => {
      live = false;
    };
    // `view` is followed by its key: a new object for the same view does not load again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, path, key]);

  // A commit or its undo — here or in the terminal — moves HEAD: a diff with HEAD is shown again against the new one, so a
  // file just committed does not keep showing the changes that went into the commit.
  const headSha = workspace.status?.headSha ?? null;
  const seenHead = useRef(headSha);
  useEffect(() => {
    if (headSha === seenHead.current) return;
    seenHead.current = headSha;
    if (!path || view.kind !== 'diff' || contentRef.current.kind !== 'diff') return;
    let live = true;
    void load(path, view, () => live);
    return () => {
      live = false;
    };
    // HEAD alone: what the diff is opened with is followed by the opening itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headSha]);

  // ---- blame (D71) --------------------------------------------------------------------------------------------
  const fileShown = content.kind === 'file';
  const secretShown = content.kind === 'file' && content.readOnly === TEXT.readOnlySecret;
  const blameOffered = !!onShowCommit && workspace.can('git.blame') && fileShown && !secretShown && !!path;
  // Another file: its blame is off until asked for.
  useEffect(() => {
    setBlameOn(false);
    setBlameNote(null);
  }, [path]);
  // HEAD moved (a commit, a pull, an undo): the lines may belong to another commit now.
  useEffect(() => {
    if (blameOn) setBlameTick(t => t + 1);
    // HEAD alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headSha]);
  const blameWanted = blameOn && blameOffered;
  const blameSent = useRef(false);
  useEffect(() => {
    if (!blameWanted || !path) {
      if (blameSent.current) post({ type: 'viewer/set-blame', blame: null });
      blameSent.current = false;
      return;
    }
    let live = true;
    void (async () => {
      // The text the editor holds: what is unsaved is asked about as it is (the disk's lines would not stand by it).
      const shownText = await read('new').catch(() => null);
      const saved = autosave.current?.savedText ?? null;
      const unsaved = shownText !== null && saved !== null && shownText !== saved;
      const blame = await backend.call('git.blame', {
        project: project.id,
        path,
        ...(unsaved && { text: shownText }),
      });
      if (!live) return;
      const text = shownText ?? saved ?? '';
      post({ type: 'viewer/set-blame', blame: blamePayload(blame, text) });
      blameSent.current = true;
      setBlameNote(null);
    })().catch((error: unknown) => {
      if (live) setBlameNote(TEXT.log.blameFailed(errorLine(error, 'read', project.id)));
    });
    return () => {
      live = false;
    };
    // `blameTick` says when to ask again; what is asked about is read then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blameWanted, path, blameTick]);
  const showBlock = async (): Promise<void> => {
    if (!path || !onShowBlock) return;
    try {
      const lines = await editor.selection('new');
      const shownText = await read('new').catch(() => null);
      const saved = autosave.current?.savedText ?? null;
      const unsaved = shownText !== null && saved !== null && shownText !== saved;
      onShowBlock({ path, start: lines.start, end: lines.end, ...(unsaved && { text: shownText }) });
    } catch (error) {
      workspace.setError(error instanceof Error ? error.message : String(error));
    }
  };

  /** The disk's text of the open file, shown in its place (nothing was unsaved). */
  const showDisk = useCallback(
    (target: string, text: string) => {
      if (contentRef.current.kind === 'diff') {
        // Beside an older version the right side alone is replaced.
        request(id => ({ type: 'viewer/set-side', id, request: { side: 'new', text } }));
        setNote(TEXT.updatedFromDisk);
        return;
      }
      if (held.current) held.current.left = null;
      const editorSettings = openIndent({ new: text }, target)?.new;
      request(id => ({
        type: 'viewer/show-file',
        id,
        request: {
          path: target,
          language: languageOf(target),
          text,
          readOnly: busyRef.current,
          ...(editorSettings && { editor: editorSettings }),
        },
      }));
      setNote(TEXT.updatedFromDisk);
      setBlameTick(t => t + 1);
    },
    [openIndent, request],
  );

  // The connection came back — a new `hello` answered after the companion stopped (D51), or an older companion's
  // `server.restarted`: the project's settings are resolved again and the open file is read again. Unsaved edits are
  // never replaced by what is read: the autosave's `reconcile` keeps them (written now if they never left the page,
  // still said if a write of them was cut off) and takes the disk's text only when nothing was unsaved.
  const seenGeneration = useRef(generation);
  useEffect(() => {
    if (generation === seenGeneration.current) return;
    seenGeneration.current = generation;
    settingsChanged.current?.('all');
    if (!path) return;
    let live = true;
    const current = autosave.current;
    if (contentRef.current.kind === 'diff' || (contentRef.current.kind === 'file' && !current)) {
      // A diff — both its sides may have moved; an edit in it is kept as below —, or a file shown read only.
      void load(path, view, () => live);
      return () => {
        live = false;
      };
    }
    if (contentRef.current.kind !== 'file' || !current) return;
    backend.call('file.read', { project: project.id, path }).then(
      async file => {
        if (!live || autosave.current !== current) return;
        const mine = await read('new').catch(() => null);
        if (!live || autosave.current !== current) return;
        const outcome = current.reconcile({ text: file.text, hash: file.hash }, mine);
        if (outcome === 'disk') showDisk(path, file.text);
        // The disk holds the editor's text: the editor's baseline moves to it, as after a save.
        if (outcome === 'saved') request(id => ({ type: 'viewer/mark-saved', id, side: 'new', text: file.text }));
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
    // The generation alone: what the file is opened with is followed by the opening itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generation]);

  // ---- a long action of git (D77) ----------------------------------------------------------------------------------
  // What waits to be saved is written before an action that rewrites files (a switch, a pull, discarded changes).
  const { beforeTree } = activity;
  useEffect(() => beforeTree(() => autosave.current?.flush('auto') ?? Promise.resolve()), [beforeTree]);
  // The file takes no edit while an action runs, and takes them again after (never taking the keyboard by itself).
  useEffect(() => {
    const shown = contentRef.current;
    if (editsOf(shown)?.readOnly === null || shown.kind === 'compare')
      post({ type: 'viewer/set-editable', side: 'new', editable: !busy, focus: false });
  }, [busy, post]);
  // A file the action took away: closed and said (`closed`), or — with an unsaved edit — asked about (`gone`).
  const [closed, setClosed] = useState<string | null>(null);
  useEffect(() => {
    if (path) setClosed(null);
    setGone(g => (g === path ? g : null));
  }, [path]);
  /** Closes the open file without writing it: it is not on this branch. */
  const closeGone = useCallback(
    (target: string, said = true) => {
      const current = autosave.current;
      autosave.current = null;
      goneEdit.current = null;
      held.current = null;
      current?.dispose();
      setGone(null);
      if (said) setClosed(target);
      go(addressOf());
    },
    [addressOf],
  );
  // The action ended: the open file is read again — taken from the disk when nothing was unsaved, a conflict when
  // something was (the three choices); a diff is shown again. A file that is not there any more is closed, and one with
  // an unsaved edit stays open with the question, its edit kept.
  const seenSettled = useRef(activity.settled);
  useEffect(() => {
    if (activity.settled === seenSettled.current) return;
    seenSettled.current = activity.settled;
    if (!path || !showsWorkingFile(view)) return;
    let live = true;
    const target = path;
    const current = autosave.current;
    backend.call('file.read', { project: project.id, path: target }).then(
      async file => {
        if (!live) return;
        if (contentRef.current.kind === 'diff' || (contentRef.current.kind === 'file' && !current)) {
          void load(target, view, () => live);
          return;
        }
        if (contentRef.current.kind !== 'file' || !current || autosave.current !== current) return;
        const mine = await read('new').catch(() => null);
        if (!live || autosave.current !== current) return;
        const outcome = current.reconcile({ text: file.text, hash: file.hash }, mine);
        if (outcome === 'disk') showDisk(target, file.text);
        if (outcome === 'saved') request(id => ({ type: 'viewer/mark-saved', id, side: 'new', text: file.text }));
      },
      async (error: unknown) => {
        if (!live || !isCompanionError(error, 'not-found')) return;
        const mine = current ? await read('new').catch(() => null) : null;
        if (!live) return;
        const unsaved =
          current !== null && (current.state.kind !== 'saved' || (mine !== null && mine !== current.savedText));
        if (!unsaved) return closeGone(target);
        // Nothing is written to a path the branch does not have until the person says so.
        autosave.current = null;
        held.current = null;
        goneEdit.current = {
          baseHash: current.baseHash,
          savedText: current.savedText,
          state: current.state,
          cutText: current.cutText,
        };
        current.dispose();
        setGone(target);
      },
    );
    return () => {
      live = false;
    };
    // The settling alone: what the file is opened with is read then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity.settled]);
  /** «Save as New File»: the unsaved text written where the file was, on this branch, and the file opened again. */
  const saveGone = async (): Promise<void> => {
    if (!gone) return;
    const target = gone;
    try {
      const text = await read('new');
      await backend.call('file.create', { project: project.id, path: target, text });
      goneEdit.current = null;
      held.current = null;
      setGone(null);
      workspace.refresh();
      if (view.kind !== 'file') workspace.setView({ kind: 'file' });
      else void load(target, { kind: 'file' }, () => true);
    } catch (error) {
      workspace.setError(errorLine(error, 'save', project.id));
    }
  };

  // The open file changed on disk: ours (the hash we wrote) is nothing; another's is taken by itself when nothing waits
  // to be saved, and meets a conflict otherwise.
  useEffect(() => {
    if (!changed.n || !path || !changed.paths.includes(path) || !editsOf(contentRef.current)) return;
    let live = true;
    backend.call('file.read', { project: project.id, path }).then(
      async file => {
        const current = autosave.current;
        if (!live || !current || file.hash === current.baseHash) return;
        // What the editor holds now, asked of it: a keystroke whose edit has not reached the page yet still counts as
        // an unsaved edit, so it meets the conflict instead of being replaced by the disk's text.
        const mine = await read('new').catch(() => null);
        if (!live || autosave.current !== current) return;
        const unsaved = mine === null ? editor.shown?.sides.new.modified === true : mine !== current.savedText;
        if (current.state.kind === 'saved' && !unsaved) {
          current.takeDisk(file.text, file.hash);
          showDisk(path, file.text);
        } else {
          current.edited();
          void current.flush('auto');
        }
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changed.n]);

  // Leaving the page, hiding the tab or the window losing focus writes at once (§8.6а); so does leaving the section.
  useEffect(() => {
    gonePage.current = false;
    const now = (): void => void autosave.current?.flush('auto');
    const hidden = (): void => {
      if (document.visibilityState === 'hidden') now();
    };
    // A reload or a closed tab would drop what is not written: it asks first, as a scratch's does.
    const ask = (event: BeforeUnloadEvent): void => {
      const current = autosave.current;
      const text = peek('new');
      const waits = current && (text !== null ? text !== current.savedText : current.state.kind !== 'saved');
      if (!waits && !goneEdit.current) return;
      now();
      event.preventDefault();
    };
    window.addEventListener('beforeunload', ask);
    window.addEventListener('pagehide', now);
    window.addEventListener('blur', now);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('beforeunload', ask);
      window.removeEventListener('pagehide', now);
      window.removeEventListener('blur', now);
      document.removeEventListener('visibilitychange', hidden);
      gonePage.current = true;
      void leave();
    };
  }, [leave, peek]);

  // ---- the conflict's choices (Р23) ------------------------------------------------------------------------------
  // The open file's mark «runs code», kept while the conflict's choices show other views.
  const runsCode = useRef(false);
  const edits = editsOf(content);
  if (edits) runsCode.current = edits.runsCode;
  /** The conflict is settled: the file alone in the editor, its view too. */
  const showSettled = (marked: boolean): void => {
    if (held.current) held.current.left = null;
    setContent({ kind: 'file', readOnly: null, runsCode: marked });
    if (view.kind !== 'file') workspace.setView({ kind: 'file' });
  };
  const keepMine = async (): Promise<void> => {
    const back = contentRef.current.kind === 'compare';
    const mine = back ? await read('new') : null;
    await autosave.current?.keepMine();
    if (back && path && mine !== null) {
      const editorSettings = openIndent({ new: mine }, path)?.new;
      request(id => ({
        type: 'viewer/show-file',
        id,
        request: {
          path,
          language: languageOf(path),
          text: mine,
          readOnly: false,
          ...(editorSettings && { editor: editorSettings }),
        },
      }));
      showSettled(runsCode.current);
    }
  };
  const applyExternal = async (): Promise<void> => {
    if (!path) return;
    const file = await backend.call('file.read', { project: project.id, path });
    if (contentRef.current.kind === 'diff') {
      request(id => ({ type: 'viewer/set-side', id, request: { side: 'new', text: file.text } }));
      autosave.current?.takeDisk(file.text, file.hash);
      return;
    }
    const editorSettings = openIndent({ new: file.text }, path)?.new;
    request(id => ({
      type: 'viewer/show-file',
      id,
      request: {
        path,
        language: languageOf(path),
        text: file.text,
        readOnly: false,
        ...(editorSettings && { editor: editorSettings }),
      },
    }));
    autosave.current?.takeDisk(file.text, file.hash);
    setFormat({ lineEnding: file.lineEnding, encoding: file.encoding, bom: file.bom });
    showSettled(runsCode.current || !!file.protected);
  };
  const showComparison = async (): Promise<void> => {
    if (!path) return;
    const [mine, file] = await Promise.all([read('new'), backend.call('file.read', { project: project.id, path })]);
    const editorSettings = openIndent({ old: file.text, new: mine }, path);
    request(id => ({
      type: 'viewer/compare',
      id,
      request: {
        path,
        language: languageOf(path),
        oldText: file.text,
        newText: mine,
        ...(editorSettings && { editor: editorSettings }),
      },
    }));
    // «Mine» stays editable: single changes can be carried over by hand before keeping it.
    post({ type: 'viewer/set-editable', side: 'new', editable: true, focus: false });
    if (held.current) held.current.left = null;
    setContent({ kind: 'compare' });
  };

  // In the free edition the popup names Pro's project settings only for a project that has them: an `.editorconfig` in
  // its root as the Files tree listed it (nothing is read for this, D40).
  const hasEditorConfig = workspace.root?.some(e => e.name === '.editorconfig' && e.kind === 'file') ?? false;

  const fileOrDiff =
    content.kind === 'file' || (content.kind === 'diff' && (view.kind === 'diff' || view.kind === 'file'));
  const conflict = saveState.kind === 'conflict' && !!edits && !edits.readOnly;

  // The hunk the keys brought into view last; a new comparison starts before the first.
  const hunk = useRef(-1);
  const changes = (content.kind === 'diff' || content.kind === 'compare') && editor.shown ? editor.shown.changes : 0;
  const mac = useMemo(() => isMac(), []);
  const stripped =
    !!clipboard && !!path && (content.kind === 'file' || content.kind === 'diff' || content.kind === 'compare');
  // The file's Save: greyed with the reason when it is read only, while it is being written or meets a conflict, and
  // when nothing new waits to be written.
  const unsaved =
    saveState.kind === 'pending' ||
    saveState.kind === 'offline' ||
    saveState.kind === 'interrupted' ||
    saveState.kind === 'refused' ||
    editor.shown?.sides.new.modified === true;
  const saveOffer = edits
    ? {
        label: TEXT.saveNow,
        key: SAVE_KEY,
        unavailable:
          edits.readOnly ??
          (saveState.kind === 'saving' || saveState.kind === 'conflict'
            ? saveText(saveState)
            : unsaved
              ? null
              : TEXT.nothingToSave),
      }
    : null;
  const shownCount = editor.shownCount;
  useEffect(() => {
    hunk.current = -1;
  }, [path, key, shownCount]);
  const stepBy = (by: 1 | -1): void => {
    if (!changes) return;
    hunk.current = changeStep(hunk.current, by, changes);
    post({ type: 'viewer/reveal-hunk', index: hunk.current });
  };
  const step = (by: 1 | -1) => (): void => stepBy(by);
  // A diff just opened starts at its first change (`firstChange`, armed by the opening): what the person sees is a
  // change, not the top of a long file whose changes are far below — unless a line or a hunk was asked for, or the
  // caret is brought back where it stood. The caret goes to the start of the change's first line; nothing is selected,
  // so typing replaces nothing.
  useEffect(() => {
    const first = firstChange.current;
    if (!first || !editor.shown || editor.shown.mode !== 'diff') return;
    firstChange.current = null;
    if (pendingReveal.current !== null || editor.shown.changes === 0 || first.line === null) return;
    hunk.current = 0;
    post({ type: 'viewer/reveal-line', line: first.line, column: 0 });
    // The opening's answer alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownCount]);
  const switchable = !!path && fileOrDiff;
  // A point compared with the previous one: the steps to the comparison before it (its left side on the right, where
  // that side keeps a text and has something before it) and after it (the next row above with a text).
  const older = view.kind === 'previous' ? previousOf(view.points, view.at) : null;
  const olderAt =
    view.kind === 'previous' && older?.kind === 'point' && previousOf(view.points, older.index).kind !== 'none'
      ? older.index
      : null;
  const newerAt = view.kind === 'previous' ? newerOf(view.points, view.at) : null;
  const indicated =
    indent.enabled && !!path && (content.kind === 'file' || content.kind === 'diff' || content.kind === 'compare');
  useOffer(keys, {
    'editor:indentation': indicated && (() => setIndentOpen(true)),
    [NEXT_CHANGE]: changes > 0 && step(1),
    [PREVIOUS_CHANGE]: changes > 0 && step(-1),
    'projects:view': switchable && (() => workspace.setView({ kind: view.kind === 'diff' ? 'file' : 'diff' })),
    'projects:history-older':
      view.kind === 'previous' && olderAt !== null && (() => workspace.setView({ ...view, at: olderAt })),
    'projects:history-newer':
      view.kind === 'previous' && newerAt !== null && (() => workspace.setView({ ...view, at: newerAt })),
  });

  const copyText = (text: string): void => {
    clipboard
      ?.write(text)
      .catch((error: unknown) => setNote(TEXT.menu.notCopied(error instanceof Error ? error.message : String(error))));
  };

  return (
    <section className="kit-projects-editor" aria-label={TEXT.editorTitle}>
      <div className="kit-projects-editor-bar">
        <EditorPath
          path={printable(path ?? '')}
          title={path ? printable(placeOf(project.displayPath, path)) : ''}
          menuLabel={TEXT.editorTitle}
          copies={
            clipboard && path
              ? [
                  {
                    id: 'copy-path',
                    label: TEXT.menu.copyPath,
                    onSelect: () => copyText(placeOf(project.displayPath, path)),
                  },
                  { id: 'copy-relative-path', label: TEXT.menu.copyRelativePath, onSelect: () => copyText(path) },
                ]
              : []
          }
        />
        {content.kind === 'diff' && <span className="kit-projects-editor-title">{content.title}</span>}
        {(content.kind === 'diff' || content.kind === 'compare') && (
          <ChangeNav
            count={changes}
            keys={keys}
            ready={!!editor.shown && editor.shown.mode === 'diff' && !editor.failed}
            onStep={stepBy}
            counted
          />
        )}
        {content.kind === 'diff' && content.previous?.same && (
          <span className="kit-projects-note" data-previous-note="same">
            {TEXT.history.sameText}
          </span>
        )}
        {content.kind === 'diff' && !!content.previous?.skipped && (
          <span className="kit-projects-note" data-previous-note="skipped">
            {TEXT.history.skippedBetween(content.previous.skipped)}
          </span>
        )}
        {content.kind === 'diff' && content.previous?.renamed && (
          <span className="kit-projects-note" data-previous-note="renamed">
            {junctionLine(content.previous.renamed)}
          </span>
        )}
        {content.kind === 'diff' && content.previous?.gap && (
          <span className="kit-projects-note" data-previous-note="gap">
            {gapLine(content.previous.gap, true)}
          </span>
        )}
        {content.kind === 'compare' && (
          <span className="kit-projects-editor-title">{TEXT.comparing(TEXT.onDisk, TEXT.mine)}</span>
        )}
        {edits?.readOnly && <span className="kit-projects-note">{edits.readOnly}</span>}
        {edits?.runsCode && (
          <span className="kit-projects-mark" data-mark="runs-code" title={TEXT.runsCode}>
            {TEXT.markRunsCode}
          </span>
        )}
        {note && <span className="kit-projects-note">{note}</span>}
        {blameNote && blameOn && (
          <span className="kit-projects-note" data-blame-note="">
            {blameNote}
          </span>
        )}
        <span className="kit-projects-editor-tools">
          {indicated && path && (
            <IndentIndicator
              effective={indent.effective.new}
              choice={indent.choice.new}
              languageLabel={labelOf(languageOf(path))}
              onChoose={choice => indent.choose('both', choice)}
              open={indentOpen}
              onOpenChange={setIndentOpen}
              settingsHref={routeHash({ section: 'settings', area: 'editor' })}
              {...(indent.profile.id !== DEFAULT_PROFILE && { profileName: indent.profile.name })}
              {...(projectFactory &&
                (projectFactory.included || hasEditorConfig) && {
                  project: {
                    included: projectFactory.included,
                    deciding: decidingFiles(indent.project, indent.effective.new),
                    problem: indent.project?.problem ?? null,
                  },
                })}
              {...(profiles.included &&
                editorSettings?.profiles && {
                  projectProfile: {
                    profiles: [
                      { id: DEFAULT_PROFILE, name: DEFAULT_PROFILE_NAME },
                      ...profiles.profiles.profiles.map(p => ({ id: p.id, name: p.name })),
                    ],
                    chosen: profiles.profiles.projects[profileProject] ?? null,
                    activeName: nameOf(profiles.profiles, profiles.profiles.active),
                    onChoose: id => {
                      const store = editorSettings.profiles!;
                      void store.load().then(record => store.save(chooseForProject(record, profileProject, id)));
                    },
                  },
                })}
            />
          )}
          {edits && (!edits.readOnly || saveState.kind !== 'saved') && (
            <span className="kit-projects-save" data-state={saveState.kind} role="status">
              {saveText(saveState)}
            </span>
          )}
          {switchable && (
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={view.kind === 'diff' ? 'diff' : 'file'}
              aria-label={TEXT.editorTitle}
              {...hintOf(keys, 'projects:view', TEXT.switchView)}
              onValueChange={value => {
                if (value === 'file' || value === 'diff') workspace.setView({ kind: value });
              }}>
              <ToggleGroupItem value="file">{TEXT.modeFile}</ToggleGroupItem>
              <ToggleGroupItem value="diff">{TEXT.modeDiff}</ToggleGroupItem>
            </ToggleGroup>
          )}
          {view.kind === 'previous' && (
            <>
              <Button
                variant="ghost"
                size="sm"
                data-step="older"
                disabled={olderAt === null}
                {...(olderAt === null
                  ? { title: TEXT.history.olderNone }
                  : hintOf(keys, 'projects:history-older', TEXT.history.olderTitle))}
                onClick={() => olderAt !== null && workspace.setView({ ...view, at: olderAt })}>
                {TEXT.history.older}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                data-step="newer"
                disabled={newerAt === null}
                {...(newerAt === null
                  ? { title: TEXT.history.newerNone }
                  : hintOf(keys, 'projects:history-newer', TEXT.history.newerTitle))}
                onClick={() => newerAt !== null && workspace.setView({ ...view, at: newerAt })}>
                {TEXT.history.newer}
              </Button>
            </>
          )}
          {content.kind === 'diff' && view.kind !== 'diff' && (
            <Button variant="ghost" size="sm" onClick={() => workspace.setView({ kind: 'file' })}>
              {TEXT.backToFile}
            </Button>
          )}
          {blameOffered && (
            <Button
              variant={blameOn ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={blameOn}
              data-blame={blameOn ? 'on' : 'off'}
              title={blameOn ? TEXT.log.blameHide : TEXT.log.blameTitle}
              onClick={() => setBlameOn(on => !on)}>
              {TEXT.log.blame}
            </Button>
          )}
          {blameOffered && onShowBlock && workspace.can('git.blockHistory') && (
            <Button
              variant="ghost"
              size="icon-sm"
              data-block-history=""
              aria-label={TEXT.log.blockHistory}
              title={TEXT.log.blockHistoryTitle}
              onClick={() => void showBlock()}>
              <GitCommitVerticalIcon aria-hidden="true" />
            </Button>
          )}
          {path && onShowHistory && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={TEXT.showHistory}
              title={TEXT.showHistory}
              onClick={onShowHistory}>
              <HistoryIcon aria-hidden="true" />
            </Button>
          )}
        </span>
      </div>
      {saveState.kind === 'interrupted' && edits && (
        <p className="kit-projects-refused" role="alert" data-interrupted="">
          {TEXT.interruptedNotice}
        </p>
      )}
      {edits && (saveState.kind === 'refused' || (saveState.kind === 'conflict' && edits.readOnly)) && (
        <>
          <p className="kit-projects-refused" role="alert" data-refused="">
            {TEXT.refusedState(
              edits.readOnly ?? (saveState.kind === 'refused' ? errorLine(saveState.error, 'save') : ''),
            )}
          </p>
          <div className="kit-projects-conflict">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => path && closeGone(path, false)}>
              {TEXT.progress.discardAndClose}
            </Button>
          </div>
        </>
      )}
      {(conflict || content.kind === 'compare') && (
        <div className="kit-projects-conflict" role="alert">
          <span>{TEXT.conflictNotice}</span>
          <Button size="sm" disabled={busy} title={activity.busy ?? undefined} onClick={() => void keepMine()}>
            {TEXT.keepMine}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void applyExternal()}>
            {TEXT.applyExternal}
          </Button>
          {content.kind !== 'compare' && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void showComparison()}>
              {TEXT.showComparison}
            </Button>
          )}
        </div>
      )}
      {gone && gone === path && (
        <div className="kit-projects-conflict" role="alert" data-gone="">
          <span>{TEXT.progress.goneUnsaved(printable(gone))}</span>
          <Button size="sm" disabled={busy} onClick={() => void saveGone()}>
            {TEXT.progress.saveAsNew}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => closeGone(gone)}>
            {TEXT.progress.discardAndClose}
          </Button>
        </div>
      )}
      {stripped && (
        <EditorStrip
          label={EDITOR_TEXT.stripLabel}
          state={{
            ready: editor.ready && editor.shownCount > 0,
            standing: editor.standing.new,
            layout: editor.shown?.mode ?? 'file',
            view: {
              softWrap: indent.effective.new.values.softWrap,
              whitespace: indent.effective.new.values.whitespace,
            },
            save: saveOffer,
            mac,
          }}
          onCommand={command =>
            void runStripCommand(command, 'new', editor, clipboard, (text, tone) =>
              tone === 'error' ? workspace.setError(text) : setNote(text),
            ).catch((error: unknown) => workspace.setError(error instanceof Error ? error.message : String(error)))
          }
          onView={(view, on) => indent.chooseView('both', viewChoice(view, on))}
          onSave={saveNow}
        />
      )}
      <div className="kit-projects-editor-view">
        <iframe
          ref={editor.frame}
          className="kit-projects-frame"
          src={`/${VIEWER_PAGE}`}
          title={TEXT.editorTitle}
          data-ready={editor.ready ? '' : undefined}
          data-shown={editor.shownCount}
          data-mode={editor.shown?.mode}
          data-changes={editor.shown?.changes}
          data-modified={editor.shown?.sides.new.modified ? '' : undefined}
          data-back={navigation.backSteps || undefined}
        />
        {(content.kind === 'none' || content.kind === 'card' || editor.failed) && (
          <div className="kit-projects-card">
            <p data-closed={closed && !path ? '' : undefined}>
              {editor.failed ??
                (content.kind === 'card'
                  ? content.text
                  : closed && !path
                    ? TEXT.progress.notOnBranch(printable(closed))
                    : TEXT.noFile)}
            </p>
          </div>
        )}
      </div>
      {path && (content.kind === 'file' || content.kind === 'diff' || content.kind === 'compare') && !editor.failed && (
        <EditorStatus
          caret={editor.caret?.[content.kind === 'file' ? 'new' : editor.focusedSide] ?? null}
          format={edits || content.kind === 'compare' ? format : null}
          language={labelOf(languageOf(path))}
        />
      )}
      <SymbolPicker
        places={navigation.picker?.places ?? null}
        title={navigation.picker?.title ?? ''}
        where={navigation.picker?.where ?? 'path'}
        onChoose={navigation.choose}
        onClose={navigation.closePicker}
      />
    </section>
  );
};
