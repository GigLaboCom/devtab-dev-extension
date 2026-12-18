/**
 * A project's bar: which project — its mark (./ProjectMark.tsx), its name the project switcher's button
 * (./ProjectSwitcher.tsx) — and a way back to all of them; the project's menu «⋯» (./ProjectMenu.tsx) and its «Remove»
 * (./RemoveProjectDialog.tsx). Its folder's parts stand on it only when the page shows the folder (project-entity §4.8):
 * where it is, its branch — the branches menu (D73, ./BranchMenu.tsx), whose results are said under the bar —, its class
 * (§8.4 «Класс проекта») and where the class came from — a trusted folder by its name, the terminal, the companion's
 * window, the person — with the way to change it, «Go to file» and «Find in files…» (it opens the panel find lives in);
 * where the section has them, the project's «Links» first among those (./ProjectLinksPopover.tsx). A project's page
 * without its folder's parts has the bar without them (./ProjectPartsView.tsx).
 *
 * Making a project writable asks the companion: inside a writable trusted folder it is at once; outside, only after the
 * companion's own window — while it waits the bar says so and offers Cancel (`cancel` closes the window, §4.9). A
 * companion without a window answers with the command to run in Terminal instead, shown verbatim with one sentence;
 * a decline, a window already open, a request too soon after a decline — each said in the page's words (./errors.ts).
 * When the class then changes from elsewhere (the command run in Terminal: `project.changed`, `projects.changed`), that
 * note gives way to «writable now» / «read only now».
 * Making it read only is at once.
 *
 * While a long action of git runs (D77), its strip of progress stands under the bar (./GitProgress.tsx).
 */
import { BranchMenu } from './BranchMenu';
import { errorText, toneOf } from './errors';
import { GitProgress } from './GitProgress';
import { SaidNote } from './SaidNote';
import { TEXT, printable } from './text';
import { routeHash } from '../route';
import { Button } from '@workspace/ui/button';
import { SearchIcon, TextSearchIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { KeyHint } from '../shell/sectionKeys';
import type { BranchComparison, BranchNote } from './BranchMenu';
import type { Said } from './errors';
import type { Workspace } from './useWorkspace';
import type { ProjectSummary, TrustedLocation } from '@src/projects/types';
import type { ReactElement } from 'react';

/** What every project's bar has. */
interface ProjectBarCommon {
  /** The project's name, where no switcher stands in its place. */
  name: string;
  /** The project switcher in the name's place (./ProjectSwitcher.tsx), or the name's field while it is renamed. */
  switcher?: ReactElement;
  /** The project's mark before its name (./ProjectMark.tsx): its square, or the button of its popover; absent: none. */
  projectMark?: ReactElement;
  /** After the name, the folder shown of a project with several folders (./ProjectFolderSwitcher.tsx); absent: none. */
  folderSwitcher?: ReactElement;
  /** The project's menu «⋯» (./ProjectMenu.tsx), before «Remove»; absent: none. */
  projectMenu?: ReactElement;
  /** «Remove» and what it asks (./RemoveProjectDialog.tsx), last; absent: none. */
  remove?: ReactElement;
}

/** The bar of a project's first folder's page: its folder's parts with it. */
export interface ProjectFolderBarProps extends ProjectBarCommon {
  workspace: Workspace;
  locations: readonly TrustedLocation[];
  onGoToFile(): void;
  /** Starts a search: the panel with find in files opens, its field focused. */
  onFindInFiles(): void;
  onClassChanged(): void;
  /** The tooltips of «Go to file» and «Find in files…» with their keys now. */
  goToFileHint?: KeyHint;
  findHint?: KeyHint;
  /** The branches menu's «Compare with Current»: the git history compares the two (D71); absent: not offered. */
  onCompareBranch?(comparison: BranchComparison): void;
  /** The project's «Links» (./ProjectLinksPopover.tsx), first among the actions; absent: none. */
  projectLinks?: ReactElement;
  /** The folder's name before its branch (the one-tree view's current folder); absent: the branch alone. */
  branchFolder?: string;
}

/** The bar of a project's parts page: no folder's part on it. */
export interface ProjectPartsBarProps extends ProjectBarCommon {
  workspace?: undefined;
}

export type ProjectBarProps = ProjectFolderBarProps | ProjectPartsBarProps;

/** Where the class came from, in words; null when the class says it all. */
export const viaText = (project: ProjectSummary, location: TrustedLocation | undefined): string | null => {
  const named = project.locationName ?? location?.name ?? null;
  switch (project.via) {
    case 'location':
      if (project.class === 'mine' && (named || project.location))
        return TEXT.viaFolder(printable(named ?? project.location ?? ''));
      // A project made writable by a trusted folder that was removed since: read only again, and why.
      return project.class === 'view' && !project.location ? TEXT.viaFolderGone : null;
    case 'terminal':
      return TEXT.viaTerminal;
    case 'dialog':
      return TEXT.viaDialog;
    case 'person':
      return TEXT.viaPerson;
    default:
      return null;
  }
};

type Request = { state: 'idle' } | { state: 'busy' | 'awaiting'; abort: AbortController };

export const ProjectBar = (props: ProjectBarProps): ReactElement =>
  props.workspace ? <ProjectFolderBar {...props} /> : <ProjectPartsBar {...props} />;

/** The way back, the mark, the name and the folder shown: the bar's start, the same on every project's page. */
const BarStart = ({ name, switcher, projectMark, folderSwitcher }: ProjectBarCommon): ReactElement => (
  <>
    <a className="kit-projects-bar-back" href={routeHash({ section: 'projects' })}>
      {TEXT.allProjects}
    </a>
    {projectMark}
    <h1 className="kit-projects-bar-title">{switcher ?? printable(name)}</h1>
    {folderSwitcher}
  </>
);

const ProjectPartsBar = (props: ProjectPartsBarProps): ReactElement => (
  <header className="kit-projects-bar-frame" data-project-bar="parts">
    <div className="kit-projects-bar">
      <BarStart {...props} />
      <div className="kit-projects-bar-actions">
        {props.projectMenu}
        {props.remove}
      </div>
    </div>
  </header>
);

const ProjectFolderBar = ({
  workspace,
  locations,
  onGoToFile,
  onFindInFiles,
  onClassChanged,
  goToFileHint,
  findHint,
  onCompareBranch,
  projectLinks,
  branchFolder,
  ...common
}: ProjectFolderBarProps): ReactElement => {
  const { project, state, backend } = workspace;
  const [request, setRequest] = useState<Request>({ state: 'idle' });
  // What came of the branches menu's last action.
  const [branchNote, setBranchNote] = useState<BranchNote | null>(null);
  const [said, setSaid] = useState<{ said: Said; tone: 'error' | 'success' | 'info'; kind: string } | null>(null);
  const live = useRef(true);
  useEffect(
    () => () => {
      live.current = false;
    },
    [],
  );
  const location = locations.find(l => l.displayPath === project.location);
  const mine = project.class === 'mine';
  // A companion that does not change classes: the button stays, inactive, and says why.
  const offered = workspace.can(mine ? 'project.setView' : 'project.requestMine');
  const via = viaText(project, location);
  // The cancel of a request still waiting when the bar goes (another project, the section left).
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  // The class changed from outside the bar — the command run in Terminal, the companion's window, another tab: what
  // the bar said about changing it (the command to run, a decline) is settled now, so it says the class instead.
  const shownClass = useRef(project.class);
  useEffect(() => {
    if (shownClass.current === project.class) return;
    shownClass.current = project.class;
    setSaid(s =>
      s && s.kind === 'class' && s.tone !== 'success'
        ? { said: { text: project.class === 'mine' ? TEXT.madeMine : TEXT.madeView }, tone: 'success', kind: 'class' }
        : s,
    );
  }, [project.class]);

  const change = async (): Promise<void> => {
    const abort = new AbortController();
    pending.current = abort;
    setSaid(null);
    // Making writable may wait for the companion's window: say so at once rather than after a delay.
    setRequest({ state: mine ? 'busy' : 'awaiting', abort });
    try {
      if (mine) await backend.call('project.setView', { project: project.id });
      else await backend.call('project.requestMine', { project: project.id }, { signal: abort.signal });
      if (!live.current) return;
      setSaid({ said: { text: mine ? TEXT.madeView : TEXT.madeMine }, tone: 'success', kind: 'class' });
      onClassChanged();
    } catch (error) {
      if (!live.current) return;
      setSaid({ said: errorText(error, 'class', project.id), tone: toneOf(error), kind: 'class' });
    } finally {
      if (pending.current === abort) pending.current = null;
      if (live.current) setRequest({ state: 'idle' });
    }
  };

  return (
    <header className="kit-projects-bar-frame">
      <div className="kit-projects-bar">
        <BarStart {...common} />
        <span className="kit-projects-bar-path">{printable(project.displayPath)}</span>
        {workspace.can('git.refs') && (state?.branch || state?.detached) ? (
          <BranchMenu
            workspace={workspace}
            onNote={setBranchNote}
            onCompare={onCompareBranch}
            {...(branchFolder !== undefined && { folder: branchFolder })}
          />
        ) : (
          state?.branch && (
            <span className="kit-projects-bar-branch">
              {branchFolder !== undefined
                ? TEXT.projectFoldersTree.branchOf(branchFolder, printable(state.branch))
                : printable(state.branch)}
            </span>
          )
        )}
        <span className="kit-projects-class" data-class={project.class} data-via={project.via}>
          {mine ? TEXT.classMine : TEXT.classView}
          {via && <span className="kit-projects-class-via">{via}</span>}
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled={request.state !== 'idle' || !offered}
          title={offered ? undefined : TEXT.notOffered}
          onClick={() => void change()}>
          {mine ? TEXT.makeView : TEXT.makeMine}
        </Button>
        {!offered && (
          <span className="kit-projects-note" data-offered="no">
            {TEXT.notOffered}
          </span>
        )}
        {request.state === 'awaiting' && (
          <span className="kit-projects-note" data-request="awaiting-confirmation" role="status">
            {TEXT.awaiting}
            <Button variant="outline" size="sm" onClick={() => request.abort.abort()}>
              {TEXT.cancel}
            </Button>
          </span>
        )}
        <div className="kit-projects-bar-actions">
          {projectLinks}
          <Button variant="outline" size="sm" aria-haspopup="dialog" onClick={onGoToFile} {...goToFileHint}>
            <SearchIcon aria-hidden="true" />
            {TEXT.goToFile}
          </Button>
          <Button variant="outline" size="sm" onClick={onFindInFiles} {...findHint}>
            <TextSearchIcon aria-hidden="true" />
            {TEXT.findInFiles}
          </Button>
          {common.projectMenu}
          {common.remove}
        </div>
      </div>
      <GitProgress activity={workspace.activity} />
      {said && <SaidNote said={said.said} tone={said.tone} kind={said.kind} />}
      {branchNote && (
        <SaidNote said={branchNote.said} tone={branchNote.tone} kind={branchNote.kind}>
          {branchNote.action && (
            <Button size="sm" variant="outline" onClick={branchNote.action.run}>
              {branchNote.action.label}
            </Button>
          )}
        </SaidNote>
      )}
    </header>
  );
};
