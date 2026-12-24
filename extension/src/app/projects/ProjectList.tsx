/**
 * The list of projects (§8.4, §3.7а; project-entity §4.10): the projects of the registry, each by its parts. The ones
 * whose first folder the companion shows are grouped by the name of the trusted folder it lies in, in the folders' order;
 * those outside every trusted folder in a group of their own. Projects with folders the companion does not show now
 * («Folder — needs the companion») are the group «Folders»; projects without a folder the group «No folder», last. Two
 * projects with one folder are two rows: nothing is merged by folder. A folder never becomes a project by itself (Р33):
 * the list is what was added — «Add a folder…» by its title, or `devtab add` in the folder — and what was made here
 * («New project»); an empty one says both and, with no trusted folder yet, how to make one (§8.5 `ready-empty`). The
 * demo's projects while the companion is connected are a group of their own in the demo's words (demo-projects §4.7),
 * and do not count against that empty list. The folders the person took from every project are the group «Folders not
 * in a project» before «No folder» (project-parts §4.7), with «Make a project», «Add to a project…» and «Remove from
 * the companion…». Before
 * a companion is connected in a build without the demo, `NoCompanionProjects` stands under the registry's projects: one
 * sentence, no command and no button that could not work yet — but «Set up the companion», which opens the companion's
 * onboarding (./SetUpCompanion.tsx); the empty list of a connected companion has it too, under its command. While the
 * companion cannot be reached, the projects that hold nothing but its folders are left out (projects-offline-hide,
 * D105): `HiddenProjects` stands in their place — how many, and «Set up the companion» —, in `NoCompanionProjects`
 * instead of its sentence.
 */
import { ProjectMarkChip } from './ProjectMark';
import { SaidNote } from './SaidNote';
import { TEXT, printable } from './text';
import { routeHash } from '../route';
import type { ProjectMark } from '@src/projects/projectMark';
import type { ProjectSummary, TrustedLocation } from '@src/projects/types';
import type { MouseEvent, ReactElement, ReactNode } from 'react';

/** A project whose first folder the companion shows: its folder's record, with the project's id and name. */
export type ProjectListRow = ProjectSummary & {
  /** How many more folders it holds than the first. */
  moreFolders?: number;
};

/** A project with no folder shown: folders the companion does not show now, or none. */
export interface ProjectListEntry {
  id: string;
  name: string;
  /** How many folders it holds; none — no folder. */
  folders: number;
}

export interface ProjectGroup {
  /** The folder's name, or null for the projects outside every folder. */
  name: string | null;
  displayPath: string | null;
  projects: ProjectListRow[];
}

/**
 * Projects under their folders' names, in the folders' order; the ones outside last. Without a list of folders (a
 * companion that does not list them yet), each project's own `locationName` names its group.
 */
export const groupProjects = (
  projects: readonly ProjectListRow[],
  locations: readonly TrustedLocation[],
): ProjectGroup[] => {
  const groups: ProjectGroup[] = locations.map(l => ({ name: l.name, displayPath: l.displayPath, projects: [] }));
  const outside: ProjectGroup = { name: null, displayPath: null, projects: [] };
  for (const project of projects) {
    let group = groups.find(g => g.displayPath !== null && g.displayPath === project.location);
    if (!group && project.location && locations.length === 0) {
      group = { name: project.locationName ?? project.location, displayPath: project.location, projects: [] };
      groups.push(group);
    }
    (group ?? outside).projects.push(project);
  }
  for (const group of [...groups, outside]) group.projects.sort((a, b) => a.name.localeCompare(b.name));
  return [...groups, outside].filter(g => g.projects.length > 0);
};

export interface ProjectListProps {
  /** The projects whose first folder the companion shows. */
  projects: readonly ProjectListRow[];
  locations: readonly TrustedLocation[];
  /** Whether the backend lists trusted folders (an empty list then means there is none). */
  folders?: boolean;
  current?: string;
  /** «Add a folder…», next to the title. */
  add?: ReactNode;
  /** «New project», next to the title. */
  newProject?: ReactNode;
  /** The projects with folders the companion does not show now: the group «Folders». */
  offline?: readonly ProjectListEntry[];
  /** The projects without a folder: the group «No folder», last. */
  withoutFolder?: readonly ProjectListEntry[];
  /**
   * The stand-in's projects while the companion is connected (demo-projects §4.7): a group of their own, titled and
   * said in the stand-in's words, before «No folder». They are not the companion's: an empty list still says how to add
   * a folder.
   */
  standIn?: { title: string; line: string; entries: readonly ProjectListEntry[] };
  /**
   * The folders no project holds that the person took away (project-parts §4.7): the group «Folders not in a project»,
   * with what can be done with each, before «No folder»; absent: none (or no companion — their paths are its).
   */
  freeFolders?: ReactNode;
  /** Whether an empty list says how to add a project (a companion stands behind it); absent: it does. */
  empty?: boolean;
  /** «Set up the companion» in the empty list; absent: none. */
  setUp?: ReactNode;
  /** In place of the projects left out while the companion is lost (`HiddenProjects`), first; absent: none. */
  hidden?: ReactNode;
  /** Each project's mark before its name (./ProjectMark.tsx); absent: none. */
  projectMarkOf?: (project: { id: string; name: string }) => ProjectMark;
  /**
   * A plain click on a row (no key held, the main button) opens the project where its settings say (project-settings
   * §4.8, `openProjectWhere`: «Own window» — its window); absent: the row's link, as before. A click with a key held is
   * the browser's, as for any link.
   */
  openWhere?: (id: string, asked: 'here') => void;
}

/**
 * A row of a project with no folder shown: its name, and why («Folder — needs the companion», «No folder», or the
 * stand-in's line).
 */
const EntryRow = ({
  entry,
  current,
  projectMarkOf,
  line,
  onClick,
}: {
  entry: ProjectListEntry;
  current?: string;
  projectMarkOf?: ProjectListProps['projectMarkOf'];
  /** A plain click: where its settings say (`openRow`); absent — the link's. */
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  /** What the row says instead (the stand-in's words); absent: by its folders. */
  line?: string;
}): ReactElement => (
  <li>
    <a
      className="kit-projects-item"
      href={routeHash({ section: 'projects', project: entry.id })}
      aria-current={entry.id === current ? 'page' : undefined}
      data-project-entity={entry.id}
      onClick={onClick}>
      {projectMarkOf && <ProjectMarkChip mark={projectMarkOf(entry)} size="row" />}
      <span className="kit-projects-item-name">{printable(entry.name)}</span>
      <span
        className="kit-projects-item-path"
        data-place={line !== undefined ? 'stand-in' : entry.folders > 0 ? 'offline' : 'none'}>
        {line !== undefined
          ? line
          : entry.folders > 0
            ? entry.folders > 1
              ? `${TEXT.projectEntity.folderOffline} ${TEXT.projectEntity.moreFolders(entry.folders - 1)}`
              : TEXT.projectEntity.folderOffline
            : TEXT.projectEntity.noFolder}
      </span>
    </a>
  </li>
);

/** A plain click on a row's link (the main button, no key held): the project opens where its settings say. */
const openRow =
  (openWhere: (id: string, asked: 'here') => void) =>
  (event: MouseEvent<HTMLAnchorElement>): void => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const id = event.currentTarget.getAttribute('data-project-entity');
    if (!id) return;
    event.preventDefault();
    openWhere(id, 'here');
  };

/** The names in the language's order of names, the same every time (`localeCompare`, then the id). */
const byName = (a: ProjectListEntry, b: ProjectListEntry): number =>
  a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1);

export const ProjectList = ({
  projects,
  locations,
  folders = false,
  current,
  add,
  newProject,
  offline = [],
  withoutFolder = [],
  standIn,
  freeFolders,
  empty = true,
  setUp,
  hidden,
  projectMarkOf,
  openWhere,
}: ProjectListProps): ReactElement => {
  const groups = groupProjects(projects, locations);
  const nothing = groups.length === 0 && offline.length === 0 && withoutFolder.length === 0;
  const onClick = openWhere && openRow(openWhere);
  return (
    <section className="kit-projects-home-part" aria-labelledby="projects-list-title">
      <div className="kit-projects-part-head">
        <h2 id="projects-list-title" className="kit-projects-part-title">
          {TEXT.projectsTitle}
        </h2>
        {newProject}
        {add}
      </div>
      {hidden}
      {nothing && empty ? (
        <div className="kit-projects-empty">
          <p>{TEXT.noProjects}</p>
          <code className="kit-projects-command">{TEXT.noProjectsCommand}</code>
          {setUp}
          {folders && locations.length === 0 && (
            <SaidNote said={{ text: TEXT.noFoldersYet, command: TEXT.noFoldersCommand }} tone="info" kind="trust" />
          )}
        </div>
      ) : (
        groups.map(group => (
          <div
            key={group.name ?? ''}
            className="kit-projects-group"
            role="group"
            aria-label={group.name === null ? TEXT.outsideFolders : printable(group.name)}>
            <h3 className="kit-projects-group-title">
              {group.name === null ? TEXT.outsideFolders : printable(group.name)}
              {group.displayPath && <span className="kit-projects-group-path">{printable(group.displayPath)}</span>}
            </h3>
            <ul className="kit-projects-list">
              {group.projects.map(project => (
                <li key={project.id}>
                  <a
                    className="kit-projects-item"
                    href={routeHash({ section: 'projects', project: project.id })}
                    aria-current={project.id === current ? 'page' : undefined}
                    data-state={project.state}
                    data-project-entity={project.id}
                    onClick={onClick}>
                    {projectMarkOf && <ProjectMarkChip mark={projectMarkOf(project)} size="row" />}
                    <span className="kit-projects-item-name">{printable(project.name)}</span>
                    <span className="kit-projects-item-path" title={printable(project.displayPath)}>
                      {printable(project.displayPath)}
                      {!!project.moreFolders && ` ${TEXT.projectEntity.moreFolders(project.moreFolders)}`}
                    </span>
                    <span className="kit-projects-item-meta">
                      {project.state === 'missing'
                        ? TEXT.projectMissing
                        : [
                            project.branch == null ? null : printable(project.branch),
                            project.class === 'mine' ? TEXT.classMine : TEXT.classView,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
      {offline.length > 0 && (
        <div className="kit-projects-group" role="group" aria-label={TEXT.projectEntity.folders} data-group="folders">
          <h3 className="kit-projects-group-title">{TEXT.projectEntity.folders}</h3>
          <ul className="kit-projects-list">
            {[...offline].sort(byName).map(entry => (
              <EntryRow
                key={entry.id}
                entry={entry}
                current={current}
                projectMarkOf={projectMarkOf}
                {...(onClick && { onClick })}
              />
            ))}
          </ul>
        </div>
      )}
      {standIn && standIn.entries.length > 0 && (
        <div className="kit-projects-group" role="group" aria-label={standIn.title} data-group="stand-in">
          <h3 className="kit-projects-group-title">{standIn.title}</h3>
          <ul className="kit-projects-list">
            {[...standIn.entries].sort(byName).map(entry => (
              <EntryRow
                key={entry.id}
                entry={entry}
                current={current}
                projectMarkOf={projectMarkOf}
                line={standIn.line}
                {...(onClick && { onClick })}
              />
            ))}
          </ul>
        </div>
      )}
      {freeFolders}
      {withoutFolder.length > 0 && (
        <div
          className="kit-projects-group"
          role="group"
          aria-label={TEXT.projectEntity.noFolder}
          data-group="no-folder">
          <h3 className="kit-projects-group-title">{TEXT.projectEntity.noFolder}</h3>
          <ul className="kit-projects-list">
            {[...withoutFolder].sort(byName).map(entry => (
              <EntryRow
                key={entry.id}
                entry={entry}
                current={current}
                projectMarkOf={projectMarkOf}
                {...(onClick && { onClick })}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

/**
 * The list's place while nothing stands behind it (no demo, no companion connected): where projects come from; under
 * the registry's projects when there are some (then without a title of its own), with «New project» when there are none.
 * With `said` a companion is connected and lists nothing yet: why, in its place.
 */
export const NoCompanionProjects = ({
  newProject,
  titled = true,
  setUp,
  hidden = 0,
  said,
}: {
  newProject?: ReactNode;
  titled?: boolean;
  /** «Set up the companion», under the sentence; absent: none. */
  setUp?: ReactNode;
  /** How many projects are left out while the companion is lost: said instead of the sentence (one message). */
  hidden?: number;
  /** Said instead of where projects come from, with nothing to set up: it waits for the browser's profile. */
  said?: string;
}): ReactElement => (
  <section
    className="kit-projects-home-part"
    {...(titled ? { 'aria-labelledby': 'projects-list-title' } : { 'aria-label': said ?? TEXT.noDemo.notConnected })}
    data-awaiting="">
    {titled && (
      <div className="kit-projects-part-head">
        <h2 id="projects-list-title" className="kit-projects-part-title">
          {TEXT.projectsTitle}
        </h2>
        {newProject}
      </div>
    )}
    {said !== undefined ? (
      <div className="kit-projects-empty">
        <p>{said}</p>
      </div>
    ) : hidden > 0 ? (
      <HiddenProjects count={hidden} setUp={setUp} />
    ) : (
      <div className="kit-projects-empty">
        <p>{TEXT.noDemo.projects}</p>
        {setUp}
      </div>
    )}
  </section>
);

/**
 * In place of the projects left out while the companion cannot be reached (projects-offline-hide, D105): how many, and
 * the way to connect it («Set up the companion»). They are back, with what they had, once it is.
 */
export const HiddenProjects = ({ count, setUp }: { count: number; setUp?: ReactNode }): ReactElement => (
  <div className="kit-projects-empty" role="status" data-projects-hidden={count}>
    <p>{TEXT.projectEntity.hiddenOffline(count)}</p>
    {setUp}
  </div>
);

/**
 * In the list's place while its source has not answered yet — at the first reading, and after the source changed (the
 * demo gave way to the companion, or back): «Loading…», never the projects of the source before.
 */
export const LoadingProjects = (): ReactElement => (
  <section className="kit-projects-home-part" aria-labelledby="projects-list-title" aria-busy="true" data-loading="">
    <div className="kit-projects-part-head">
      <h2 id="projects-list-title" className="kit-projects-part-title">
        {TEXT.projectsTitle}
      </h2>
    </div>
    <p className="kit-projects-note" role="status">
      {TEXT.loading}
    </p>
  </section>
);
