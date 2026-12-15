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
 * Files opened from the system (D42; `#/projects/files/<id>` opens one, `#/projects/open/<token>` brings one that waits)
 * come from the root's `openFiles` (src/projects/openFiles/) over the same backend, only while the companion offers
 * them: the «Files» group next to «Scratches» (./../projects/FilesGroup.tsx) and the file's editor
 * (./../projects/OpenedFileView.tsx). A token is taken from the address at once (the history keeps the address
 * without it) and redeemed once (./../projects/useOpenedFiles.ts). What the page does with such a file is the edition's
 * (`openFiles`: written as the companion allows, or read only with «Copy to a scratch»).
 *
 * Whether a version from a project's local history is written into its file in one action is the edition's too
 * (`historyRestore`, D96): the History panel and the Commit view follow it. Whether a point of it is compared with the
 * previous one in one action is the edition's as well (`comparePrevious`, the edition's `historyComparePrevious`; D96,
 * supplement: both editions). Whether the person puts, renames and deletes labels in it is the edition's too
 * (`historyLabels`; D96, supplement: Pro) — the labels kept are shown in both. Whether a file's history goes on across
 * the renames the page made is the edition's too (`historyAcrossRenames`; D96, supplement: Pro) — without it the feeds
 * are asked and shown as before. So is whether the copies of one action are one entry of the project's history and the
 * marks of the companion's git operations are shown (`historyGroups`; D96, supplement: both editions). Whether the person
 * chooses a project's mark on its bar is the edition's as well (`projectMarkChoice`, not decided: both editions); a mark
 * chosen before is shown either way. Whether an open project has its list of links (project-links: «Links» on its bar,
 * the command «Project links…») is the edition's too (`projectLinkList`; the owner's decision, not made: both
 * editions); without it the lists kept are neither read nor deleted.
 *
 * An image opened from a path in the terminal (step 22; `#/projects/images/<id>`) is shown read only in the editor's
 * place (./../projects/ImageView.tsx), its bytes read over the same backend (`terminal.readImage`) and drawn by the
 * root's `images` renderer; neither the list of open files nor the demo's notice change for it.
 *
 * Keys (D38): the page offers the shell the commands it has a target for (`keys`, app/shell/sectionKeys.ts) — an open
 * scratch its actions (ScratchView.tsx), an open project its panels, quick open and changes (below and
 * EditorPane.tsx). "New scratch file" is asked for from any page (src/shortcuts/intent.ts: in the page's memory, never
 * the address): the page's language popup opens at once here, or as the section arrives.
 */
import { AddProject } from '../projects/AddProject';
import { CommitPanel } from '../projects/CommitPanel';
import { CommitsPanel } from '../projects/CommitsPanel';
import { ConnectionBar } from '../projects/ConnectionBar';
import { EditorPane } from '../projects/EditorPane';
import { FilesGroup } from '../projects/FilesGroup';
import { HistoryPanel } from '../projects/HistoryPanel';
import { ImageView } from '../projects/ImageView';
import { LanguagePicker } from '../projects/LanguagePicker';
import { OpenedFileView } from '../projects/OpenedFileView';
import { ProjectBar } from '../projects/ProjectBar';
import { ProjectLinksPopover } from '../projects/ProjectLinksPopover';
import { LoadingProjects, NoCompanionProjects, ProjectList } from '../projects/ProjectList';
import { ProjectMarkButton, ProjectMarkChip } from '../projects/ProjectMark';
import { ProjectReopenDialog } from '../projects/ProjectReopenDialog';
import { ProjectSwitcher } from '../projects/ProjectSwitcher';
import { ProjectTree } from '../projects/ProjectTree';
import { QuickOpen } from '../projects/QuickOpen';
import { ScratchAt } from '../projects/ScratchAt';
import { ScratchGroup } from '../projects/ScratchGroup';
import { SearchPanel } from '../projects/SearchPanel';
import { TEXT, scratchRefusal } from '../projects/text';
import { TrustedFolders } from '../projects/TrustedFolders';
import { UnsavedList } from '../projects/UnsavedList';
import { useLastVisit } from '../projects/useLastVisit';
import { useOpenedFiles } from '../projects/useOpenedFiles';
import { useProjectLinks } from '../projects/useProjectLinks';
import { useProjectMarks } from '../projects/useProjectMarks';
import {
  forgetFolder,
  forgetProject,
  useMemoryRead,
  usePreviousProject,
  useProjectKeep,
  useRecentProjects,
  useSweptRecords,
  useUnsavedProjects,
} from '../projects/useProjectMemory';
import { useProjectReopen } from '../projects/useProjectReopen';
import { useScratches } from '../projects/useScratches';
import { useWorkspace } from '../projects/useWorkspace';
import { go, routeHash } from '../route';
import { hintOf, useOffer } from '../shell/sectionKeys';
import { createDebug } from '@extension/logger';
import { companionShown } from '@src/projects/backend';
import { projectsBehaviors } from '@src/projects/behaviors';
import { sectionProject } from '@src/projects/tabProject';
import { createUnsavedEdits } from '@src/projects/unsaved';
import { onAsk, take } from '@src/shortcuts/intent';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BranchComparison } from '../projects/BranchMenu';
import type { LogAsk, LogRequest } from '../projects/CommitsPanel';
import type { ProjectMarksNow } from '../projects/useProjectMarks';
import type { Route } from '../route';
import type { SectionKeys } from '../shell/sectionKeys';
import type { OpenFilesEdition } from '@src/edition/edition';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { ConnectionStatus, ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PanelView } from '@src/projects/layout';
import type { OpenedAt } from '@src/projects/openFiles/files';
import type { RecentProject } from '@src/projects/recentProjects';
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

const debug = createDebug('extension:projects');

const sourceOf = (backend: ProjectBackend): Source =>
  backend.capabilities().demo ? 'demo' : companionShown(backend.status()) ? 'companion' : 'none';

const Workspace = ({
  backend,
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
  projectMarkChoice,
  projectLinkList,
  generation,
  onProjectChanged,
  takeAt,
  projects,
  recent,
  connected,
  marks,
}: {
  backend: ProjectBackend;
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
  /** Whether the edition in force lets the person choose the project's mark. */
  projectMarkChoice: boolean;
  /** Whether the edition in force has a project's list of links (project-links). */
  projectLinkList: boolean;
  /** Bumped when the connection comes back: everything is read again. */
  generation: number;
  onProjectChanged(): void;
  /** Where the caret goes in a file of this project just opened from the system (taken once). */
  takeAt?(path: string): OpenedAt | null;
  /** The companion's projects, for the switcher; null: not read. */
  projects: readonly ProjectSummary[] | null;
  /** The projects opened last. */
  recent: readonly RecentProject[];
  /** Whether the companion is connected now. */
  connected: boolean;
  /** The marks of the companion's projects (./../projects/useProjectMarks.ts). */
  marks: ProjectMarksNow;
}): ReactElement => {
  // What the project's parts keep between visits (specs/project-switching.md); the demo's projects keep nothing.
  const keep = useProjectKeep(behaviors.memory, project, backend.capabilities().demo, behaviors.recent);
  // The tab says whose project it is (src/projects/tabProject.ts): the section names the project it shows.
  useEffect(() => {
    sectionProject.say({ id: project.id, name: project.name });
    return () => sectionProject.say(null);
  }, [project.id, project.name]);
  // The switcher's rows carry their marks: the companion's projects and the recent ones it may not list now.
  const switcherProjects = useMemo(
    () => [...(projects ?? []), ...recent.filter(r => !projects?.some(p => p.id === r.id))],
    [projects, recent],
  );
  const rowMarks = useProjectMarks(behaviors.projectMarks, switcherProjects);
  const projectMarks = behaviors.projectMarks;
  // A project in a new window (the switcher's Shift+Enter): refused, nothing opens and nothing is said on the page.
  const openWindow = behaviors.openWindow;
  const toWindow = useMemo(
    () =>
      openWindow &&
      ((id: string) =>
        void openWindow(routeHash({ section: 'projects', project: id })).catch(() =>
          debug.warn('the browser gave no new window'),
        )),
    [openWindow],
  );
  const workspace = useWorkspace(backend, project, path, onProjectChanged, generation, takeAt, keep);
  // The project's terminal (specs/project-panels.md): where the root gives one, for the companion's projects only.
  const Terminal = backend.capabilities().demo ? undefined : behaviors.terminalPanel;
  // When the person last left this project: the history's «Since your last visit» (§7.5).
  const lastVisit = useLastVisit(behaviors.lastSeen, project.id, backend.capabilities().demo);
  const [quickOpen, setQuickOpen] = useState(false);
  // The switcher opened by its command, and the project this tab showed before (specs/project-switching.md).
  const [switching, setSwitching] = useState(0);
  const previous = usePreviousProject(project.id, recent);
  const unsavedProjects = useUnsavedProjects(unsaved);
  const counts = behaviors.terminalCounts;
  const terminals = useMemo(
    () => (counts ? () => counts(backend, projects?.map(p => p.id) ?? []) : undefined),
    [counts, backend, projects],
  );
  // A panel's view asked for from a part (a search started, a file's history asked for).
  const [reveal, setReveal] = useState<{ view: PanelView; n: number } | null>(null);
  const ask = (view: PanelView): void => setReveal(r => ({ view, n: (r?.n ?? 0) + 1 }));
  // A view's key pressed: it shows and takes the keyboard, or hides when it has it (as an IDE's tool window keys do).
  const [activate, setActivate] = useState<{ view: PanelView; n: number } | null>(null);
  const toggle = (view: PanelView) => () => setActivate(a => ({ view, n: (a?.n ?? 0) + 1 }));
  // «Put label…» given, until the History panel takes it: the panel shows and acts on it once.
  const [labelAsk, setLabelAsk] = useState(0);
  // The project's links (project-links): the demo's projects keep theirs in the page's memory; the command «Project
  // links…» opens the list.
  const linkBehaviors = projectLinkList ? behaviors.projectLinks : undefined;
  const linkStore = linkBehaviors && (backend.capabilities().demo ? linkBehaviors.demo : linkBehaviors.store);
  const links = useProjectLinks(linkStore, project.id);
  const [linksAsked, setLinksAsked] = useState(0);
  // «Reopen project» (project-tab-group §4.16): the project's page and its links at once, in its tab group; from the
  // switcher, another project's too.
  const makeReopen = behaviors.projectReopen;
  const reopenSeam = useMemo(
    () =>
      makeReopen?.(
        linkBehaviors && linkStore
          ? { store: linkStore, opener: linkBehaviors.opener, tabs: linkBehaviors.tabs }
          : undefined,
      ),
    [makeReopen, linkBehaviors, linkStore],
  );
  const reopening = useProjectReopen(reopenSeam, project);
  const { reopenHere, reopenOther } = reopening;
  const reopenFromSwitcher = useMemo(
    () =>
      reopenHere && reopenOther ? (id: string) => (id === project.id ? reopenHere() : reopenOther(id)) : undefined,
    [reopenHere, reopenOther, project.id],
  );
  useOffer(keys, {
    'projects:files': toggle('files'),
    'projects:commit': toggle('commit'),
    'projects:history': toggle('history'),
    'projects:log': toggle('log'),
    'projects:find': toggle('find'),
    ...(Terminal && { 'projects:terminal': toggle('terminal') }),
    'projects:go-to-file': () => setQuickOpen(true),
    'projects:switch': () => setSwitching(n => n + 1),
    ...(previous && { 'projects:previous-project': () => go(routeHash({ section: 'projects', project: previous })) }),
    'projects:put-label': () => {
      setLabelAsk(n => n + 1);
      ask('history');
    },
    ...(linkStore && { 'projects:links': () => setLinksAsked(n => n + 1) }),
    ...(reopenHere && { 'projects:reopen': reopenHere }),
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
        switcher={
          <ProjectSwitcher
            current={project}
            projects={projects}
            recent={recent}
            connected={connected}
            unsaved={unsavedProjects}
            {...(terminals && { terminals })}
            opened={switching}
            hint={hintOf(keys, 'projects:switch', TEXT.switcher.button)}
            projectMarkOf={rowMarks.of}
            {...(toWindow && { openWindow: toWindow })}
            {...(reopenFromSwitcher && { reopen: reopenFromSwitcher })}
          />
        }
        projectMark={
          // The person chooses the mark where it is kept and the edition offers it; a demo project keeps nothing (as
          // its memory). A mark chosen before is shown either way.
          projectMarks && projectMarkChoice && !backend.capabilities().demo ? (
            <ProjectMarkButton
              mark={marks.of(project)}
              chosen={marks.chosen(project.id)}
              sameAs={marks.sameAs(project)}
              onChoose={next => void projectMarks.set(project.id, next)}
            />
          ) : (
            <ProjectMarkChip mark={marks.of(project)} size="bar" />
          )
        }
        onRemoved={id => {
          // The project and the folder of its id left the companion: its own records and the folder's view go.
          void forgetProject(behaviors, [id]);
          void forgetFolder(behaviors, [id]);
        }}
        {...(workspace.can('git.changes') && {
          onCompareBranch: (comparison: BranchComparison) => askLog({ kind: 'branches', ...comparison }),
        })}
        projectLinks={
          linkBehaviors && linkStore ? (
            <ProjectLinksPopover
              project={project}
              store={linkStore}
              links={links}
              opener={linkBehaviors.opener}
              tabs={linkBehaviors.tabs}
              icons={linkBehaviors.icons}
              clipboard={behaviors.clipboard}
              opened={linksAsked}
              hint={title => hintOf(keys, 'projects:links', title)}
            />
          ) : undefined
        }
        projectLinkCount={links?.length}
      />
      <ProjectReopenDialog name={project.name} question={reopening.question} onAnswer={reopening.answer} />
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
          project={project.id}
          {...(behaviors.tilesMemory && { tilesMemory: behaviors.tilesMemory })}
          changes={workspace.status ? workspace.status.files.length : null}
          reveal={reveal}
          activate={activate}
          hintOf={(view, title) => hintOf(keys, viewKeys[view], title)}
          parts={{
            files: (
              <ProjectTree
                workspace={workspace}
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
                    name={project.name}
                    shown={shown}
                    focus={focus}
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
    void backend.connect().then(() => setStatus(backend.status()));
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

  // Files opened from the system (D42): the list, and the files that arrive.
  const opened = useOpenedFiles({ backend, status, generation, demo, behaviors: behaviors.openFiles, arrivals });

  const found = listed && route.project ? lists?.projects.find(p => p.id === route.project) : undefined;
  // The project opens once what it kept is read (chrome.storage.local answers before the companion's list does).
  const memoryRead = useMemoryRead(behaviors.memory, demo ? undefined : route.project);
  const project = found && (demo || memoryRead) ? found : undefined;
  // The recent projects (the switcher's first rows), and the records of projects the companion no longer lists.
  const recent = useRecentProjects(behaviors.recent);
  // The marks of the companion's projects: the list's rows, the open project's bar.
  const marks = useProjectMarks(behaviors.projectMarks, lists?.projects ?? NO_PROJECTS);
  const swept = useMemo(
    () =>
      !demo && listed && !status.held && status.state !== 'not-initialised' && lists
        ? {
            entities: lists.projects.map(p => ({
              id: p.id,
              name: p.name,
              named: false,
              made: 'companion' as const,
              created: 0,
              folders: [{ id: p.id }],
            })),
            listed: lists.projects,
          }
        : null,
    [demo, listed, status.held, status.state, lists],
  );
  useSweptRecords(behaviors, swept);
  const scratch = scratches ? route.scratch : undefined;
  const file = opened.files ? route.file : undefined;
  // Step 22: an image opened from a path in the terminal.
  const image = behaviors.images ? route.image : undefined;
  // The stand-in's notice (the demo's), above its projects.
  const Notice = behaviors.notice;
  // The scratch just made: it opens with the keyboard in the editor.
  const made = useRef<string | null>(null);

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
    made.current = result.value.id;
    // Offered first next time without waiting for the store.
    setLastLanguage(language);
    setPicker({ open: false, problem: null, busy: false, chose: true });
    go(routeHash({ section: 'projects', scratch: result.value.id }));
  };

  return (
    <section
      className="kit-projects"
      aria-labelledby={project || scratch || file || image ? undefined : 'projects-title'}
      aria-label={
        project
          ? project.name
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
      {!scratch && !file && !image && Notice && <Notice demo={demo} state={status.state} />}
      {!scratch && <ConnectionBar backend={backend} status={status} />}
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
          focus={made.current === scratch}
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
      ) : project ? (
        <Workspace
          key={`${demo ? 'demo' : 'companion'}:${project.id}`}
          backend={backend}
          project={project}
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
          projectMarkChoice={projectMarkChoice}
          projectLinkList={projectLinkList}
          generation={generation}
          onProjectChanged={reload}
          takeAt={target => opened.takeProjectAt(project.id, target)}
          projects={lists?.projects ?? null}
          recent={recent}
          connected={demo || (companionShown(status) && !status.held)}
          marks={marks}
        />
      ) : (
        <>
          <header className="kit-section-head">
            <div>
              <h1 id="projects-title" className="kit-section-title">
                {TEXT.title}
              </h1>
              <p className="kit-section-hint">{TEXT.hint}</p>
            </div>
          </header>
          {(lists || !listed || !failed || scratches || opened.visible) && (
            <div className="kit-projects-home">
              {!listed && <NoCompanionProjects />}
              {listed && !lists && !failed && <LoadingProjects />}
              {listed && lists && (
                <ProjectList
                  projects={lists.projects}
                  locations={lists.locations}
                  folders={lists.folders}
                  projectMarkOf={marks.of}
                  add={
                    <AddProject
                      backend={backend}
                      keys={keys}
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
      keys={keys}
      editorSettings={editorSettings}
    />
  );
};

export default ProjectsSection;
