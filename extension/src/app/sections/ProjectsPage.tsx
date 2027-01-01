/**
 * «Projects» (D29; the companion's specification §8.4): the developer's local repositories, from the backend the
 * section's composition root names (src/projects/behaviors.ts) — the companion's projects once it is connected, the
 * demo's invented ones before; in a build without the demo (seam `StandIn`, src/projects/standIn.ts) none before: the
 * list's place says where projects come from, the connection bar says the state and its action, and everything that
 * needs no companion (scratch files) is there as always. When the source changes (the demo gives way to the companion,
 * or back) the list is emptied at once and says «Loading…» until the new source answers: the state the bar shows never
 * stands over the projects of the source before. A chunk of its own, loaded when the section opens
 * (Shell.tsx), so neither the start page nor the shell carries it — and the only place of the extension's Native
 * Messaging code (§8.7: Check 12 of scripts/validate-build.sh finds this chunk by `DEVTAB_PROJECTS_CHUNK`).
 *
 * A project is one thing with parts (project-entity, D99): the registry of projects (seam `ProjectEntities`,
 * src/projects/projectEntities.ts) holds them — the companion's folders as projects of the same ids, and projects made
 * here («New project», `#/projects/new`) — and follows the companion's list; folders and projects are many to many. An
 * address is read by the registry (src/projects/projectRoute.ts): a project with folders shows one at a time
 * (project-parts §4.3, view (A)) — the one the address names after `~`, else the one chosen in it last, else its first
 * — as that folder's page while its backend is shown; any other — no folder, its folder without the companion — opens
 * the page of its parts (./../projects/ProjectPartsView.tsx), which never calls the companion. The folder and the
 * project are two things there (project-parts §4.1): the companion is called with the folder's id, the folder's view
 * memory is keyed by `folderMemoryKeyOf` (shared by every project that holds the folder, or the project's own copy when
 * its setting «Folder memory» says so — project-settings §4.11, ./../projects/useProjectSettings.ts), and the project's
 * own records and the address by the project's id. A second name, a folder's id and a `~` that does not fit lead to the
 * address that does. The list, the switcher and the palette show every project of the registry by what it has; nothing
 * is merged by folder. A project without a folder is removed at once, with «Undo»; one with folders asks which of them
 * the companion forgets too. Whether «New project» is offered is the edition's (`projectWithoutFolder`; the owner's
 * decision, not made: both editions) — the projects without a folder there open and work either way. A project's parts
 * are changed by ./../projects/useProjectParts.tsx — folders added, taken away, ordered and chosen with the folder
 * button, projects made of folders, two projects merged —, as the edition lets (`projectParts`, both editions for now).
 *
 * A project with several folders shows them one at a time (view (A), the folder button) or all in one tree (view (B),
 * ./../projects/FolderTreeWorkspace.tsx, project-folders-tree): project-settings' «Folders» — the project's own value,
 * over the section's default, over the built-in tree (seam `FolderViewSettings`, src/projects/folderViewSetting.ts) —,
 * the views the edition offers (`projectFolderTree`); the quick switch at the head of Files writes the project's own
 * value. Both views show the same folder for the address's `~<folder>` (`projects.shownFolder.<id>`): the tree's page
 * stays while the open file moves to another of its folders.
 *
 * The demo's projects are projects like any (demo-projects, D100): the demo's list goes into the registry as the
 * companion's does, each list speaking only for its own folders (the root's `standInFolders`); their marks, links,
 * names, memory and places in the recent list are kept as every project's. Only their folders are the demo's: shown
 * while no companion is connected; with one connected the projects stay — a group of their own in the list, the page of
 * their parts. «Reset the examples» in the demo's notice removes them and what they kept, and the page starts again.
 *
 * This file only puts the parts together (src/app/projects/); how an open project's parts are arranged is the seam
 * `WorkspaceLayout` the composition root names (D35: an IDE's side panel with Files and Commit, the editor in the
 * centre, History and Find in files below — src/app/projects/SidePanels.tsx). `#/projects` is the list of projects,
 * the scratch files and the trusted folders.
 *
 * Scratch files (D34; `#/projects/scratches/<id>` opens one) belong to no project. Their one list is the copy in this
 * browser (D59; ./../projects/useScratches.ts), there in every state of the connection; the sync engine keeps it in
 * step with the providers the person turned on — the disk by the companion (the default), Chrome sync — and the group
 * says how that stands. A scratch an address names that is not here yet (the companion's shortcut made it on disk) is
 * waited for while a provider is being reached. An open scratch shows neither the demo's notice nor the connection.
 * Whether the section has
 * them is the edition's (`scratches`, src/edition): without them neither the group nor a scratch's address is shown,
 * and what was kept is left as it is.
 *
 * Files opened from the system (D42; `#/projects/files/<id>` opens one, `#/projects/open/<token>` brings one that
 * waits) come from the root's `openFiles` (src/projects/openFiles/) over the same backend, only while the companion
 * offers them: the «Files» group next to «Scratches» (./../projects/FilesGroup.tsx) and the file's editor
 * (./../projects/OpenedFileView.tsx). A token is taken from the address at once (the history keeps the address without
 * it) and redeemed once (./../projects/useOpenedFiles.ts). What the page does with such a file is the edition's
 * (`openFiles`: written as the companion allows, or read only with «Copy to a scratch»).
 *
 * Whether a version from a project's local history is written into its file in one action is the edition's too
 * (`historyRestore`, D96): the History panel and the Commit view follow it. Whether a point of it is compared with the
 * previous one in one action is the edition's as well (`comparePrevious`, the edition's `historyComparePrevious`; D96,
 * supplement: both editions). Whether the person puts, renames and deletes labels in it is the edition's too
 * (`historyLabels`; D96, supplement: Pro) — the labels kept are shown in both. Whether a file's history goes on across
 * the renames the page made is the edition's too (`historyAcrossRenames`; D96, supplement: Pro) — without it the feeds
 * are asked and shown as before. So is whether the copies of one action are one entry of the project's history and the
 * marks of the companion's git operations are shown (`historyGroups`; D96, supplement: both editions). Whether the
 * person chooses a project's mark on its bar is the edition's as well (`projectMarkChoice`, not decided: both
 * editions); a mark chosen before is shown either way. Whether an open project has its list of links (project-links:
 * «Links» on its bar, the command «Project links…») is the edition's too (`projectLinkList`; the owner's decision, not
 * made: both editions); without it the lists kept are neither read nor deleted.
 *
 * An image opened from a path in the terminal (step 22; `#/projects/images/<id>`) is shown read only in the editor's
 * place (./../projects/ImageView.tsx), its bytes read over the same backend (`terminal.readImage`) and drawn by the
 * root's `images` renderer; neither the list of open files nor the demo's notice change for it.
 *
 * The section's introduction (onboarding-projects, ./../onboarding/projects/): shown by itself the first time the home
 * or a project's page opens, once; again from «Show the introduction again» at the home's head or from Settings →
 * About. Its cards are made from the page's facts (what «New project…» does here, the companion, the stand-in's card,
 * the toolbar's menu, a project's settings). Where the page needs the companion — the connection bar while it says
 * how to get one, the list's empty places — «Set up the companion» opens the companion's onboarding
 * (./../projects/SetUpCompanion.tsx).
 *
 * Keys (D38): the page offers the shell the commands it has a target for (`keys`, app/shell/sectionKeys.ts) — an open
 * scratch its actions (ScratchView.tsx), an open project its panels, quick open and changes (below and
 * EditorPane.tsx). "New scratch file" is asked for from any page (src/shortcuts/intent.ts: in the page's memory, never
 * the address): the page's language popup opens at once here, or as the section arrives.
 */
import { useProjectsOnboarding } from '../onboarding/projects/useProjectsOnboarding';
import { ONBOARDING_TEXT } from '../onboarding/text';
import { PROFILES_TEXT } from '../profiles/text';
import { AddProject } from '../projects/AddProject';
import { CommitPanel } from '../projects/CommitPanel';
import { CommitsPanel } from '../projects/CommitsPanel';
import { ConnectionBar } from '../projects/ConnectionBar';
import { EditorPane } from '../projects/EditorPane';
import { FilesGroup } from '../projects/FilesGroup';
import { FolderTreeWorkspace } from '../projects/FolderTreeWorkspace';
import { HistoryPanel } from '../projects/HistoryPanel';
import { ImageView } from '../projects/ImageView';
import { LanguagePicker } from '../projects/LanguagePicker';
import { NewProjectPage } from '../projects/NewProjectPage';
import { OpenedFileView } from '../projects/OpenedFileView';
import { ProjectBar } from '../projects/ProjectBar';
import { ProjectFolderViewSwitch } from '../projects/ProjectFolderViewSwitch';
import { ProjectLinksPopover } from '../projects/ProjectLinksPopover';
import { HiddenProjects, LoadingProjects, NoCompanionProjects, ProjectList } from '../projects/ProjectList';
import { editorProfilePart, projectPartHandlers } from '../projects/projectPartHandlers';
import { ProjectPartsView } from '../projects/ProjectPartsView';
import { ProjectTree } from '../projects/ProjectTree';
import { QuickOpen } from '../projects/QuickOpen';
import { ScratchAt } from '../projects/ScratchAt';
import { ScratchGroup } from '../projects/ScratchGroup';
import { SearchPanel } from '../projects/SearchPanel';
import { SetUpCompanion } from '../projects/SetUpCompanion';
import { TEXT, printable, scratchRefusal } from '../projects/text';
import { TrustedFolders } from '../projects/TrustedFolders';
import { UnsavedList } from '../projects/UnsavedList';
import { useCompanionReach, useOwnProjects, useStandInFoldersRecord } from '../projects/useCompanionReach';
import { useFolderView } from '../projects/useFolderView';
import { useLastVisit } from '../projects/useLastVisit';
import { useOpenedFiles } from '../projects/useOpenedFiles';
import { useProjectEntities } from '../projects/useProjectEntities';
import { useProjectFrame } from '../projects/useProjectFrame';
import { useProjectMarks } from '../projects/useProjectMarks';
import {
  forgetFolder,
  forgetProject,
  useMemoryRead,
  useProjectKeep,
  useRecentProjects,
  useUnsavedProjects,
} from '../projects/useProjectMemory';
import { useProjectParts } from '../projects/useProjectParts';
import { useFolderMemoryKey, useOpenProjectWhere } from '../projects/useProjectSettings';
import { useScratches } from '../projects/useScratches';
import { useWorkspace } from '../projects/useWorkspace';
import { go, replaceRoute, routeHash } from '../route';
import { hintOf, useOffer } from '../shell/sectionKeys';
import { createDebug } from '@extension/logger';
import { awaitsProfile, companionShown } from '@src/projects/backend';
import { projectsBehaviors } from '@src/projects/behaviors';
import { LOST, companionHides, fullListNow } from '@src/projects/companionReach';
import { offeredFolderViews } from '@src/projects/projectFolderView';
import { projectFromOpenTabsTidy } from '@src/projects/projectFromOpenTabs/tabs';
import { projectEntitySnapshot, restoreProjectEntitySnapshot } from '@src/projects/projectRecords';
import { resolveProjectRoute, revealRoute, shownProjectEntities } from '@src/projects/projectRoute';
import { createUnsavedEdits } from '@src/projects/unsaved';
import { onAsk, take } from '@src/shortcuts/intent';
import { toolbarButton } from '@src/toolbar';
import { Button } from '@workspace/ui/button';
import { CircleHelpIcon, PlusIcon } from 'lucide-react';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BranchComparison } from '../projects/BranchMenu';
import type { LogAsk, LogRequest } from '../projects/CommitsPanel';
import type { NewProjectNotes } from '../projects/NewProjectPage';
import type { ProjectListEntry, ProjectListRow } from '../projects/ProjectList';
import type { ProjectPartsViewProps } from '../projects/ProjectPartsView';
import type { SwitcherProject } from '../projects/ProjectSwitcher';
import type { ProjectFrameProps } from '../projects/useProjectFrame';
import type { WorkspaceEntity } from '../projects/useWorkspace';
import type { Route } from '../route';
import type { SectionKeys } from '../shell/sectionKeys';
import type { OpenFilesEdition } from '@src/edition/edition';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { ConnectionStatus, ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PanelView } from '@src/projects/layout';
import type { OpenedAt } from '@src/projects/openFiles/files';
import type { ProjectFolderView } from '@src/projects/projectFolderView';
import type { ProjectEntitySnapshot, ProjectEntitySnapshotDeps } from '@src/projects/projectRecords';
import type { ProjectRouteView, ShownProjectEntity } from '@src/projects/projectRoute';
import type { ProjectSummary, TrustedLocation } from '@src/projects/types';
import type { UnsavedEdits } from '@src/projects/unsaved';
import type { FrameKeys } from '@src/shared/keys';
import type { ReactElement } from 'react';

/** The marker by which Check 12 of scripts/validate-build.sh finds this chunk in the build. */
export const DEVTAB_PROJECTS_CHUNK = 'DEVTAB_PROJECTS_CHUNK';

export interface ProjectsPageProps {
  route: Route;
  behaviors: ProjectsBehaviors;
  frameKeys?: FrameKeys;
  /** Whether the edition in force has scratch files (D34); they are where this is not said. */
  scratches?: boolean;
  /** What the edition in force does with a file opened from the system (D42); `edit` where this is not said. */
  openFiles?: OpenFilesEdition;
  /** Whether the edition in force restores from a project's local history (D96); it does where this is not said. */
  historyRestore?: boolean;
  /**
   * Whether the edition in force compares a history point with the previous one (D96, supplement); it does where this
   * is not said.
   */
  comparePrevious?: boolean;
  /**
   * Whether the edition in force puts, renames and deletes labels of a project's history (D96, supplement); it does
   * where this is not said. The labels kept are shown either way.
   */
  historyLabels?: boolean;
  /**
   * Whether the edition in force follows a file's history across the renames the page made (D96, supplement); it does
   * where this is not said, as in Pro.
   */
  historyAcrossRenames?: boolean;
  /**
   * Whether the edition in force folds the copies of one action into one entry of a project's history and shows the
   * marks of the companion's git operations (D96, supplement: both editions); it does where this is not said.
   */
  historyGroups?: boolean;
  /**
   * Whether the edition in force lets the person choose a project's mark (not decided: both editions); it does where
   * this is not said. A mark chosen before is shown either way.
   */
  projectMarkChoice?: boolean;
  /** Whether the edition in force has a project's list of links (project-links); it does where this is not said. */
  projectLinkList?: boolean;
  /**
   * Whether the edition in force makes projects without a folder (project-entity: «New project»); it does where this is
   * not said. Those there are open and work either way.
   */
  projectWithoutFolder?: boolean;
  /**
   * Whether the edition in force makes a new project from what is open (project-from-open-tabs: «Start from» on the
   * page «New project»); it does where this is not said. Without it the page asks for the name alone.
   */
  projectFromOpenTabs?: boolean;
  /**
   * Whether the edition in force lets the person change a project's parts (project-parts: folders added and taken
   * away, projects made of folders, merged); it does where this is not said. What was added or merged works either way.
   */
  projectParts?: boolean;
  /**
   * Whether the edition in force gives a project settings of its own (project-settings: «Project settings…»); it does
   * where this is not said. Without it the choices are inactive; what was chosen works either way.
   */
  projectOwnSettings?: boolean;
  /**
   * Whether the edition in force keeps a project's tabs in a tab group (project-tab-group); it does where this is not
   * said. Without it a project's «Tab group» and «Fold the others» are inactive.
   */
  projectTabGroup?: boolean;
  /**
   * Whether the edition in force shows a project's folders in one tree (project-folders-tree, view (B)); it does where
   * this is not said. Without it a project set to the tree shows one folder at a time, and its setting stays.
   */
  projectFolderTree?: boolean;
  /** The user's shortcuts as the section gets them (the shell's); absent: no keys. */
  keys?: SectionKeys;
  /** The editor's settings (the shell's composition root, D39); absent: the editors keep their own defaults. */
  editorSettings?: EditorSettingsBehaviors;
}

/** The command that opens the language popup for a new scratch (src/shortcuts/actions.ts). */
const NEW_SCRATCH = 'scratch:new';

interface Lists {
  projects: ProjectSummary[];
  locations: TrustedLocation[];
  /** Whether the backend lists trusted folders (a companion of this stage does not). */
  folders: boolean;
}

/** Whose data stands behind the page's lists: the demo's, the companion's, or nobody's (`data-backend`). */
type Source = 'demo' | 'companion' | 'none';

/** How long the section's backend waits for the edits left with it to be written. */
const LEAVE_MS = 10_000;

/** No projects listed yet: one empty list, the same every render. */
const NO_PROJECTS: readonly ProjectSummary[] = [];
const NO_HIDDEN: ReadonlySet<string> = new Set();

const debug = createDebug('extension:projects');

const sourceOf = (backend: ProjectBackend): Source =>
  backend.capabilities().demo ? 'demo' : companionShown(backend.status()) ? 'companion' : 'none';

const Workspace = ({
  backend,
  entity,
  project,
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
  memory,
  viewSwitch,
  revealAsked,
  onRevealTaken,
}: {
  backend: ProjectBackend;
  /**
   * The project of the registry (project-parts §4.1): its own records — links, recent, Reopen, the tab's title, the
   * editor profile — and the address are by its id; `folder` — the folder in the address, when it has several.
   */
  entity: WorkspaceEntity;
  /** The folder shown, as the backend lists it: every call of the companion names its id. */
  project: ProjectSummary;
  path: string | undefined;
  locations: readonly TrustedLocation[];
  behaviors: ProjectsBehaviors;
  unsaved: UnsavedEdits;
  frameKeys?: FrameKeys;
  keys?: SectionKeys;
  editorSettings?: EditorSettingsBehaviors;
  /** Whether the edition in force restores from the history (D96). */
  historyRestore: boolean;
  /** Whether the edition in force compares a history point with the previous one (D96, supplement). */
  comparePrevious: boolean;
  /** Whether the edition in force puts, renames and deletes labels of the history (D96, supplement). */
  historyLabels: boolean;
  /** Whether the edition in force follows a file's history across the page's renames (D96, supplement). */
  historyAcrossRenames: boolean;
  /** Whether the edition in force folds the groups of copies and shows the marks of git operations (D96, supplement). */
  historyGroups: boolean;
  /** Bumped when the connection comes back: everything is read again. */
  generation: number;
  onProjectChanged(): void;
  /** Where the caret goes in a file of this project just opened from the system (taken once). */
  takeAt?(path: string): OpenedAt | null;
  /** What every project's page has (./../projects/useProjectFrame.tsx). */
  frameProps: ProjectFrameProps;
  /**
   * The key of the folder's view memory (`folderMemoryKeyOf`, project-parts §4.1): shared by every project that holds
   * the folder, or this project's own copy (project-settings §4.11).
   */
  memory: string;
  /**
   * The quick switch to all the folders in one tree (project-folders-tree §4.1), at the head of Files, for a project
   * with several folders; absent: none.
   */
  viewSwitch?: { onView(view: ProjectFolderView): void; notSaved: boolean };
  /** D102: a path of this folder the address asked to show (`?reveal=`), each time `n` grows; taken once. */
  revealAsked?: { path: string; n: number } | null;
  onRevealTaken?: () => void;
}): ReactElement => {
  // The bar, the switcher, the links and Reopen: what every project's page has.
  const frame = useProjectFrame(frameProps);
  // What the folder's parts keep between visits (specs/project-switching.md) — the demo's projects' too
  // (demo-projects). The recent list is the frame's, by the project. The key of the folder's view memory is the
  // resolver's (project-parts §4.1): shared by every project that holds the folder, or the project's own copy by its
  // setting (project-settings §4.11).
  const view = memory;
  const viewed = useMemo(() => ({ id: view, name: entity.name }), [view, entity.name]);
  const keep = useProjectKeep(behaviors.memory, viewed, undefined);
  const workspace = useWorkspace(backend, project, path, onProjectChanged, generation, takeAt, keep, entity);
  // The project's terminal (specs/project-panels.md): where the root gives one, for the companion's projects only.
  const Terminal = backend.capabilities().demo ? undefined : behaviors.terminalPanel;
  // When the person last left this project: the history's «Since your last visit» (§7.5) — the demo's own fixed time
  // for its projects, whose history it invents from the page's opening (demo-projects §4.5).
  const lastVisit = useLastVisit(behaviors.lastSeen, view, backend.capabilities().demo);
  const [quickOpen, setQuickOpen] = useState(false);
  // A panel's view asked for from a part (a search started, a file's history asked for).
  const [reveal, setReveal] = useState<{ view: PanelView; n: number } | null>(null);
  const ask = (view: PanelView): void => setReveal(r => ({ view, n: (r?.n ?? 0) + 1 }));
  // D102, «Show in Projects» from the terminal — the address's (`?reveal=`, via the section) or this folder's terminal's
  // (`terminal/reveal`): the Files view shows, the tree opens the path's folders and marks its row.
  const [treeReveal, setTreeReveal] = useState<{ path: string; n: number } | null>(null);
  const revealInTree = (path: string): void => {
    setTreeReveal(r => ({ path, n: (r?.n ?? 0) + 1 }));
    ask('files');
  };
  const revealAskedN = revealAsked?.n;
  useEffect(() => {
    if (!revealAsked) return;
    revealInTree(revealAsked.path);
    onRevealTaken?.();
    // Asked by `n`, once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealAskedN]);
  // A view's key pressed: it shows and takes the keyboard, or hides when it has it (as an IDE's tool window keys do).
  const [activate, setActivate] = useState<{ view: PanelView; n: number } | null>(null);
  const toggle = (view: PanelView) => () => setActivate(a => ({ view, n: (a?.n ?? 0) + 1 }));
  // «Put label…» given, until the History panel takes it: the panel shows and acts on it once.
  const [labelAsk, setLabelAsk] = useState(0);
  // The project's links (project-links): the command «Project links…» opens the list. They are the project's, not the
  // folder's (project-parts §4.1).
  const links = frame.links;
  const owner = useMemo(() => ({ id: entity.id, name: entity.name }), [entity.id, entity.name]);
  const [linksAsked, setLinksAsked] = useState(0);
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
      ask('history');
    },
    ...(links && { 'projects:links': () => setLinksAsked(n => n + 1) }),
    ...(viewSwitch && { 'projects:folder-view': () => viewSwitch.onView('tree') }),
  });
  const viewKeys: Record<PanelView, string> = {
    files: 'projects:files',
    commit: 'projects:commit',
    history: 'projects:history',
    log: 'projects:log',
    find: 'projects:find',
    terminal: 'projects:terminal',
  };
  // What the Commits view is asked to show (D71): a commit the blame named, the commits of a path, a block's history,
  // a branch against the current one (the branches menu, D73).
  const [logAsk, setLogAsk] = useState<LogAsk | null>(null);
  const askLog = (next: LogRequest): void => {
    setLogAsk(a => ({ ...next, n: (a?.n ?? 0) + 1 }));
    ask('log');
  };
  // Asking for a file's history shows the file's, whatever the history showed before.
  const [historyAsked, setHistoryAsked] = useState(0);
  const Layout = behaviors.layout;
  return (
    <>
      <ProjectBar
        workspace={workspace}
        locations={locations}
        onGoToFile={() => setQuickOpen(true)}
        onFindInFiles={() => ask('find')}
        onClassChanged={onProjectChanged}
        goToFileHint={hintOf(keys, 'projects:go-to-file', TEXT.goToFile)}
        findHint={hintOf(keys, 'projects:find', TEXT.searchLabel)}
        {...frame.bar}
        {...(workspace.can('git.changes') && {
          onCompareBranch: (comparison: BranchComparison) => askLog({ kind: 'branches', ...comparison }),
        })}
        projectLinks={
          links ? (
            <ProjectLinksPopover
              project={owner}
              store={links.store}
              links={links.list}
              askAt={frame.askAt}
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
      {/* While an action of git runs (D77) the project's parts are dimmed and take no edit; reading and scrolling go on. */}
      <div
        className="kit-projects-git-frame"
        data-git-busy={workspace.activity.running ? '' : undefined}
        aria-busy={workspace.activity.running ? true : undefined}>
        <Layout
          memory={behaviors.layoutMemory}
          project={view}
          {...(behaviors.tilesMemory && { tilesMemory: behaviors.tilesMemory })}
          changes={workspace.status ? workspace.status.files.length : null}
          reveal={reveal}
          activate={activate}
          hintOf={(view, title) => hintOf(keys, viewKeys[view], title)}
          parts={{
            files: (
              <>
                {viewSwitch && (
                  <ProjectFolderViewSwitch view="one" onChoose={viewSwitch.onView} notSaved={viewSwitch.notSaved} />
                )}
                <ProjectTree
                  workspace={workspace}
                  {...(treeReveal && { reveal: treeReveal })}
                  clipboard={behaviors.clipboard}
                  onShowHistory={target => {
                    workspace.open(target);
                    setHistoryAsked(n => n + 1);
                    ask('history');
                  }}
                  {...(workspace.can('git.log') && {
                    onShowCommits: (target: string) => askLog({ kind: 'path', path: target }),
                  })}
                />
              </>
            ),
            commit: <CommitPanel workspace={workspace} keys={keys} historyRestore={historyRestore} />,
            editor: (
              <EditorPane
                workspace={workspace}
                frameKeys={frameKeys}
                keys={keys}
                editorSettings={editorSettings}
                autosaveDelayMs={behaviors.autosaveDelayMs}
                fileSaver={behaviors.fileSaver}
                unsaved={unsaved}
                clipboard={behaviors.clipboard}
                navigation={behaviors.navigation}
                onShowHistory={() => {
                  setHistoryAsked(n => n + 1);
                  ask('history');
                }}
                onShowCommit={sha => askLog({ kind: 'commit', sha })}
                onShowBlock={block => askLog({ kind: 'block', ...block })}
              />
            ),
            history: (
              <HistoryPanel
                key={historyAsked}
                workspace={workspace}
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
            ),
            log: <CommitsPanel workspace={workspace} ask={logAsk} clipboard={behaviors.clipboard} />,
            find: <SearchPanel workspace={workspace} />,
            ...(Terminal && {
              terminal: ({ shown, focus }: { shown: boolean; focus: number }) => (
                <Suspense fallback={null}>
                  <Terminal
                    project={project.id}
                    name={entity.name}
                    home={entity.id}
                    memory={view}
                    shown={shown}
                    focus={focus}
                    onReveal={revealInTree}
                    {...(frameKeys && { frameKeys })}
                  />
                </Suspense>
              ),
            }),
          }}
        />
      </div>
      <QuickOpen workspace={workspace} open={quickOpen} onOpenChange={setQuickOpen} />
    </>
  );
};

/** A project's page without its folder's parts (./../projects/ProjectPartsView.tsx), with what every page has. */
const PartsPage = ({
  frameProps,
  ...props
}: Omit<ProjectPartsViewProps, 'frame'> & { frameProps: ProjectFrameProps }): ReactElement => (
  <ProjectPartsView {...props} frame={useProjectFrame(frameProps)} />
);

/**
 * Which backend shows a folder, and whether it is the one shown now (demo-projects §4.1): the stand-in's folders the
 * demo, every other the companion.
 */
interface FolderSources {
  /** Whether the folder is the stand-in's (the demo's). */
  standIn(folder: string): boolean;
  /** Whether the backend shown now shows it. */
  shown(folder: string): boolean;
}

/** The switcher's projects: each with the paths of its folders the backend shows now. */
const switcherProjectsOf = (
  shown: readonly ShownProjectEntity[],
  folders: ReadonlyMap<string, ProjectSummary>,
  sources: FolderSources,
  standInLine: string | null,
): SwitcherProject[] =>
  shown.map(entity => {
    const first = entity.folders[0];
    const seen = !!first && sources.shown(first.id);
    const listed = seen ? entity.folders.flatMap(f => (sources.shown(f.id) ? (folders.get(f.id) ?? []) : [])) : [];
    const record = seen ? folders.get(first.id) : undefined;
    const waiting = !!first && !seen && sources.standIn(first.id) && standInLine !== null;
    return {
      id: entity.id,
      name: entity.name,
      paths: listed.map(f => f.displayPath),
      folders: entity.folders.length,
      readOnly: record ? record.class !== 'mine' : false,
      ...(waiting && { standIn: standInLine }),
    };
  });

/**
 * The list's rows: a project whose first folder is shown by its folder's record; a stand-in's project while the
 * companion is connected in a group of its own; the others by what they have.
 */
const listRowsOf = (
  shown: readonly ShownProjectEntity[],
  folders: ReadonlyMap<string, ProjectSummary>,
  sources: FolderSources,
): {
  projects: ProjectListRow[];
  offline: ProjectListEntry[];
  standIn: ProjectListEntry[];
  withoutFolder: ProjectListEntry[];
} => {
  const rows = {
    projects: [] as ProjectListRow[],
    offline: [] as ProjectListEntry[],
    standIn: [] as ProjectListEntry[],
    withoutFolder: [] as ProjectListEntry[],
  };
  for (const entity of shown) {
    const first = entity.folders[0];
    const folder = first && sources.shown(first.id) ? folders.get(first.id) : undefined;
    const entry = { id: entity.id, name: entity.name, folders: entity.folders.length };
    if (folder)
      rows.projects.push({ ...folder, id: entity.id, name: entity.name, moreFolders: entity.folders.length - 1 });
    else if (!first) rows.withoutFolder.push(entry);
    else (sources.standIn(first.id) ? rows.standIn : rows.offline).push(entry);
  }
  return rows;
};

/** Tokens taken from the address, kept in the page's memory until they are claimed (never in the address again). */
const useArrivals = (token: string | undefined): { take(): string[]; n: number } => {
  const kept = useRef<string[]>([]);
  const [n, setN] = useState(0);
  // Before the page paints: the address loses the token, and the history keeps the address without it.
  useLayoutEffect(() => {
    if (!token) return;
    kept.current.push(token);
    location.replace(routeHash({ section: 'projects' }));
    setN(c => c + 1);
  }, [token]);
  return useMemo(
    () => ({
      n,
      take: () => kept.current.splice(0),
    }),
    [n],
  );
};

export const ProjectsPage = ({
  route,
  behaviors,
  frameKeys,
  scratches = true,
  openFiles = 'edit',
  historyRestore = true,
  comparePrevious = true,
  historyLabels = true,
  historyAcrossRenames = true,
  historyGroups = true,
  projectMarkChoice = true,
  projectLinkList = true,
  projectWithoutFolder = true,
  projectFromOpenTabs = true,
  projectParts = true,
  projectOwnSettings = true,
  projectTabGroup = true,
  projectFolderTree = true,
  keys,
  editorSettings,
}: ProjectsPageProps): ReactElement | null => {
  const arrivals = useArrivals(route.open);
  const [own] = useState(() => createUnsavedEdits());
  const unsaved = behaviors.unsaved ?? own;
  // One backend for the page's life in the section, over the worker's one connection (its own port of chrome.runtime
  // to the service worker, src/projects/relayConnection.ts); let go when the section closes.
  // Made in an effect, not during render: what the effect's cleanup disposed is never used again.
  const [backend, setBackend] = useState<ProjectBackend | null>(null);
  useEffect(() => {
    const made = behaviors.backend();
    setBackend(made);
    return () => {
      // The editors left with the section still write through it: let go once they have (their cleanups come after).
      setTimeout(() => {
        const end = setTimeout(() => made.dispose(), LEAVE_MS);
        void unsaved.ready().then(() => {
          clearTimeout(end);
          made.dispose();
        });
      });
    };
  }, [behaviors, unsaved]);
  return backend ? (
    <Projects
      route={route}
      behaviors={behaviors}
      frameKeys={frameKeys}
      scratches={scratches}
      openFiles={openFiles}
      historyRestore={historyRestore}
      comparePrevious={comparePrevious}
      historyLabels={historyLabels}
      historyAcrossRenames={historyAcrossRenames}
      historyGroups={historyGroups}
      projectMarkChoice={projectMarkChoice}
      projectLinkList={projectLinkList}
      projectWithoutFolder={projectWithoutFolder}
      projectFromOpenTabs={projectFromOpenTabs}
      projectParts={projectParts}
      projectOwnSettings={projectOwnSettings}
      projectTabGroup={projectTabGroup}
      projectFolderTree={projectFolderTree}
      keys={keys}
      editorSettings={editorSettings}
      backend={backend}
      unsaved={unsaved}
      arrivals={arrivals}
    />
  ) : null;
};

const Projects = ({
  route,
  behaviors,
  frameKeys,
  scratches,
  openFiles = 'edit',
  historyRestore = true,
  comparePrevious = true,
  historyLabels = true,
  historyAcrossRenames = true,
  historyGroups = true,
  projectMarkChoice = true,
  projectLinkList = true,
  projectWithoutFolder = true,
  projectFromOpenTabs = true,
  projectParts = true,
  projectOwnSettings = true,
  projectTabGroup = true,
  projectFolderTree = true,
  keys,
  editorSettings,
  backend,
  unsaved,
  arrivals,
}: ProjectsPageProps & {
  backend: ProjectBackend;
  unsaved: UnsavedEdits;
  arrivals: { take(): string[]; n: number };
}): ReactElement => {
  const [status, setStatus] = useState<ConnectionStatus>(() => backend.status());
  // Whether the connection gave its first answer: until then a project with folders waits rather than show offline.
  const [answered, setAnswered] = useState(false);
  const [lists, setLists] = useState<Lists | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // Which backend the lists came from and how often the connection came back: a change reads everything again.
  const demo = backend.capabilities().demo;
  // Whether anything stands behind the page's projects now: the demo, or the companion connected (or stopped while the
  // page was connected: it holds on to what it showed). Without the demo, nothing does before the companion is
  // connected — nothing is asked for and no project is shown.
  const listed = demo || companionShown(status);
  const [generation, setGeneration] = useState(0);
  // The source the lists are asked of, and the count of the askings an answer still belongs to: the source changed
  // (the demo gave way to the companion, or back) or the connection came back — an answer asked before is dropped.
  const asked = useRef<{ source: Source; n: number }>({ source: sourceOf(backend), n: 0 });

  const reload = useCallback(() => {
    const folders = backend.capabilities().methods.includes('locations.list');
    const mine = asked.current.n;
    Promise.all([backend.call('projects.list', {}), folders ? backend.call('locations.list', {}) : []]).then(
      ([projects, locations]) => {
        if (asked.current.n !== mine) return;
        setFailed(null);
        setLists({ projects, locations, folders });
      },
      (e: unknown) => {
        if (asked.current.n !== mine) return;
        setFailed(e instanceof Error ? e.message : String(e));
      },
    );
  }, [backend]);

  useEffect(() => {
    let previous = backend.status().state;
    const undo = backend.onState(() => {
      const next = backend.status();
      setStatus(next);
      // Back from a lost port or a restarted server, or now connected: read everything again.
      const connected = next.state === 'ready' || next.state === 'ready-empty' || next.state === 'not-initialised';
      const again = connected && previous !== next.state;
      // Another source: its lists are not the ones shown — nothing is shown («Loading…») until it answers, never the
      // projects of the source before (the demo's for a moment after the companion's `hello`). The connection back
      // with the same companion keeps what is shown (D51: an open project and its unsaved edits stay) and only drops
      // the answers asked of the connection before.
      const source = sourceOf(backend);
      if (source !== asked.current.source) {
        asked.current = { source, n: asked.current.n + 1 };
        setLists(null);
        setFailed(null);
      } else if (again) {
        asked.current = { source, n: asked.current.n + 1 };
      }
      if (again) {
        setGeneration(g => g + 1);
      }
      previous = next.state;
    });
    void backend.connect().then(
      () => {
        setStatus(backend.status());
        setAnswered(true);
      },
      () => setAnswered(true),
    );
    return undo;
  }, [backend]);

  // Not while the page holds on to a companion that stopped: there is nothing to read, and what is shown stays.
  useEffect(() => {
    if (status.connecting || !listed || status.held) return;
    reload();
  }, [reload, demo, generation, status.connecting, listed, status.held]);

  // A project added or removed, a class or a trusted folder changed — here or in the terminal: the lists again.
  useEffect(
    () =>
      backend.subscribe(null, event => {
        if (event.name === 'projects.changed') reload();
      }),
    [backend, reload, demo],
  );

  // Files opened from the system (D42): the list, and the files that arrive — each in the project the folder's rule
  // gives (project-parts §4.10), as the registry says when the file arrives.
  const placeOfFolder = useRef<(folder: string) => { project: string; folder?: string }>(folder => ({
    project: folder,
  }));
  const opened = useOpenedFiles({
    backend,
    status,
    generation,
    demo,
    behaviors: behaviors.openFiles,
    arrivals,
    placeOfFolder: folder => placeOfFolder.current(folder),
  });

  // The recent projects (the switcher's first rows).
  const recent = useRecentProjects(behaviors.recent);
  // project-from-open-tabs §4.5: a page «New project» closed before it gave `tabs` back left its entry; once a section.
  const tidyPage = behaviors.fromOpenTabs?.page;
  useEffect(() => {
    if (tidyPage) void projectFromOpenTabsTidy({ browser: tidyPage.browser, warn: tidyPage.warn });
  }, [tidyPage]);
  // What a project just made with what is open left to say on its page, until another project is shown.
  const [created, setCreated] = useState<{ project: string; notes: NewProjectNotes } | null>(null);
  // The folders the stand-in shows (demo-projects §4.1): the root's `standInFolders`; without them (a host or a test
  // with a demo backend and no stand-in) the ones the demo lists now.
  const standInFolders = behaviors.standInFolders;
  const backendList = listed && lists ? lists.projects : null;
  const isStandIn = useMemo(() => {
    if (standInFolders) return (folder: string) => standInFolders.has(folder);
    const demoListed = new Set(demo && lists ? lists.projects.map(p => p.id) : []);
    return (folder: string) => demoListed.has(folder);
  }, [standInFolders, demo, lists]);
  // The registry (project-entity §8.3; demo-projects §4.2): read, seeded the first time, in step with each list the
  // page may trust — the companion's whole list (connected and settled, not held, not before its first project:
  // `ready` or `ready-empty`, projects-offline-hide) for its own folders, or the demo's while it is shown for the
  // stand-in's — and swept once a page.
  const trusted = lists && (demo || (listed && fullListNow(status))) ? lists.projects : null;
  const speaksFor = useMemo(() => (demo ? isStandIn : (folder: string) => !isStandIn(folder)), [demo, isStandIn]);
  const registry = useProjectEntities(behaviors, trusted, speaksFor);
  const shown = useMemo(
    () =>
      shownProjectEntities({
        registry: registry.registry,
        listed: backendList,
        recent,
        standInListed: demo,
        detached: registry.detached,
      }),
    [registry.registry, backendList, recent, demo, registry.detached],
  );
  const kept = useMemo(() => new Set((registry.registry ?? []).map(p => p.id)), [registry.registry]);
  // The folder each project with several folders showed last (project-parts §4.3), read when its address names none.
  const shownFolders = behaviors.shownFolders;
  const [chosenFolders, setChosenFolders] = useState<ReadonlyMap<string, string | null>>(new Map());
  const routedId = route.project;
  const routedEntity = shown.find(p => p.id === routedId);
  const wantsChosen =
    !!routedEntity &&
    routedEntity.folders.length > 1 &&
    !routedEntity.folders.some(f => f.id === route.folder) &&
    !chosenFolders.has(routedEntity.id);
  useEffect(() => {
    if (!wantsChosen || !routedId) return;
    let live = true;
    void (shownFolders?.get(routedId) ?? Promise.resolve(null)).then(
      folder => live && setChosenFolders(now => new Map(now).set(routedId, folder)),
    );
    return () => {
      live = false;
    };
  }, [wantsChosen, routedId, shownFolders]);
  // The project this tab showed last: a folder's address opens it when it holds the folder (project-parts §4.10).
  const here = useRef<string | undefined>(undefined);
  // D102, «Show in Projects» from the terminal (`#/projects/<folder>?reveal=<path>[&home=<project>]`): the page waits
  // for the registry, takes it off the address at once (as a token) for the project that shows it, and keeps the path
  // until that folder's page shows — then its tree shows it. The person going elsewhere first drops it: no tab is
  // moved by a late answer.
  const routedReveal =
    route.reveal && route.project
      ? { folder: route.project, path: route.reveal.path, ...(route.reveal.home && { home: route.reveal.home }) }
      : null;
  const routedRevealKey = routedReveal ? JSON.stringify(routedReveal) : null;
  const pendingReveal = useRef<{ folder: string; path: string } | null>(null);
  const [revealAsk, setRevealAsk] = useState<{ folder: string; path: string; n: number } | null>(null);
  const resolved = resolveProjectRoute({
    project: route.project,
    ...(route.folder && { folder: route.folder }),
    chosen: project => chosenFolders.get(project),
    ...(behaviors.entities && { alias: behaviors.entities.resolve }),
    detached: registry.detached,
    ...(here.current && { here: here.current }),
    newProject: route.newProject === true,
    entities: shown,
    registryRead: registry.read,
    backend: demo ? 'demo' : companionShown(status) ? 'companion' : 'none',
    connecting: !answered && status.connecting,
    listed: backendList,
    recent,
    standIn: isStandIn,
  });
  const view: ProjectRouteView = routedReveal ? { show: 'wait' } : resolved;
  useLayoutEffect(() => {
    if (!routedReveal || !registry.read) return;
    pendingReveal.current = { folder: routedReveal.folder, path: routedReveal.path };
    replaceRoute(routeHash({ section: 'projects', ...revealRoute(shown, routedReveal.folder, routedReveal.home) }));
    // Once per address asked, the registry read; the projects as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routedRevealKey, registry.read]);
  // The project opens once what its folder kept is read (chrome.storage.local answers before the backend's list does),
  // by the key of the folder's view memory (project-parts §4.1): shared, or the project's own (project-settings §4.11)
  // — known once its settings are read, and its own copy made.
  const memoryKey = useFolderMemoryKey(
    behaviors,
    view.show === 'folder' ? view.entity.id : undefined,
    view.show === 'folder' ? view.folder.id : undefined,
  );
  const memoryRead = useMemoryRead(behaviors.memory, memoryKey);
  // How a project with several folders shows them (project-folders-tree §4.1): project-settings' «Folders», the views
  // the edition offers; read before the page shows the project, so the view does not change under the person.
  const severalFolders = view.show === 'folder' && view.entity.folders.length > 1 ? view.entity : null;
  const folderViewNow = useFolderView(
    severalFolders ? behaviors.folderViews : undefined,
    severalFolders?.id,
    offeredFolderViews(projectFolderTree),
  );
  const treeView = !!severalFolders && folderViewNow.view === 'tree';
  // The one-tree view stays while the open file moves to another of its folders: that folder's memory is its root's.
  const treeShown = useRef<string | null>(null);
  const folderView =
    view.show === 'folder' &&
    folderViewNow.ready &&
    ((memoryKey !== undefined && memoryRead) || (treeView && treeShown.current === view.entity.id))
      ? view
      : null;
  useEffect(() => {
    treeShown.current = treeView && folderView ? folderView.entity.id : null;
  });
  // The project the folder's page is of: one object while it shows the same folder of the same project.
  const viewEntityId = folderView?.entity.id;
  const viewEntityName = folderView?.entity.name;
  const viewFolderId = folderView?.folder.id;
  const viewFolders = folderView?.entity.folders.length ?? 0;
  const workspaceEntity = useMemo<WorkspaceEntity | null>(
    () =>
      viewEntityId !== undefined && viewEntityName !== undefined
        ? { id: viewEntityId, name: viewEntityName, ...(viewFolders > 1 && viewFolderId && { folder: viewFolderId }) }
        : null,
    [viewEntityId, viewEntityName, viewFolderId, viewFolders],
  );
  const partsView = view.show === 'parts' ? view : null;
  const shownEntity = folderView?.entity ?? partsView?.entity;
  // The folder a project's page shows: the folder's page's, or the one its parts page would show.
  const shownFolder = folderView?.folder.id ?? partsView?.folder;
  useEffect(() => {
    if (shownEntity) here.current = shownEntity.id;
  }, [shownEntity]);
  // D102: the path waits for its folder's page; anywhere else (the person went there, it cannot be shown) drops it.
  const viewShow = view.show;
  const folderViewId = folderView?.folder.id;
  // The folder a page on its way shows: its memory being read, the companion connecting or listing it.
  const comingFolder =
    view.show === 'folder'
      ? view.folder.id
      : view.show === 'parts' && view.folders !== 'none'
        ? view.folder
        : undefined;
  useEffect(() => {
    const pending = pendingReveal.current;
    if (!pending || routedRevealKey || viewShow === 'wait' || viewShow === 'redirect') return;
    if (folderViewId === pending.folder) {
      pendingReveal.current = null;
      setRevealAsk(r => ({ folder: pending.folder, path: pending.path, n: (r?.n ?? 0) + 1 }));
      return;
    }
    if (comingFolder === pending.folder) return;
    pendingReveal.current = null;
  }, [routedRevealKey, viewShow, folderViewId, comingFolder]);
  // What a project with several folders shows is the one chosen in it last (project-parts §4.3).
  useEffect(() => {
    if (!shownEntity || !shownFolder || shownEntity.folders.length < 2) return;
    if (chosenFolders.get(shownEntity.id) === shownFolder) return;
    setChosenFolders(now => new Map(now).set(shownEntity.id, shownFolder));
    void shownFolders?.set(shownEntity.id, shownFolder);
  }, [shownEntity, shownFolder, chosenFolders, shownFolders]);
  // A project without a folder has no path in its address; another address stands in for this one where the registry
  // says so (a second name, a folder's id, a folder the project does not hold) — the folder and the path kept.
  const strip = partsView?.folders === 'none' && route.path ? partsView.entity.id : null;
  const redirect = view.show === 'redirect' ? view : null;
  const redirectTo = redirect
    ? routeHash({
        section: 'projects',
        project: redirect.project,
        ...(redirect.folder && { folder: redirect.folder }),
        ...(route.path && { path: route.path }),
      })
    : null;
  useLayoutEffect(() => {
    if (strip) replaceRoute(routeHash({ section: 'projects', project: strip }));
    else if (redirectTo) replaceRoute(redirectTo);
  }, [strip, redirectTo]);
  // The marks of the projects: the list's rows, the switcher's, the open project's bar.
  const marks = useProjectMarks(behaviors.projectMarks, shown);
  // The folders with edits not written yet: a project has them when one of its folders has (the switcher's dot).
  const unsavedFolders = useUnsavedProjects(unsaved);
  const unsavedProjects = useMemo(
    () =>
      new Set(
        shown.filter(p => unsavedFolders.has(p.id) || p.folders.some(f => unsavedFolders.has(f.id))).map(p => p.id),
      ),
    [shown, unsavedFolders],
  );
  // The terminals of a project's row: over its folders (project-parts §4.11).
  const counts = behaviors.terminalCounts;
  const terminals = useMemo(
    () =>
      counts
        ? () =>
            counts(
              backend,
              shown.filter(p => p.folders.length > 0).map(p => ({ id: p.id, folders: p.folders.map(f => f.id) })),
            )
        : undefined,
    [counts, backend, shown],
  );
  // The folders' names and paths as the backend shows them now (the demo's for its projects).
  const folderInfo = useMemo(() => new Map((backendList ?? NO_PROJECTS).map(f => [f.id, f])), [backendList]);
  const companionNow = companionShown(status);
  const sources = useMemo<FolderSources>(
    () => ({
      standIn: isStandIn,
      shown: folder => (isStandIn(folder) ? demo : !demo && companionNow),
    }),
    [isStandIn, demo, companionNow],
  );
  // Whether the companion is within reach, as the toolbar menu has it (projects-offline-hide, D105): lost — settled
  // without it, or winning it back for too long —, the list shows none of its folders as there, leaves out the projects
  // that hold nothing but them (the registry keeps them) and says how many in their place. An open project stays open.
  const reach = useCompanionReach(status, behaviors.companionReach);
  const lost = reach === false;
  useStandInFoldersRecord(behaviors.companionReach, standInFolders?.ids);
  const ownProjects = useOwnProjects(behaviors, registry.registry, isStandIn);
  // Until what they hold of their own is read, the companion's projects wait out of the list, with no line: none shows
  // only to go a moment later. A registry that cannot be read hides nothing.
  const ownPending = Array.isArray(registry.registry) && ownProjects === null;
  const hiddenProjects = useMemo(
    () =>
      lost && (ownProjects || ownPending)
        ? new Set(
            shown
              .filter(p =>
                companionHides(
                  { folders: p.folders.map(f => f.id), own: ownProjects?.has(p.id) ?? false },
                  LOST,
                  isStandIn,
                ),
              )
              .map(p => p.id),
          )
        : NO_HIDDEN,
    [lost, ownProjects, ownPending, shown, isStandIn],
  );
  const hiddenCount = ownProjects ? hiddenProjects.size : 0;
  const listSources = useMemo<FolderSources>(
    () => (lost ? { standIn: isStandIn, shown: folder => isStandIn(folder) && demo } : sources),
    [lost, isStandIn, demo, sources],
  );
  // The stand-in's words for its projects while the companion is connected (demo-projects §4.7).
  const standInLine = standInFolders && !demo ? standInFolders.line() : null;
  const switcherRowsNow = useMemo(
    () => switcherProjectsOf(shown, folderInfo, sources, standInLine),
    [shown, folderInfo, sources, standInLine],
  );
  // The project whose settings popover is open (project-settings): kept here, so a folder's page made again under
  // another memory key (§4.11) shows it open still; another project shown — closed.
  const [settingsFor, setSettingsFor] = useState<string | null>(null);
  // The project the address shows, its page read or not yet (a folder's page made again is no other project).
  const shownId = view.show === 'folder' || view.show === 'parts' ? view.entity.id : undefined;
  useEffect(() => {
    if (settingsFor !== null && settingsFor !== shownId) setSettingsFor(null);
  }, [settingsFor, shownId]);
  // The parts of a project (project-parts §4.14): the section's, and the editor's profile where the edition keeps them.
  const names = useRef(shown);
  names.current = shown;
  const profiles = editorSettings?.profiles;
  const parts = useMemo(
    () =>
      projectPartHandlers(
        behaviors,
        id => names.current.find(p => p.id === id)?.name ?? id,
        profiles?.included ? [editorProfilePart(profiles)] : [],
      ),
    [behaviors, profiles],
  );
  // A file from the system: the project the folder's rule gives — this tab's, the latest recent, … (§4.10).
  placeOfFolder.current = folder => {
    const project = behaviors.entities?.projectForFolder(folder, {
      ...(here.current && { here: here.current }),
      recent: recent.map(r => r.id),
    });
    return project ? { project: project.id, ...(project.folders.length > 1 && { folder }) } : { project: folder };
  };
  const connectedNow = demo || (companionNow && !status.held);
  const projectParts$ = useProjectParts({
    behaviors,
    parts,
    backend,
    ...(keys && { keys }),
    shown,
    folderInfo,
    // The folders that can be added: the backend's shown now, once listed — the demo's are projects' folders too
    // (D100).
    addable: connectedNow && lists ? lists.projects : null,
    detached: registry.detached,
    recent,
    rows: switcherRowsNow,
    ...(shownEntity && { current: shownEntity }),
    canForget: connectedNow && !demo && backend.capabilities().methods.includes('project.remove'),
    enabled: projectParts && !!behaviors.entities,
    ...(shownFolder && { shownFolder }),
    folderButton: !treeView,
    reload,
  });
  // A removal of a project without a folder (or of one whose folders stay with the companion), until the next one or
  // until the section is left: «Undo» writes it back.
  const [removed, setRemoved] = useState<{ snapshot: ProjectEntitySnapshot; name: string } | null>(null);
  const snapshotDeps = (): ProjectEntitySnapshotDeps | null => {
    const records = behaviors.records?.();
    return behaviors.entities && records
      ? { area: records.area, entities: behaviors.entities, ...(behaviors.recent && { recent: behaviors.recent }) }
      : null;
  };
  const removeProject = async (entity: ShownProjectEntity, forget: readonly string[]): Promise<void> => {
    // The companion first: a refusal stops here and is said in the dialog.
    for (const folder of forget) await backend.call('project.remove', { project: folder });
    if (forget.length > 0) await forgetFolder(behaviors, forget);
    const deps = forget.length === 0 ? snapshotDeps() : null;
    const snapshot = deps ? await projectEntitySnapshot(deps, entity.id) : null;
    await forgetProject(behaviors, [entity.id], parts);
    // A folder whose box was clear stays with the companion: no project of it comes back by itself.
    await behaviors.entities?.remove(entity.id, {
      detach: entity.folders.map(f => f.id).filter(folder => !forget.includes(folder)),
    });
    setRemoved(snapshot ? { snapshot, name: entity.name } : null);
    if (forget.length > 0) reload();
    go(routeHash({ section: 'projects' }));
  };
  // A project the companion's list took away (projects-offline-hide): «Undo» brings it back without the folder.
  const undoGone = async (id: string): Promise<void> => {
    if (!(await registry.undoGone(id))) debug.warn('undo a removal');
  };
  const undoRemoval = async (): Promise<void> => {
    const deps = snapshotDeps();
    const was = removed;
    setRemoved(null);
    if (!deps || !was) return;
    if (!(await restoreProjectEntitySnapshot(deps, was.snapshot))) debug.warn('undo a removal');
    go(routeHash({ section: 'projects', project: was.snapshot.entity.id }));
  };
  // «Reset the examples» (demo-projects §4.9): the section's home first — the folder's page leaves and writes what it
  // kept —, then the projects the stand-in made (their ids are its folders') go with their own records and recent rows,
  // and the stand-in's folders' views; the page starts again, and the next list makes the examples as the first time.
  const resetStandIn = async (): Promise<boolean> => {
    const folders = behaviors.standInFolders;
    if (!folders) return false;
    go(routeHash({ section: 'projects' }));
    setRemoved(null);
    const projects = ((await behaviors.entities?.list()) ?? []).filter(p => folders.has(p.id));
    const ids = projects.map(p => p.id);
    const views = new Set([
      ...projects.flatMap(p => p.folders.map(f => f.id)),
      ...(lists?.projects ?? []).map(f => f.id),
    ]);
    await forgetProject(behaviors, ids);
    await forgetFolder(
      behaviors,
      [...views].filter(id => folders.has(id)),
    );
    let done = true;
    for (const id of ids) {
      const answer = await behaviors.entities?.remove(id);
      if (answer && !answer.ok && answer.why !== 'gone') done = false;
    }
    // An example's folder left in no project by its removal: a project again, as the first list made it.
    for (const id of behaviors.entities?.detached() ?? []) {
      if (!folders.has(id)) continue;
      const name = lists?.projects.find(f => f.id === id)?.name ?? id;
      const answer = await behaviors.entities?.makeFromFolder(id, { made: 'companion', name });
      if (answer && !answer.ok) done = false;
    }
    if (!done) {
      debug.warn('reset the examples');
      return false;
    }
    (behaviors.reloadPage ?? (() => location.reload()))();
    return true;
  };
  // The quick switch's rows in the folder button (project-folders-tree §4.1).
  const viewItems = folderViewNow.switchable
    ? [{ id: 'show-tree', label: TEXT.projectFoldersTree.showTree, onSelect: () => folderViewNow.choose('tree') }]
    : [];
  const frameOf = (entity: ShownProjectEntity, folder?: string, button = true): ProjectFrameProps => {
    const folderNames = entity.folders.map(f => folderInfo.get(f.id)?.name ?? f.id);
    const connected = connectedNow;
    const folderSwitcher = button && folder && projectParts$.folderSwitcher(entity, folder, viewItems);
    return {
      partItems: projectParts$.menuItems(entity, folder),
      projectOwnSettings,
      projectTabGroup,
      settingsOpen: settingsFor === entity.id,
      onSettingsOpenChange: open => setSettingsFor(open ? entity.id : null),
      ...(folderSwitcher && { folderSwitcher }),
      note: projectParts$.noteFor(entity.id),
      behaviors,
      keys,
      entity,
      kept: kept.has(entity.id),
      projectMarkChoice,
      projectLinkList,
      marks,
      rows: switcherRowsNow,
      recent,
      connected,
      unsaved: unsavedProjects,
      ...(terminals && { terminals }),
      newProject: projectWithoutFolder && !!behaviors.entities && registry.registry !== null,
      folderName: entity.folders[0] ? (folderInfo.get(entity.folders[0].id)?.name ?? null) : null,
      remove: {
        // A folder is forgotten only by the backend it is of, while that one is shown (demo-projects §4.8).
        folders: entity.folders.map((f, i) => ({
          id: f.id,
          name: folderNames[i]!,
          others: shown.filter(p => p.id !== entity.id && p.folders.some(g => g.id === f.id)).map(p => p.name),
          forgettable: sources.shown(f.id),
        })),
        canForget: connected && backend.capabilities().methods.includes('project.remove'),
        byProfile: status.profile !== undefined,
        inactive: !connected
          ? status.state === 'profile-choice'
            ? TEXT.errors.profileNotChosen
            : TEXT.noDemo.notConnected
          : backend.capabilities().methods.includes('project.remove')
            ? null
            : TEXT.notOffered,
        onRemove: forget => removeProject(entity, forget),
        onRemoveAtOnce: () => void removeProject(entity, []),
      },
    };
  };
  const scratch = scratches ? route.scratch : undefined;
  const file = opened.files ? route.file : undefined;
  // Step 22: an image opened from a path in the terminal.
  const image = behaviors.images ? route.image : undefined;
  // The stand-in's notice (the demo's), above its projects.
  const Notice = behaviors.notice;
  // The copy of the scratches and its sync (D59).
  const scratchesNow = useScratches(behaviors.scratches, backend, status);
  // The language popup of a new scratch: the language the last one was made in is offered first.
  const store = scratchesNow.store;
  const [picker, setPicker] = useState<{ open: boolean; problem: string | null; busy: boolean; chose: boolean }>({
    open: false,
    problem: null,
    busy: false,
    chose: false,
  });
  const [lastLanguage, setLastLanguage] = useState<string | null>(null);
  const openPicker = useCallback(() => {
    setPicker({ open: true, problem: null, busy: false, chose: false });
    store.list().then(
      list => setLastLanguage(list.lastLanguage),
      () => setLastLanguage(null),
    );
  }, [store]);
  // Asked for before the section was here, or while it is.
  useEffect(() => {
    if (!scratches) return;
    if (take(NEW_SCRATCH)) openPicker();
    return onAsk(id => id === NEW_SCRATCH && take(id) && openPicker());
  }, [scratches, openPicker]);
  const create = async (language: string): Promise<void> => {
    setPicker(p => ({ ...p, busy: true, problem: null }));
    const result = await store.create(language);
    if (!result.ok) {
      setPicker(p => ({ ...p, busy: false, problem: scratchRefusal(result.refused) }));
      return;
    }
    // Offered first next time without waiting for the store.
    setLastLanguage(language);
    setPicker({ open: false, problem: null, busy: false, chose: true });
    go(routeHash({ section: 'projects', scratch: result.value.id }));
  };
  const newProjectOffered = projectWithoutFolder && !!behaviors.entities;
  // «New project»: inactive, and why, while the registry cannot be read (project-entity §4.16).
  const newProjectButton = !newProjectOffered ? null : registry.registry === null ? (
    <Button variant="outline" size="sm" disabled title={TEXT.projectEntity.unreadable} data-new-project="">
      <PlusIcon aria-hidden="true" />
      {TEXT.projectEntity.newProject}
    </Button>
  ) : (
    <Button variant="outline" size="sm" asChild>
      <a href={routeHash({ section: 'projects', newProject: true })} data-new-project="">
        <PlusIcon aria-hidden="true" />
        {TEXT.projectEntity.newProject}
      </a>
    </Button>
  );
  const newPage = view.show === 'new' && newProjectOffered;
  // A row of the list opens its project where its settings say (project-settings §4.8: «Own window»).
  const openWhere = useOpenProjectWhere(behaviors);
  const fromOpenTabs = behaviors.fromOpenTabs;
  const listRows = listRowsOf(
    hiddenProjects.size > 0 ? shown.filter(p => !hiddenProjects.has(p.id)) : shown,
    folderInfo,
    listSources,
  );
  // In place of the projects left out while the companion is lost: one line, and the way to it.
  const hiddenLine = hiddenCount > 0 ? <HiddenProjects count={hiddenCount} setUp={<SetUpCompanion />} /> : undefined;
  // The stand-in's projects while the companion is connected: a group in its words, not the companion's (§4.7).
  const standInGroup =
    standInFolders && listRows.standIn.length > 0
      ? { title: standInFolders.group(), line: standInFolders.line(), entries: listRows.standIn }
      : undefined;
  // The section's introduction: its cards from what this page and this build do (onboarding-projects).
  const introduction = behaviors.standInIntroduction;
  const onboarding = useProjectsOnboarding(
    {
      newProject: newProjectOffered ? (fromOpenTabs && projectFromOpenTabs ? 'fromOpenTabs' : 'plain') : null,
      readable: registry.registry !== null,
      companion: companionShown(status) && !status.held && status.state !== 'not-initialised',
      ...(introduction && {
        standIn: { introduction, resetShown: demo && !!Notice && !!standInFolders },
      }),
      toolbarMenu: !!toolbarButton.popup,
      projectSettings: !!behaviors.projectSettings && !!behaviors.entities,
    },
    !scratch && !file && !image && (view.show === 'home' || !!shownEntity),
  );
  const setUpCompanion = <SetUpCompanion />;

  return (
    <section
      className="kit-projects"
      aria-labelledby={shownEntity || scratch || file || image || newPage ? undefined : 'projects-title'}
      aria-label={
        shownEntity
          ? shownEntity.name
          : newPage
            ? TEXT.projectEntity.newProject
            : scratch
              ? TEXT.scratchesTitle
              : file
                ? TEXT.openFiles.title
                : image
                  ? TEXT.imageView.label
                  : undefined
      }
      data-connection={status.connecting && status.state !== 'reconnecting' ? 'connecting' : status.state}
      data-backend={demo ? 'demo' : listed ? 'companion' : 'none'}>
      {!scratch && !file && !image && Notice && (
        <Notice demo={demo} state={status.state} {...(standInFolders && { onReset: resetStandIn })} />
      )}
      {!scratch && (
        <ConnectionBar backend={backend} status={status} own={behaviors.ownBrowser} setUp={setUpCompanion} />
      )}
      <UnsavedList
        unsaved={unsaved}
        opens={edit => edit.project === undefined || (listed && !!lists?.projects.some(p => p.id === edit.project))}
        {...(scratches && { scratchStore: store })}
      />
      {opened.note && (
        <p className="kit-projects-note" data-tone={opened.note.tone} role="status" data-arrival="">
          {opened.note.text}
        </p>
      )}
      {failed && listed && !scratch && !file && !image && (
        <p className="kit-projects-note" data-tone="error" role="status">
          {TEXT.failed(failed)}
        </p>
      )}
      {scratch ? (
        <ScratchAt
          key={scratch}
          id={scratch}
          scratches={scratchesNow}
          unsaved={unsaved}
          saver={behaviors.scratchSaver}
          frameKeys={frameKeys}
          keys={keys}
          editorSettings={editorSettings}
          autosaveDelayMs={behaviors.autosaveDelayMs}
          focus
          clipboard={behaviors.clipboard}
        />
      ) : file && opened.files ? (
        <OpenedFileView
          key={`${file}:${openFiles}`}
          files={opened.files}
          id={file}
          file={opened.known(file)}
          listed={opened.list !== null}
          offered={opened.offered}
          held={opened.held}
          generation={generation}
          takeAt={opened.takeAt}
          edition={openFiles}
          unsaved={unsaved}
          saver={behaviors.openFiles!.saver}
          scratchStore={scratches ? store : undefined}
          onForget={opened.forget}
          canForget={opened.offered && opened.files.can('forget')}
          frameKeys={frameKeys}
          keys={keys}
          editorSettings={editorSettings}
          autosaveDelayMs={behaviors.autosaveDelayMs}
          clipboard={behaviors.clipboard}
        />
      ) : image && behaviors.images ? (
        <ImageView key={image} backend={backend} status={status} id={image} renderer={behaviors.images.renderer} />
      ) : newPage ? (
        <NewProjectPage
          {...(behaviors.entities && { entities: behaviors.entities })}
          names={shown.map(p => p.name)}
          readable={registry.registry !== null}
          onCreated={(answer, notes) =>
            setCreated(notes && (notes.notSaved > 0 || notes.groupTaken) ? { project: answer.entity.id, notes } : null)
          }
          {...(fromOpenTabs && {
            fromOpenTabs: {
              page: fromOpenTabs.page,
              create: {
                hands: fromOpenTabs.hands,
                ...(behaviors.projectSettings && { projectSettings: behaviors.projectSettings }),
                ...(behaviors.projectMarks && { marks: behaviors.projectMarks }),
                ...(behaviors.recent && { recent: behaviors.recent }),
                ...(behaviors.projectLinks && {
                  links: behaviors.projectLinks.store,
                  linkTabs: behaviors.projectLinks.tabs,
                }),
              },
              ...(route.newProjectFrom && { from: route.newProjectFrom }),
              offered: projectFromOpenTabs,
              nameOf: id => shown.find(p => p.id === id)?.name ?? null,
              markChoice: projectMarkChoice,
            },
          })}
        />
      ) : folderView && treeView ? (
        <FolderTreeWorkspace
          // One page for all the project's folders: the open file moving to another folder keeps it.
          key={`${demo ? 'demo' : 'companion'}:tree:${folderView.entity.id}`}
          backend={backend}
          entity={folderView.entity}
          folderInfo={folderInfo}
          shows={sources.shown}
          current={folderView.folder.id}
          path={route.path}
          locations={lists?.locations ?? []}
          behaviors={behaviors}
          unsaved={unsaved}
          frameKeys={frameKeys}
          keys={keys}
          editorSettings={editorSettings}
          historyRestore={historyRestore}
          comparePrevious={comparePrevious}
          historyLabels={historyLabels}
          historyAcrossRenames={historyAcrossRenames}
          historyGroups={historyGroups}
          generation={generation}
          onProjectChanged={reload}
          takeAt={(folder, target) => opened.takeProjectAt(folder, target)}
          frameProps={frameOf(folderView.entity, folderView.folder.id, false)}
          folderItems={folder => projectParts$.folderItems(folderView.entity, folder)}
          onView={folderViewNow.choose}
          viewNotSaved={folderViewNow.notSaved}
          revealAsked={revealAsk && folderView.entity.folders.some(f => f.id === revealAsk.folder) ? revealAsk : null}
          onRevealTaken={() => setRevealAsk(null)}
        />
      ) : folderView && workspaceEntity ? (
        <Workspace
          // Another folder of the same project is another page, as another project is (D95; project-parts §4.3); so is
          // its memory chosen otherwise (project-settings §4.11: the leaving memory is written, the coming one read).
          key={`${demo ? 'demo' : 'companion'}:${folderView.entity.id}~${folderView.folder.id}:${memoryKey}`}
          backend={backend}
          entity={workspaceEntity}
          project={folderView.folder}
          path={route.path}
          locations={lists?.locations ?? []}
          behaviors={behaviors}
          unsaved={unsaved}
          frameKeys={frameKeys}
          keys={keys}
          editorSettings={editorSettings}
          historyRestore={historyRestore}
          comparePrevious={comparePrevious}
          historyLabels={historyLabels}
          historyAcrossRenames={historyAcrossRenames}
          historyGroups={historyGroups}
          generation={generation}
          onProjectChanged={reload}
          takeAt={target => opened.takeProjectAt(folderView.folder.id, target)}
          frameProps={frameOf(folderView.entity, folderView.folder.id)}
          memory={memoryKey!}
          {...(severalFolders &&
            folderViewNow.switchable && {
              viewSwitch: { onView: folderViewNow.choose, notSaved: folderViewNow.notSaved },
            })}
          revealAsked={revealAsk?.folder === folderView.folder.id ? revealAsk : null}
          onRevealTaken={() => setRevealAsk(null)}
        />
      ) : partsView ? (
        <>
          {created?.project === partsView.entity.id && (
            <p className="kit-projects-note" role="status" data-project-from-open-tabs-made="">
              {[
                ...(created.notes.notSaved > 0 ? [TEXT.projectFromOpenTabs.notSaved(created.notes.notSaved)] : []),
                ...(created.notes.groupTaken ? [TEXT.projectFromOpenTabs.groupTakenLater] : []),
              ].join(' ')}
            </p>
          )}
          <PartsPage
            key={`parts:${partsView.entity.id}`}
            entity={partsView.entity}
            folders={partsView.folders}
            {...(partsView.folders === 'standIn' && standInFolders && { standInNote: standInFolders.note() })}
            frameProps={frameOf(partsView.entity, partsView.folder)}
            keys={keys}
            {...(behaviors.clipboard && { clipboard: behaviors.clipboard })}
          />
        </>
      ) : (
        <>
          <header className="kit-section-head">
            <div>
              <h1 id="projects-title" className="kit-section-title">
                {TEXT.title}
              </h1>
              <p className="kit-section-hint">{TEXT.hint}</p>
            </div>
            <Button variant="ghost" size="sm" data-onboarding-replay="projects" onClick={onboarding.replay}>
              <CircleHelpIcon aria-hidden="true" />
              {ONBOARDING_TEXT.replay}
            </Button>
          </header>
          {view.show === 'home' && view.gone && (
            <p className="kit-projects-note" role="status" data-project-gone="">
              {TEXT.projectEntity.gone}
            </p>
          )}
          {view.show === 'home' && view.detached && projectParts$.detachedLine(view.detached)}
          {projectParts$.noteFor()}
          {removed && (
            <p className="kit-projects-note" role="status" data-project-removed="">
              {TEXT.projectEntity.removed(printable(removed.name))}
              <Button variant="outline" size="sm" data-project-undo="" onClick={() => void undoRemoval()}>
                {TEXT.projectEntity.undo}
              </Button>
            </p>
          )}
          {registry.gone.map(({ snapshot }) => (
            <p key={snapshot.entity.id} className="kit-projects-note" role="status" data-project-removed="">
              {TEXT.projectEntity.removed(printable(snapshot.entity.name))}
              <Button
                variant="outline"
                size="sm"
                data-project-undo=""
                onClick={() => void undoGone(snapshot.entity.id)}>
                {TEXT.projectEntity.undo}
              </Button>
            </p>
          ))}
          {(lists || !listed || !failed || scratches || opened.visible) && (
            <div className="kit-projects-home">
              {!listed && listRows.offline.length + listRows.withoutFolder.length > 0 && (
                <ProjectList
                  projects={[]}
                  locations={[]}
                  offline={listRows.offline}
                  withoutFolder={listRows.withoutFolder}
                  empty={false}
                  newProject={newProjectButton}
                  projectMarkOf={marks.of}
                  {...(openWhere && { openWhere })}
                />
              )}
              {!listed && (
                <NoCompanionProjects
                  titled={listRows.offline.length + listRows.withoutFolder.length === 0}
                  {...(newProjectButton && { newProject: newProjectButton })}
                  setUp={setUpCompanion}
                  {...(awaitsProfile(status.state) && {
                    said: status.state === 'profile-choice' ? PROFILES_TEXT.waiting : PROFILES_TEXT.unavailableList,
                  })}
                  {...(hiddenCount > 0 && { hidden: hiddenCount })}
                />
              )}
              {listed && !lists && !failed && <LoadingProjects />}
              {listed && lists && (
                <ProjectList
                  projects={listRows.projects}
                  offline={listRows.offline}
                  withoutFolder={listRows.withoutFolder}
                  {...(standInGroup && { standIn: standInGroup })}
                  freeFolders={projectParts$.freeFolders}
                  locations={lists.locations}
                  folders={lists.folders}
                  projectMarkOf={marks.of}
                  {...(openWhere && { openWhere })}
                  newProject={newProjectButton}
                  {...(!demo && { setUp: setUpCompanion })}
                  {...(lost && { empty: false })}
                  {...(hiddenLine && { hidden: hiddenLine })}
                  add={
                    <AddProject
                      backend={backend}
                      keys={keys}
                      chooser={projectParts$.chooser}
                      onAdded={id => {
                        reload();
                        go(routeHash({ section: 'projects', project: id }));
                      }}
                    />
                  }
                />
              )}
              {scratches && (
                <ScratchGroup
                  scratches={scratchesNow}
                  onNew={openPicker}
                  newHint={hintOf(keys, NEW_SCRATCH, TEXT.newScratchTitle)}
                />
              )}
              {opened.visible && opened.files && (
                <FilesGroup
                  files={opened.list ?? []}
                  settings={opened.settings}
                  onSettings={opened.setSettings}
                  canForget={opened.files.can('forget')}
                  onForget={opened.forget}
                  edition={openFiles}
                />
              )}
              {listed && lists && <TrustedFolders locations={lists.locations} offered={lists.folders} />}
            </div>
          )}
        </>
      )}
      {scratches && (
        <LanguagePicker
          open={picker.open}
          onOpenChange={open => setPicker(p => ({ ...p, open, problem: open ? p.problem : null }))}
          title={TEXT.newScratchTitle}
          first={lastLanguage}
          problem={picker.problem}
          busy={picker.busy}
          onChoose={language => void create(language)}
          onChosenClose={picker.chose}
        />
      )}
      {projectParts$.dialogs}
      {onboarding.frame}
    </section>
  );
};

/** The section as the shell loads it: the composition root's behaviors, made once. */
const ProjectsSection = ({
  route,
  frameKeys,
  scratches,
  openFiles,
  historyRestore,
  comparePrevious,
  historyLabels,
  historyAcrossRenames,
  historyGroups,
  projectMarkChoice,
  projectLinkList,
  projectWithoutFolder,
  projectFromOpenTabs,
  projectParts,
  projectOwnSettings,
  projectTabGroup,
  projectFolderTree,
  keys,
  editorSettings,
}: {
  route: Route;
  frameKeys?: FrameKeys;
  scratches?: boolean;
  openFiles?: OpenFilesEdition;
  historyRestore?: boolean;
  comparePrevious?: boolean;
  historyLabels?: boolean;
  historyAcrossRenames?: boolean;
  historyGroups?: boolean;
  projectMarkChoice?: boolean;
  projectLinkList?: boolean;
  projectWithoutFolder?: boolean;
  projectFromOpenTabs?: boolean;
  projectParts?: boolean;
  projectOwnSettings?: boolean;
  projectTabGroup?: boolean;
  projectFolderTree?: boolean;
  keys?: SectionKeys;
  editorSettings?: EditorSettingsBehaviors;
}): ReactElement => {
  const behaviors = useMemo(() => projectsBehaviors(), []);
  return (
    <ProjectsPage
      route={route}
      behaviors={behaviors}
      frameKeys={frameKeys}
      scratches={scratches}
      openFiles={openFiles}
      historyRestore={historyRestore}
      comparePrevious={comparePrevious}
      historyLabels={historyLabels}
      historyAcrossRenames={historyAcrossRenames}
      historyGroups={historyGroups}
      projectMarkChoice={projectMarkChoice}
      projectLinkList={projectLinkList}
      projectWithoutFolder={projectWithoutFolder}
      projectFromOpenTabs={projectFromOpenTabs}
      projectParts={projectParts}
      projectOwnSettings={projectOwnSettings}
      projectTabGroup={projectTabGroup}
      projectFolderTree={projectFolderTree}
      keys={keys}
      editorSettings={editorSettings}
    />
  );
};

export default ProjectsSection;
