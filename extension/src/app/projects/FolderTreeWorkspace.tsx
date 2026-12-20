/**
 * The one-tree view of a project with several folders (project-folders-tree, view (B) «All folders in one tree»; D99 —
 * the owner: «сделай оба варианта»): every folder a root of one tree, the page's other parts put together from the
 * same parts as the one-folder view (../sections/ProjectsPage.tsx `Workspace`), each given its folder explicitly.
 *
 *   the current folder  the open file's (the address's `~<folder>`; `projects.shownFolder.<id>`, shared with view (A)):
 *                       the editor, the bar's branch («api · main»), the file actions, Find in files' first folder, the
 *                       Commit group open and the Git log's and History's folder by default, where «+» opens a shell
 *   the roots           ./ProjectTreeRoots.tsx — collapsed ones kept per project (`projects.treeRoots.<id>`): nothing
 *                       held while folded (./useFolderSubscriptions.tsx: a folder is live — subscribed, its status and
 *                       state read — while its root is expanded or it holds the open file, the panel's terminal, the
 *                       Commit group open, the Git log or the History); new folders come collapsed
 *   Find in files       every folder one after another, the current one first, or «Only {folder}» (./SearchPanel.tsx)
 *   Go to file          every folder, merged by score (./QuickOpen.tsx), narrowed as Find in files is
 *   Commit              a group per repository (./CommitGroups.tsx), one open — its folder's Commit view
 *   Git log, History    one folder at a time, a folder button over the view (the current one first)
 *   Terminal            one folder at a time (./TerminalFolderChip.tsx); never follows clicks on files by itself
 *   tiles               the project's (`projects.treeTiles.<id>`): one bottom panel for all its folders
 *   Show in Projects    D102, from the address (`?reveal=`) or the panel's terminal (its folder): the folder's root
 *                       expands and is live, the Files view shows, its tree opens the path and marks its row
 *
 * Each folder's memory (its open file, recent files, open folders, the terminal's layout, the History's last visit) is
 * keyed by `folderMemoryKeyOf(project, folder, memory)` with the folder's «Folder memory» (`folderMemoryFor`) — one key
 * per root: shared with view (A) and the other projects that hold the folder, or the project's own where
 * project-settings says so (`useFolderMemoryKey` in each live folder, which makes the own copy the first time). The
 * quick switch at the head of Files goes back to one folder at a time on the current folder (the page keeps it for the
 * project).
 */
import { CommitGroups } from './CommitGroups';
import { CommitPanel } from './CommitPanel';
import { CommitsPanel } from './CommitsPanel';
import { EditorPane } from './EditorPane';
import { FileActions } from './FileActions';
import { FolderPick } from './FolderPick';
import { HistoryPanel } from './HistoryPanel';
import { ProjectBar } from './ProjectBar';
import { ProjectFolderViewSwitch } from './ProjectFolderViewSwitch';
import { ProjectLinksPopover } from './ProjectLinksPopover';
import { ProjectTreeRoots } from './ProjectTreeRoots';
import { QuickOpen } from './QuickOpen';
import { SearchPanel } from './SearchPanel';
import { TerminalFolderChip } from './TerminalFolderChip';
import { TEXT, printable } from './text';
import { FolderHost, liveFolders, useFolderSpaces } from './useFolderSubscriptions';
import { useLastVisit } from './useLastVisit';
import { useProjectFrame } from './useProjectFrame';
import { useProjectSettings } from './useProjectSettings';
import { go, replaceRoute, routeHash } from '../route';
import { hintOf, useOffer } from '../shell/sectionKeys';
import { folderMemoryKeyOf } from '@src/projects/folderMemory';
import { folderMemoryFor } from '@src/projects/projectSettings/settings';
import { collapsedRootsOf } from '@src/projects/treeRoots';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { BranchComparison } from './BranchMenu';
import type { LogAsk, LogRequest } from './CommitsPanel';
import type { FolderMenuItem } from './ProjectFolderSwitcher';
import type { TreeRootFolder } from './ProjectTreeRoots';
import type { ProjectFrameProps } from './useProjectFrame';
import type { Reveal, Workspace } from './useWorkspace';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PanelView } from '@src/projects/layout';
import type { ProjectFolderView } from '@src/projects/projectFolderView';
import type { ProjectSummary, TrustedLocation } from '@src/projects/types';
import type { UnsavedEdits } from '@src/projects/unsaved';
import type { FrameKeys } from '@src/shared/keys';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';
import type { ReactElement, ReactNode } from 'react';

export interface FolderTreeWorkspaceProps {
  backend: ProjectBackend;
  /** The project: its id and name, its folders in its order. */
  entity: { id: string; name: string; folders: readonly { id: string }[] };
  /** The folders as the backend shown now lists them (a folder it does not show has no tree here). */
  folderInfo: ReadonlyMap<string, ProjectSummary>;
  /** Whether the backend shown now shows the folder. */
  shows(folder: string): boolean;
  /** The folder of the address (`~<folder>`): the current one. */
  current: string;
  path: string | undefined;
  locations: readonly TrustedLocation[];
  behaviors: ProjectsBehaviors;
  unsaved: UnsavedEdits;
  frameKeys?: FrameKeys;
  keys?: SectionKeys;
  editorSettings?: EditorSettingsBehaviors;
  historyRestore: boolean;
  comparePrevious: boolean;
  historyLabels: boolean;
  historyAcrossRenames: boolean;
  historyGroups: boolean;
  /** Bumped when the connection comes back: everything is read again. */
  generation: number;
  onProjectChanged(): void;
  /** Where the caret goes in a file just opened from the system (taken once). */
  takeAt?(folder: string, path: string): Omit<Reveal, 'n'> | null;
  /** What every project's page has (no folder button: the folders are the tree). */
  frameProps: ProjectFrameProps;
  /** The folder's actions of the project's parts (move, remove, a new project with it): a root's menu. */
  folderItems(folder: string): readonly FolderMenuItem[];
  /** The quick switch: the view chosen is kept for the project. */
  onView(view: ProjectFolderView): void;
  /** The view could not be kept (said under the switch). */
  viewNotSaved: boolean;
  /**
   * D102: a path of one of the project's folders the address asked to show (`?reveal=`), each time `n` grows; taken
   * once.
   */
  revealAsked?: { folder: string; path: string; n: number } | null;
  onRevealTaken?: () => void;
}

/** The commands of a terminal page the view asks for: a new shell («+»). */
const NEW_TAB = 'terminal:new-tab';

export const FolderTreeWorkspace = ({
  backend,
  entity,
  folderInfo,
  shows,
  current,
  path,
  locations,
  behaviors,
  unsaved,
  frameKeys,
  keys,
  editorSettings,
  historyRestore,
  comparePrevious,
  historyLabels,
  historyAcrossRenames,
  historyGroups,
  generation,
  onProjectChanged,
  takeAt,
  frameProps,
  folderItems,
  onView,
  viewNotSaved,
  revealAsked,
  onRevealTaken,
}: FolderTreeWorkspaceProps): ReactElement => {
  const T = TEXT.projectFoldersTree;
  const frame = useProjectFrame(frameProps);
  const demo = backend.capabilities().demo;
  const Terminal = demo ? undefined : behaviors.terminalPanel;
  const ids = entity.folders.map(f => f.id);
  const idsKey = ids.join(' ');
  const listed = (id: string): boolean => shows(id) && folderInfo.has(id);
  const roots = useMemo<TreeRootFolder[]>(
    () =>
      idsKey.split(' ').map(id => {
        const info = folderInfo.get(id);
        return { id, name: info?.name ?? id, path: info && shows(id) ? info.displayPath : null };
      }),
    // `shows` reads the backend's state, which `folderInfo` follows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [idsKey, folderInfo],
  );
  const listedRoots = roots.filter(r => r.path !== null);
  const nameOf = (id: string): string => printable(roots.find(r => r.id === id)?.name ?? id);

  // ---- collapsed roots, kept per project ----
  const treeRoots = behaviors.treeRoots;
  const [collapsed, setCollapsed] = useState<ReadonlySet<string> | null>(null);
  const known = useRef<Set<string> | null>(null);
  const firstCurrent = useRef(current);
  useEffect(() => {
    let live = true;
    void (treeRoots?.get(entity.id) ?? Promise.resolve(null)).then(kept => {
      if (!live) return;
      known.current = new Set(idsKey.split(' '));
      setCollapsed(collapsedRootsOf(kept, idsKey.split(' '), firstCurrent.current));
    });
    return () => {
      live = false;
    };
    // Once for the project: later folders are taken in below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treeRoots, entity.id]);
  const keepCollapsed = useCallback(
    (next: ReadonlySet<string>) => {
      setCollapsed(next);
      void treeRoots?.set(entity.id, [...next]);
    },
    [treeRoots, entity.id],
  );
  // A folder added while the view is open comes collapsed (a project of many folders does not pull them all).
  useEffect(() => {
    if (!collapsed || !known.current) return;
    const added = idsKey.split(' ').filter(id => !known.current!.has(id));
    known.current = new Set(idsKey.split(' '));
    if (added.length > 0) keepCollapsed(new Set([...collapsed, ...added.filter(id => id !== current)]));
  }, [idsKey, collapsed, current, keepCollapsed]);
  const collapsedNow = collapsed ?? new Set(ids.filter(id => id !== current));

  // ---- what each part shows: the current folder unless the person chose another ----
  const [commitChoice, setCommitChoice] = useState<string | null>(null);
  const [logChoice, setLogChoice] = useState<string | null>(null);
  const [historyChoice, setHistoryChoice] = useState<string | null>(null);
  const [searchOnly, setSearchOnly] = useState<string | null>(null);
  // The Commit group of the new current folder opens when the open file moves to another folder.
  const seenCurrent = useRef(current);
  useEffect(() => {
    if (seenCurrent.current === current) return;
    seenCurrent.current = current;
    setCommitChoice(null);
  }, [current]);
  const inProject = (id: string | null): string | null => (id !== null && ids.includes(id) ? id : null);
  const commitFolder = inProject(commitChoice) ?? current;
  const logFolder = inProject(logChoice) ?? current;
  const historyFolder = inProject(historyChoice) ?? current;
  // The panel's terminal: the current folder as the project opens, then where the person moves it.
  const [terminalFolder, setTerminalFolder] = useState(current);
  const terminalNow = inProject(terminalFolder) ?? current;
  const [terminalOpened, setTerminalOpened] = useState(false);
  const [terminalAsk, setTerminalAsk] = useState<{ id: string; n: number } | null>(null);
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(() => new Map());
  const folderCounts = behaviors.folderTerminalCounts;
  const readCounts = useCallback(() => {
    if (!folderCounts) return;
    void folderCounts(backend, entity.id, idsKey.split(' ')).then(setCounts, () => undefined);
  }, [folderCounts, backend, entity.id, idsKey]);

  // ---- the live folders and their workspaces ----
  const { spaces, publish } = useFolderSpaces();
  // The key of a folder's memory as this project keeps it (project-settings §4.11): its «Folder memory», read once for
  // the view; the live folders make the own copy (`useFolderMemoryKey`), the History and the terminal read by it.
  const settingsNow = useProjectSettings(behaviors.projectSettings, entity.id);
  const memoryKeyOf = (folder: string): string =>
    folderMemoryKeyOf(entity.id, folder, folderMemoryFor(settingsNow.own, settingsNow.section, folder));
  const live = liveFolders(ids.filter(listed), collapsedNow, [
    current,
    terminalOpened ? terminalNow : null,
    commitFolder,
    logFolder,
    historyFolder,
  ]);
  // A match of Find in files in a folder that is not live: its line waits for the folder's editor.
  const pendingReveal = useRef<{ folder: string; path: string; reveal: Omit<Reveal, 'n'> } | null>(null);
  const takeAtNow = useRef(takeAt);
  takeAtNow.current = takeAt;
  const takeFor = useCallback((folder: string, target: string): Omit<Reveal, 'n'> | null => {
    const pending = pendingReveal.current;
    if (pending && pending.folder === folder && pending.path === target) {
      pendingReveal.current = null;
      return pending.reveal;
    }
    return takeAtNow.current?.(folder, target) ?? null;
  }, []);
  const hosts = live.map(id => (
    <FolderHost
      key={id}
      backend={backend}
      behaviors={behaviors}
      entity={entity}
      folder={folderInfo.get(id)!}
      editor={id === current}
      path={path}
      read={id === firstCurrent.current}
      generation={generation}
      onProjectChanged={onProjectChanged}
      takeAt={takeFor}
      publish={publish}
    />
  ));
  const currentWs = spaces.get(current);
  const held = useRef<Workspace | undefined>(undefined);
  if (currentWs) held.current = currentWs;
  const workspace = currentWs ?? held.current;

  // ---- what the parts ask of each other ----
  const placeIn = (folder: string, target?: string): string =>
    routeHash({ section: 'projects', project: entity.id, folder, ...(target !== undefined && { path: target }) });
  /** A file of a folder opened: by its folder's workspace where it is live, else by the address (it becomes live). */
  const openIn = (folder: string, target: string, reveal?: Omit<Reveal, 'n'>): void => {
    const ws = spaces.get(folder);
    if (ws) {
      ws.open(target, { kind: 'file' }, reveal);
      return;
    }
    pendingReveal.current = reveal ? { folder, path: target, reveal } : null;
    go(placeIn(folder, target));
  };
  const [quickOpen, setQuickOpen] = useState(false);
  const [reveal, setReveal] = useState<{ view: PanelView; n: number } | null>(null);
  const ask = (view: PanelView): void => setReveal(r => ({ view, n: (r?.n ?? 0) + 1 }));
  const [activate, setActivate] = useState<{ view: PanelView; n: number } | null>(null);
  const toggle = (view: PanelView) => () => setActivate(a => ({ view, n: (a?.n ?? 0) + 1 }));
  const [labelAsk, setLabelAsk] = useState(0);
  const [logAsk, setLogAsk] = useState<LogAsk | null>(null);
  const askLog = (next: LogRequest, folder: string = current): void => {
    setLogChoice(folder === current ? null : folder);
    setLogAsk(a => ({ ...next, n: (a?.n ?? 0) + 1 }));
    ask('log');
  };
  const [historyAsked, setHistoryAsked] = useState(0);
  const showHistory = (): void => {
    setHistoryChoice(null);
    setHistoryAsked(n => n + 1);
    ask('history');
  };
  const links = frame.links;
  const owner = useMemo(() => ({ id: entity.id, name: entity.name }), [entity.id, entity.name]);
  const [linksAsked, setLinksAsked] = useState(0);

  /** «+» or «New terminal in…»: the panel goes to the folder first; a shell opens there. */
  const newTerminal = (folder: string): void => {
    setTerminalOpened(true);
    ask('terminal');
    if (folder === terminalNow) {
      setTerminalAsk(a => ({ id: NEW_TAB, n: (a?.n ?? 0) + 1 }));
      return;
    }
    // A folder with no terminal running opens with a shell of its own as its frame loads; one with some gets a new one.
    if ((counts.get(folder) ?? 0) > 0) setTerminalAsk(a => ({ id: NEW_TAB, n: (a?.n ?? 0) + 1 }));
    else setTerminalAsk(null);
    setTerminalFolder(folder);
  };

  // D102, «Show in Projects» from the terminal — the address's (`?reveal=`, via the section: the folder it made current)
  // or the panel's terminal's (`terminal/reveal`: the panel's folder, not the current one): the folder's root expands,
  // so it is live; the Files view shows; that folder's tree opens the path's folders and marks and focuses its row.
  const [treeReveal, setTreeReveal] = useState<{ folder: string; path: string; n: number } | null>(null);
  const toggleRoot = (folder: string, expand: boolean): void => {
    const next = new Set(collapsedNow);
    if (expand) next.delete(folder);
    else next.add(folder);
    keepCollapsed(next);
    // A root collapsed lets go of its reveal: expanded again, its tree does not show the path once more.
    if (!expand) setTreeReveal(r => (r?.folder === folder ? null : r));
  };
  const revealIn = (folder: string, target: string): void => {
    if (!ids.includes(folder)) return;
    if (collapsedNow.has(folder)) toggleRoot(folder, true);
    setTreeReveal(r => ({ folder, path: target, n: (r?.n ?? 0) + 1 }));
    ask('files');
  };
  // The address's reveal once the collapsed roots are read (else the record read late would fold the root again).
  const revealAskedN = revealAsked?.n;
  const rootsRead = collapsed !== null;
  useEffect(() => {
    if (!revealAsked || !rootsRead) return;
    revealIn(revealAsked.folder, revealAsked.path);
    onRevealTaken?.();
    // Asked by `n`, once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealAskedN, rootsRead]);
  const rootMenu = (folder: string): ContextMenuEntry[] => [
    {
      id: 'search-only',
      label: T.searchOnly,
      disabled: !listed(folder),
      onSelect: () => {
        setSearchOnly(folder);
        ask('find');
      },
    },
    ...(Terminal
      ? [
          {
            id: 'new-terminal-here',
            label: T.newTerminalHere,
            disabled: !listed(folder),
            onSelect: () => newTerminal(folder),
          },
        ]
      : []),
    {
      id: 'show-one',
      label: T.showOne,
      onSelect: () => {
        // The one-folder view on this folder: it is the folder shown, then the view changes.
        if (folder !== current && listed(folder)) replaceRoute(placeIn(folder));
        onView('one');
      },
    },
    'separator',
    ...folderItems(folder)
      .filter(item => item.id !== 'add-folder')
      .map(item => ({
        id: item.id,
        label: item.label,
        onSelect: item.onSelect,
        ...(item.disabled && { disabled: true }),
        ...(item.why && { title: item.why }),
        ...(item.id === 'remove-folder' && { destructive: true }),
      })),
  ];

  // When the person last left the History's folder: its «Since your last visit».
  const lastVisit = useLastVisit(behaviors.lastSeen, memoryKeyOf(historyFolder), demo);

  useOffer(keys, {
    'projects:files': toggle('files'),
    'projects:commit': toggle('commit'),
    'projects:history': toggle('history'),
    'projects:log': toggle('log'),
    'projects:find': toggle('find'),
    ...(Terminal && { 'projects:terminal': toggle('terminal') }),
    'projects:go-to-file': () => setQuickOpen(true),
    'projects:put-label': () => {
      setLabelAsk(n => n + 1);
      showHistory();
    },
    ...(links && { 'projects:links': () => setLinksAsked(n => n + 1) }),
    'projects:folder-view': () => onView('one'),
  });
  const viewKeys: Record<PanelView, string> = {
    files: 'projects:files',
    commit: 'projects:commit',
    history: 'projects:history',
    log: 'projects:log',
    find: 'projects:find',
    terminal: 'projects:terminal',
  };

  // The hosts first, in the same place whatever follows: a host that moved would be made again (and subscribe again).
  if (!workspace)
    return (
      <>
        {hosts}
        {null}
      </>
    );
  const historyWs = spaces.get(historyFolder);
  const logWs = spaces.get(logFolder);
  const Layout = behaviors.layout;
  const loading = <p className="kit-projects-tree-note">{TEXT.loading}</p>;
  const folderRows = listedRoots.map(r => ({ id: r.id, label: r.name }));
  /** A bottom view of one folder at a time: its folder button over it. */
  const ofFolder = (kind: string, chosen: string, choose: (folder: string) => void, part: ReactNode): ReactElement => (
    <div className="kit-projects-folder-part" data-folder-part={kind}>
      <div className="kit-projects-folder-part-head">
        <FolderPick
          kind={kind}
          label={nameOf(chosen)}
          title={TEXT.projectParts.folderButton(nameOf(chosen))}
          menu={TEXT.projectParts.folderMenu(printable(entity.name))}
          rows={folderRows}
          chosen={chosen}
          onPick={folder => choose(folder)}
        />
      </div>
      {part}
    </div>
  );
  return (
    <>
      {hosts}
      <ProjectBar
        workspace={workspace}
        locations={locations}
        onGoToFile={() => setQuickOpen(true)}
        onFindInFiles={() => ask('find')}
        onClassChanged={onProjectChanged}
        goToFileHint={hintOf(keys, 'projects:go-to-file', TEXT.goToFile)}
        findHint={hintOf(keys, 'projects:find', TEXT.searchLabel)}
        {...frame.bar}
        branchFolder={nameOf(workspace.project.id)}
        {...(workspace.can('git.changes') && {
          onCompareBranch: (comparison: BranchComparison) => askLog({ kind: 'branches', ...comparison }),
        })}
        projectLinks={
          links ? (
            <ProjectLinksPopover
              project={owner}
              store={links.store}
              links={links.list}
              opener={links.behaviors.opener}
              tabs={links.behaviors.tabs}
              icons={links.behaviors.icons}
              clipboard={behaviors.clipboard}
              opened={linksAsked}
              hint={title => hintOf(keys, 'projects:links', title)}
            />
          ) : undefined
        }
      />
      {frame.dialogs}
      {frame.note}
      {workspace.error && (
        <p className="kit-projects-note" data-tone="error" role="status">
          {workspace.error}
        </p>
      )}
      <div
        className="kit-projects-git-frame"
        data-folder-tree=""
        data-git-busy={workspace.activity.running ? '' : undefined}
        aria-busy={workspace.activity.running ? true : undefined}>
        <Layout
          memory={behaviors.layoutMemory}
          project={entity.id}
          {...(behaviors.treeTilesMemory && { tilesMemory: behaviors.treeTilesMemory })}
          changes={[...spaces.values()].reduce((n, ws) => n + (ws.status?.files.length ?? 0), 0) || null}
          reveal={reveal}
          activate={activate}
          hintOf={(view, title) => hintOf(keys, viewKeys[view], title)}
          parts={{
            files: (
              <ProjectTreeRoots
                // The roots once the project's collapsed ones are read: never drawn one way, then the other.
                roots={collapsed ? roots : []}
                collapsed={collapsedNow}
                spaces={spaces}
                current={current}
                onToggle={toggleRoot}
                menuOf={rootMenu}
                treeProps={ws => ({
                  ...(treeReveal &&
                    treeReveal.folder === ws.project.id && { reveal: { path: treeReveal.path, n: treeReveal.n } }),
                  ...(behaviors.clipboard && { clipboard: behaviors.clipboard }),
                  onShowHistory: (target: string) => {
                    ws.open(target);
                    showHistory();
                  },
                  ...(ws.can('git.log') && {
                    onShowCommits: (target: string) => askLog({ kind: 'path', path: target }, ws.project.id),
                  }),
                })}
                head={<ProjectFolderViewSwitch view="tree" onChoose={onView} notSaved={viewNotSaved} />}
                actions={<FileActions workspace={workspace} />}
              />
            ),
            commit: (
              <CommitGroups
                backend={backend}
                folders={roots}
                spaces={spaces}
                open={commitFolder}
                onOpen={folder => setCommitChoice(folder === current ? null : folder)}
                generation={generation}
                panel={ws => (
                  <CommitPanel key={ws.project.id} workspace={ws} keys={keys} historyRestore={historyRestore} />
                )}
              />
            ),
            editor: (
              <EditorPane
                key={workspace.project.id}
                workspace={workspace}
                frameKeys={frameKeys}
                keys={keys}
                editorSettings={editorSettings}
                autosaveDelayMs={behaviors.autosaveDelayMs}
                fileSaver={behaviors.fileSaver}
                unsaved={unsaved}
                clipboard={behaviors.clipboard}
                navigation={behaviors.navigation}
                onShowHistory={showHistory}
                onShowCommit={sha => askLog({ kind: 'commit', sha })}
                onShowBlock={block => askLog({ kind: 'block', ...block })}
              />
            ),
            history: ofFolder(
              'history',
              historyFolder,
              folder => setHistoryChoice(folder === current ? null : folder),
              historyWs ? (
                <HistoryPanel
                  key={`${historyFolder}:${historyAsked}`}
                  workspace={historyWs}
                  lastVisit={lastVisit}
                  clipboard={behaviors.clipboard}
                  historyRestore={historyRestore}
                  comparePrevious={comparePrevious}
                  historyLabels={historyLabels}
                  historyAcrossRenames={historyAcrossRenames}
                  historyGroups={historyGroups}
                  labelAsk={labelAsk}
                  onLabelAsked={() => setLabelAsk(0)}
                />
              ) : (
                loading
              ),
            ),
            log: ofFolder(
              'log',
              logFolder,
              folder => setLogChoice(folder === current ? null : folder),
              logWs ? (
                <CommitsPanel key={logFolder} workspace={logWs} ask={logAsk} clipboard={behaviors.clipboard} />
              ) : (
                loading
              ),
            ),
            find: (
              <SearchPanel
                workspace={workspace}
                across={{
                  folders: listedRoots.map(r => ({ id: r.id, name: r.name })),
                  current,
                  only: inProject(searchOnly),
                  onOnly: setSearchOnly,
                  open: (folder, target, at) => openIn(folder, target, at),
                }}
              />
            ),
            ...(Terminal && {
              terminal: ({ shown, focus }: { shown: boolean; focus: number }) => (
                <TerminalArea
                  onMounted={() => {
                    setTerminalOpened(true);
                    readCounts();
                  }}
                  onShown={shown ? readCounts : undefined}>
                  <TerminalFolderChip
                    folders={roots}
                    shown={terminalNow}
                    current={current}
                    counts={counts}
                    onShow={folder => {
                      setTerminalAsk(null);
                      setTerminalFolder(folder);
                    }}
                    onNew={newTerminal}
                  />
                  <Suspense fallback={null}>
                    {settingsNow.read && (
                      <Terminal
                        key={`${terminalNow}:${memoryKeyOf(terminalNow)}`}
                        project={terminalNow}
                        name={entity.name}
                        home={entity.id}
                        memory={memoryKeyOf(terminalNow)}
                        onReveal={target => revealIn(terminalNow, target)}
                        shown={shown}
                        focus={focus}
                        ask={terminalAsk}
                        onAsked={() => {
                          setTerminalAsk(null);
                          readCounts();
                        }}
                        {...(frameKeys && { frameKeys })}
                      />
                    )}
                  </Suspense>
                </TerminalArea>
              ),
            }),
          }}
        />
      </div>
      <QuickOpen
        workspace={workspace}
        open={quickOpen}
        onOpenChange={setQuickOpen}
        across={{
          folders: listedRoots.map(r => ({ id: r.id, name: r.name })),
          only: inProject(searchOnly),
          open: (folder, target) => openIn(folder, target),
        }}
      />
    </>
  );
};

/** The Terminal view's frame of the one-tree view: says when it first shows, and when it shows again. */
const TerminalArea = ({
  onMounted,
  onShown,
  children,
}: {
  onMounted(): void;
  /** Present while the view is on screen. */
  onShown?: () => void;
  children: ReactNode;
}): ReactElement => {
  const mounted = useRef(onMounted);
  mounted.current = onMounted;
  useEffect(() => mounted.current(), []);
  const showing = !!onShown;
  const shown = useRef(onShown);
  shown.current = onShown;
  useEffect(() => {
    if (showing) shown.current?.();
  }, [showing]);
  return (
    <div className="kit-projects-folder-part" data-folder-part="terminal">
      {children}
    </div>
  );
};
