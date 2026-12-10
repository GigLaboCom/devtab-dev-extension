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
 * Keys (D38): while a diff with changes is shown the part offers "next change" and "previous change" (the editor
 * brings the hunk into view, `viewer/reveal-hunk`; past the last one it starts again at the first, as the IDEs' diff
 * viewers do), and while the file / diff switch is there, "switch file and diff".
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
 * acting on the file (the right side of a diff): the editor's own commands, and at its head — for the file alone — the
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
 * A long action of git (D77, ./gitActivity.ts): what waits to be saved is written before one that rewrites files, the
 * file takes no edit while one runs, and once it ends the file is read again — the disk's text taken when nothing was
 * unsaved, the conflict's choices when something was; a file the branch does not have is closed and said («not on this
 * branch»), or, with an unsaved edit, stays open with the question (save it as a new file, or discard it and close).
 */
import { byLine, whoOf } from './commitParts';
import { errorLine } from './errors';
import { placeOf } from './ProjectTree';
import { SymbolPicker } from './SymbolPicker';
import { TEXT, formatSize, formatTime, printable } from './text';
import { useEditorFrame } from './useEditorFrame';
import { useEditorNavigation } from './useEditorNavigation';
import { EditorPath } from '../editor/EditorPath';
import { EditorStatus } from '../editor/EditorStatus';
import { EditorStrip } from '../editor/EditorStrip';
import { IndentIndicator } from '../editor/IndentIndicator';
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
import { isCompanionError } from '@src/projects/types';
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
import type { GitBlame } from '@src/projects/types';
import type { FrameKeys, KeyChord } from '@src/shared/keys';
import type { ReactElement } from 'react';

const SAVE_KEY: KeyChord = { key: 's', mod: true, shift: false };

type Content =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'card'; text: string }
  | { kind: 'file'; readOnly: string | null; runsCode: boolean }
  | { kind: 'diff'; title: string }
  | { kind: 'compare' };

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

const viewKey = (view: EditorView): string =>
  view.kind === 'point'
    ? `point:${view.point}`
    : view.kind === 'points'
      ? `points:${view.a.point}:${view.b.point}`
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
  clipboard,
  navigation: navigationFactory,
  onShowCommit,
  onShowBlock,
}: EditorPaneProps): ReactElement => {
  const { backend, project, path, view, reveal, changed, generation } = workspace;
  const [content, setContent] = useState<Content>({ kind: 'none' });
  const [saveState, setSaveState] = useState<SaveState>({ kind: 'saved' });
  const [note, setNote] = useState<string | null>(null);
  // The open file's line ends and encoding on disk, as the companion read them (the status bar says them).
  const [format, setFormat] = useState<FileFormat | null>(null);
  const autosave = useRef<Autosave | null>(null);
  const contentRef = useRef(content);
  contentRef.current = content;
  // What the diff's right side holds: the file as it is on disk (switching back to the file keeps the text).
  const diskInDiff = useRef<string | null>(null);
  const pendingReveal = useRef(reveal);
  const loading = useRef(false);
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
  const editor = useEditorFrame(handedUp, {
    onKey: chord => {
      if (sameChord(chord, SAVE_KEY)) saveNow();
      else frameKeysRef.current?.run(chord);
    },
    onShown: shown => {
      if (shown.cause === 'edit' && contentRef.current.kind === 'file') autosave.current?.edited();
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
  const { request, post, read } = editor;
  const indent = useEditorIndent(editorSettings, post, 'text', project.id);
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

  /** Leaves the file: what waits is written now. */
  const leave = useCallback(async () => {
    const current = autosave.current;
    autosave.current = null;
    if (!current) return;
    await current.flush('auto');
    current.dispose();
  }, []);

  const showFile = useCallback(
    async (target: string, ticket: () => boolean) => {
      const [file, settings] = await Promise.all([
        backend.call('file.read', { project: project.id, path: target }),
        projectFor(target),
      ]);
      if (!ticket()) return;
      const readOnly =
        project.class !== 'mine'
          ? TEXT.readOnlyView
          : file.secret
            ? TEXT.readOnlySecret
            : !workspace.can('file.save')
              ? TEXT.notOffered
              : null;
      const language = languageOf(target);
      if (diskInDiff.current === file.text && contentRef.current.kind === 'diff') {
        // The diff already holds the file on its right side: the editor shows it alone, with no new text.
        request(id => ({ type: 'viewer/set-mode', id, mode: 'file' }));
        post({ type: 'viewer/set-editable', side: 'old', editable: false, focus: false });
        post({
          type: 'viewer/set-editable',
          side: 'new',
          editable: readOnly === null && !busyRef.current,
          focus: false,
        });
        indentRef.current.setProject(settings);
      } else {
        const editorSettings = openIndent({ new: file.text }, target, settings)?.new;
        request(id => ({
          type: 'viewer/show-file',
          id,
          request: {
            path: target,
            language,
            text: file.text,
            // While an action of git runs (D77) the file takes no edit; it does once the action ends.
            readOnly: readOnly !== null || busyRef.current,
            ...(editorSettings && { editor: editorSettings }),
          },
        }));
      }
      diskInDiff.current = null;
      setFormat({ lineEnding: file.lineEnding, encoding: file.encoding, bom: file.bom });
      setContent({ kind: 'file', readOnly, runsCode: !!file.protected });
      setSaveState({ kind: 'saved' });
      setBlameTick(t => t + 1);
      if (readOnly !== null) return;
      session.current = `${target}:${Date.now().toString(36)}`;
      const saver = fileSaver(backend, project.id, target, file.hash, { session: session.current });
      autosave.current = createAutosave({
        delayMs: autosaveDelayMs,
        baseHash: file.hash,
        savedText: file.text,
        read: () => read('new'),
        save: (text, baseHash, reason) => saver.write(text, baseHash, reason),
        onSaved: (text, _hash, marked) => {
          request(id => ({ type: 'viewer/mark-saved', id, side: 'new', text }));
          setBlameTick(t => t + 1);
          // The companion names what marks a file as running code on each write (a hooks folder too, which a read
          // does not): the mark stays once it was given.
          if (marked) setContent(c => (c.kind === 'file' && !c.runsCode ? { ...c, runsCode: true } : c));
          workspace.refresh();
        },
        onState: setSaveState,
      });
    },
    // `workspace.refresh` is stable; the rest is what a file is opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [autosaveDelayMs, backend, fileSaver, openIndent, post, project.class, project.id, projectFor, read, request],
  );

  const load = useCallback(
    async (target: string | undefined, wanted: EditorView, ticket: () => boolean) => {
      // Loading from the first moment, before the file left is written: a line asked for meanwhile (the file the address
      // names just opened from the system) waits to be revealed in the file shown, not before it.
      loading.current = !!target;
      await leave();
      if (!ticket()) return;
      setNote(null);
      if (!target) return setContent({ kind: 'none' });
      setContent(c => (c.kind === 'none' || c.kind === 'card' ? { kind: 'loading' } : c));
      const language = languageOf(target);
      try {
        if (wanted.kind === 'file') await showFile(target, ticket);
        else if (wanted.kind === 'points') {
          const [[a, b], settings] = await Promise.all([
            Promise.all(
              [wanted.a, wanted.b].map(p => backend.call('history.content', { project: project.id, point: p.point })),
            ),
            projectFor(target),
          ]);
          if (!ticket()) return;
          const editorSettings = openIndent({ old: a!.text, new: b!.text }, target, settings);
          request(id => ({
            type: 'viewer/compare',
            id,
            request: {
              path: target,
              language,
              oldText: a!.text,
              newText: b!.text,
              ...(editorSettings && { editor: editorSettings }),
            },
          }));
          setContent({
            kind: 'diff',
            title: TEXT.comparing(
              TEXT.pointName(wanted.a.label, formatTime(wanted.a.timeMs)),
              TEXT.pointName(wanted.b.label, formatTime(wanted.b.timeMs)),
            ),
          });
        } else if (wanted.kind === 'revs') {
          const [sides, settings] = await Promise.all([
            backend.call('git.diff', {
              project: project.id,
              path: target,
              to: wanted.to,
              ...(wanted.from !== undefined && { from: wanted.from }),
              ...(wanted.oldPath !== undefined && { oldPath: wanted.oldPath }),
              ...(wanted.mergeBase && { mergeBase: true }),
            }),
            projectFor(target),
          ]);
          if (!ticket()) return;
          if (sides.secret) return setContent({ kind: 'card', text: TEXT.log.secretShown(printable(target)) });
          if (sides.flags.binary) return setContent({ kind: 'card', text: TEXT.binary('') });
          const oldText = sides.old.text ?? '';
          const newText = sides.new.text ?? '';
          // The right side is the disk's only for `now`: back to the file keeps it then.
          diskInDiff.current = wanted.to === 'now' && sides.new.exists ? newText : null;
          const editorSettings = openIndent({ old: oldText, new: newText }, target, settings);
          request(id => ({
            type: 'viewer/show-diff',
            id,
            payload: {
              path: target,
              language,
              oldText,
              newText,
              hunks: toLineHunks(oldText, sides.hunks),
              ...(editorSettings && { editor: editorSettings }),
            },
          }));
          setContent({ kind: 'diff', title: wanted.title });
        } else {
          const base = wanted.kind === 'diff' ? ('HEAD' as const) : { point: wanted.point };
          const [sides, settings] = await Promise.all([
            backend.call('diff.sides', { project: project.id, path: target, base }),
            projectFor(target),
          ]);
          if (!ticket()) return;
          if (sides.flags.binary) {
            setContent({ kind: 'card', text: TEXT.binary('') });
            return;
          }
          const oldText = sides.old.text ?? '';
          const newText = sides.new.text ?? '';
          diskInDiff.current = sides.new.exists ? newText : null;
          const editorSettings = openIndent({ old: oldText, new: newText }, target, settings);
          request(id => ({
            type: 'viewer/show-diff',
            id,
            payload: {
              path: target,
              language,
              oldText,
              newText,
              hunks: toLineHunks(oldText, sides.hunks),
              ...(editorSettings && { editor: editorSettings }),
            },
          }));
          setContent({
            kind: 'diff',
            title:
              wanted.kind === 'diff'
                ? TEXT.comparing(TEXT.lastCommit, TEXT.now)
                : TEXT.comparing(wanted.label, TEXT.current),
          });
        }
        postReveal();
      } catch (error) {
        if (!ticket()) return;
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
    [backend, leave, openIndent, postReveal, project.id, projectFor, request, showFile],
  );

  const key = viewKey(view);
  useEffect(() => {
    let live = true;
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
      // A diff, or a file shown read only: nothing of the person's to keep — shown again as it is now.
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
    if ((shown.kind === 'file' && shown.readOnly === null) || shown.kind === 'compare')
      post({ type: 'viewer/set-editable', side: 'new', editable: !busy, focus: false });
  }, [busy, post]);
  // A file the action took away: closed and said (`closed`), or — with an unsaved edit — asked about (`gone`).
  const [closed, setClosed] = useState<string | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  useEffect(() => {
    if (path) setClosed(null);
    setGone(g => (g === path ? g : null));
  }, [path]);
  /** Closes the open file without writing it: it is not on this branch. */
  const closeGone = useCallback(
    (target: string) => {
      const current = autosave.current;
      autosave.current = null;
      current?.dispose();
      setGone(null);
      setClosed(target);
      go(routeHash({ section: 'projects', project: project.id }));
    },
    [project.id],
  );
  // The action ended: the open file is read again — taken from the disk when nothing was unsaved, a conflict when
  // something was (the three choices); a diff is shown again. A file that is not there any more is closed, and one with
  // an unsaved edit stays open with the question, its edit kept.
  const seenSettled = useRef(activity.settled);
  useEffect(() => {
    if (activity.settled === seenSettled.current) return;
    seenSettled.current = activity.settled;
    if (!path || (view.kind !== 'file' && view.kind !== 'diff')) return;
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
      setGone(null);
      workspace.refresh();
      void load(target, { kind: 'file' }, () => true);
    } catch (error) {
      workspace.setError(errorLine(error, 'save', project.id));
    }
  };

  // The open file changed on disk: ours (the hash we wrote) is nothing; another's is taken by itself when nothing waits
  // to be saved, and meets a conflict otherwise.
  useEffect(() => {
    if (!changed.n || !path || !changed.paths.includes(path) || contentRef.current.kind !== 'file') return;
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
    const now = (): void => void autosave.current?.flush('auto');
    const hidden = (): void => {
      if (document.visibilityState === 'hidden') now();
    };
    window.addEventListener('pagehide', now);
    window.addEventListener('blur', now);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', now);
      window.removeEventListener('blur', now);
      document.removeEventListener('visibilitychange', hidden);
      void leave();
    };
  }, [leave]);

  // ---- the conflict's choices (Р23) ------------------------------------------------------------------------------
  // The open file's mark «runs code», kept while the conflict's choices show other views.
  const runsCode = useRef(false);
  if (content.kind === 'file') runsCode.current = content.runsCode;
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
      setContent({ kind: 'file', readOnly: null, runsCode: runsCode.current });
    }
  };
  const applyExternal = async (): Promise<void> => {
    if (!path) return;
    const file = await backend.call('file.read', { project: project.id, path });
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
    setContent({ kind: 'file', readOnly: null, runsCode: runsCode.current || !!file.protected });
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
    setContent({ kind: 'compare' });
  };

  // In the free edition the popup names Pro's project settings only for a project that has them: an `.editorconfig` in
  // its root as the Files tree listed it (nothing is read for this, D40).
  const hasEditorConfig = workspace.root?.some(e => e.name === '.editorconfig' && e.kind === 'file') ?? false;

  const fileOrDiff =
    content.kind === 'file' || (content.kind === 'diff' && (view.kind === 'diff' || view.kind === 'file'));
  const conflict = saveState.kind === 'conflict';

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
  const saveOffer =
    content.kind === 'file'
      ? {
          label: TEXT.saveNow,
          key: SAVE_KEY,
          unavailable:
            content.readOnly ??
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
  const step = (by: 1 | -1) => (): void => {
    if (!changes) return;
    hunk.current = hunk.current < 0 && by < 0 ? changes - 1 : (hunk.current + by + changes) % changes;
    post({ type: 'viewer/reveal-hunk', index: hunk.current });
  };
  const switchable = !!path && fileOrDiff;
  const indicated =
    indent.enabled && !!path && (content.kind === 'file' || content.kind === 'diff' || content.kind === 'compare');
  useOffer(keys, {
    'editor:indentation': indicated && (() => setIndentOpen(true)),
    'projects:next-change': changes > 0 && step(1),
    'projects:previous-change': changes > 0 && step(-1),
    'projects:view': switchable && (() => workspace.setView({ kind: view.kind === 'diff' ? 'file' : 'diff' })),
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
        {content.kind === 'compare' && (
          <span className="kit-projects-editor-title">{TEXT.comparing(TEXT.onDisk, TEXT.mine)}</span>
        )}
        {content.kind === 'file' && content.readOnly && <span className="kit-projects-note">{content.readOnly}</span>}
        {content.kind === 'file' && content.runsCode && (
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
                    chosen: profiles.profiles.projects[project.id] ?? null,
                    activeName: nameOf(profiles.profiles, profiles.profiles.active),
                    onChoose: id => {
                      const store = editorSettings.profiles!;
                      void store.load().then(record => store.save(chooseForProject(record, project.id, id)));
                    },
                  },
                })}
            />
          )}
          {content.kind === 'file' && !content.readOnly && (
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
      {saveState.kind === 'interrupted' && content.kind === 'file' && (
        <p className="kit-projects-refused" role="alert" data-interrupted="">
          {TEXT.interruptedNotice}
        </p>
      )}
      {saveState.kind === 'refused' && content.kind === 'file' && (
        <p className="kit-projects-refused" role="alert" data-refused="">
          {TEXT.refusedState(errorLine(saveState.error, 'save'))}
        </p>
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
          caret={editor.caret?.new ?? null}
          format={content.kind === 'file' ? format : null}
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
