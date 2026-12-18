/**
 * What the Projects section shows for its address (project-entity §4.6), read by the registry of projects
 * (./projectEntities.ts) — pure, so the page and its tests read it the same way.
 *
 * `shownProjectEntities` puts together the projects the page knows now: the registry's (its names following their first
 * folder as the backend shown now lists it), and the folders that backend lists that no project holds yet (the
 * registry takes them at its next `reconcile`) — the companion's, or the demo's while the demo is shown: the demo's
 * projects are the registry's like any (demo-projects, D100). Where the registry cannot be read the section works by
 * the companion's list, as before, and by the recent list (with the demo's beside it) while no companion is connected.
 *
 * `resolveProjectRoute` says what an address shows: a folder's page — one of the project's folders at a time
 * (project-parts §4.3): the one the address names after `~`, else the one chosen in it last, else its first — when the
 * backend it is of shows it (the stand-in's folders the demo, every other the companion); the project's parts (no
 * folder; the folder shown without the companion; a stand-in's folder while the companion is connected); the new
 * project's page; the section's home (with «not here any more» for an id no one knows, or «{folder} is not in a
 * project.» for a folder the person took from every project); another address in this one's place (a second name, a
 * folder's id, a folder the project does not hold, a `~` a project with one folder never has); or nothing yet while
 * what decides it is being read. Nothing is written by an address: the page only replaces it.
 */
import { cleanProjectName, PROJECT_NAME_MAX, projectForFolderIn, shownFolderOf } from './projectEntities';
import { isFolderId } from './projectId';
import type { ProjectEntity } from './projectEntities';
import type { RecentProject } from './recentProjects';
import type { ProjectSummary } from './types';

/** A project the page shows: a registry's, or a folder the registry takes next. */
export type ShownProjectEntity = ProjectEntity;

export interface ShownProjectEntitiesInput {
  /** The registry's projects; null — it cannot be read; undefined — there is none (or not read yet). */
  registry: readonly ProjectEntity[] | null | undefined;
  /** The folders the backend shown now lists (the companion's, held too, or the demo's); null — none, or not read yet. */
  listed: readonly ProjectSummary[] | null;
  /** The recent list: what the section knows of projects with no registry and no companion. */
  recent: readonly RecentProject[];
  /** Whether `listed` is the stand-in's (the demo shown): with no registry, the recent projects stay beside it. */
  standInListed?: boolean;
  /** The folders the person took from every project (project-parts §4.6): never a project the registry takes next. */
  detached?: readonly string[];
}

/** A project a backend's folder is, in the page's memory (not kept): its id, its name, the folder itself. */
const folderEntity = (folder: { id: string; name: string }): ProjectEntity => ({
  id: folder.id,
  name: cleanProjectName(folder.name, PROJECT_NAME_MAX) || folder.id,
  named: false,
  made: 'companion',
  created: 0,
  folders: [{ id: folder.id }],
});

/** Every project the page knows now, in the registry's order, then the folders it takes next. */
export const shownProjectEntities = ({
  registry,
  listed,
  recent,
  standInListed = false,
  detached = [],
}: ShownProjectEntitiesInput): ShownProjectEntity[] => {
  const names = new Map((listed ?? []).map(f => [f.id, f.name]));
  if (registry) {
    // A name the person did not give is the first folder's as the backend says it now.
    const shown: ShownProjectEntity[] = registry.map(entity => {
      const first = entity.named ? undefined : entity.folders[0];
      const name = first ? names.get(first.id) : undefined;
      const clean = name === undefined ? '' : cleanProjectName(name, PROJECT_NAME_MAX);
      return clean && clean !== entity.name ? { ...entity, name: clean } : entity;
    });
    const held = new Set([...shown.flatMap(p => p.folders.map(f => f.id)), ...detached]);
    const ids = new Set(shown.map(p => p.id));
    for (const folder of listed ?? [])
      if (!held.has(folder.id) && !ids.has(folder.id)) shown.push(folderEntity(folder));
    return shown;
  }
  if (listed && !standInListed) return listed.map(folderEntity);
  const recentOnes = recent.filter(r => isFolderId(r.id) && !names.has(r.id)).map(folderEntity);
  return [...recentOnes, ...(listed ?? []).map(folderEntity)];
};

/** What the address shows. */
export type ProjectRouteView =
  /** The new project's page (`#/projects/new`). */
  | { show: 'new' }
  /**
   * The section's home; `gone` — the address named a project no one knows; `detached` — a folder no project holds now,
   * which the person took away (project-parts §4.10).
   */
  | { show: 'home'; gone?: true; detached?: string }
  /** What decides it is being read (the registry, the backend's list, the folder chosen last): the page waits. */
  | { show: 'wait' }
  /** One folder's page of the project (project-parts §4.3): the backend's record of the folder shown. */
  | { show: 'folder'; entity: ShownProjectEntity; folder: ProjectSummary }
  /**
   * The project's parts: `none` — no folder (a path in the address goes); `offline` — the folder shown needs the
   * companion; `standIn` — it is the stand-in's (the demo's), and the companion is connected; `unlisted` — the backend
   * does not list it now. `folder` — the folder that would be shown.
   */
  | {
      show: 'parts';
      entity: ShownProjectEntity;
      folders: 'none' | 'offline' | 'standIn' | 'unlisted';
      folder?: string;
    }
  /**
   * Another address in this one's place, the path kept (project-parts §4.9, §4.10): a second name's project, the project
   * a folder's id opens, the folder shown in place of one the project does not hold, no `~` for one folder.
   */
  | { show: 'redirect'; project: string; folder?: string };

/**
 * D102, «Show in Projects» from the terminal: the address that shows a folder's path — the project whose terminal
 * panel asked (`home`) when it holds the folder; else the folder named after itself (`<folder>~<folder>`), so that
 * `resolveProjectRoute` gives a project of the registry with that id and folder, or the project the folder's rule gives
 * (project-parts §4.10), or says the folder is in no project.
 */
export const revealRoute = (
  entities: readonly ShownProjectEntity[],
  folder: string,
  home?: string,
): { project: string; folder: string } =>
  home !== undefined && entities.some(p => p.id === home && p.folders.some(f => f.id === folder))
    ? { project: home, folder }
    : { project: folder, folder };

export interface ProjectRouteInput {
  /** The address's project (`#/projects/<id>`), or none. */
  project?: string;
  /** The address's folder (`#/projects/<id>~<folder>`), or none. */
  folder?: string;
  /**
   * The folder chosen last in a project (`projects.shownFolder.<id>`, project-parts §4.3): asked only of a project with
   * several folders and no folder in the address; undefined — not read yet (the page waits); null — none.
   */
  chosen?: (project: string) => string | null | undefined;
  /** The project a second name leads to (project-parts §4.9); absent: none is one. */
  alias?: (id: string) => string | null;
  /** The folders the person took from every project (project-parts §4.6); absent: none. */
  detached?: readonly string[];
  /** The project the tab showed last: a folder's address opens it when it holds the folder (§4.10). */
  here?: string;
  /** `#/projects/new`. */
  newProject?: boolean;
  /** Every project the page knows now (`shownProjectEntities`). */
  entities: readonly ShownProjectEntity[];
  /** Whether the registry has answered (or there is none). */
  registryRead: boolean;
  /** What shows folders now: the companion (held too), the demo, or nothing. */
  backend: 'companion' | 'demo' | 'none';
  /** The connection's first answer is not in yet: a project with folders waits for it rather than show it offline. */
  connecting?: boolean;
  /** The folders it lists; null — not read yet. */
  listed: readonly ProjectSummary[] | null;
  /** The recent list, for an id of a folder some projects hold. */
  recent: readonly RecentProject[];
  /** Whether a folder is the stand-in's (the demo's): the demo shows it, never the companion; absent: none is. */
  standIn?: (folder: string) => boolean;
}

export const resolveProjectRoute = ({
  project,
  folder: asked,
  chosen,
  alias,
  detached = [],
  here,
  newProject,
  entities,
  registryRead,
  backend,
  connecting = false,
  listed,
  recent,
  standIn,
}: ProjectRouteInput): ProjectRouteView => {
  if (newProject) return { show: 'new' };
  if (!project) return { show: 'home' };
  const entity = entities.find(p => p.id === project);
  if (entity) {
    const count = entity.folders.length;
    if (count === 0) return asked ? { show: 'redirect', project } : { show: 'parts', entity, folders: 'none' };
    const holds = !!asked && entity.folders.some(f => f.id === asked);
    // No folder in the address: the one chosen last, read first where there are several to choose from.
    const kept = count > 1 && !holds && chosen ? chosen(entity.id) : null;
    if (kept === undefined) return { show: 'wait' };
    const shown = shownFolderOf(entity, asked, kept)!;
    // A folder it does not hold, or one named of a project with one folder: the address it should have.
    if (asked && (!holds || count === 1)) return { show: 'redirect', project, ...(count > 1 && { folder: shown }) };
    // The stand-in's folders are the demo's to show; every other folder is the companion's, even while the demo shows.
    const source = standIn?.(shown) ? 'demo' : 'companion';
    if (backend !== source) {
      if (source === 'demo') return { show: 'parts', entity, folders: 'standIn', folder: shown };
      return connecting ? { show: 'wait' } : { show: 'parts', entity, folders: 'offline', folder: shown };
    }
    if (listed === null) return { show: 'wait' };
    const record = listed.find(f => f.id === shown);
    return record
      ? { show: 'folder', entity, folder: record }
      : { show: 'parts', entity, folders: 'unlisted', folder: shown };
  }
  // A project's second name: the project it went into, the folder and the path kept (§4.9).
  const into = alias?.(project);
  if (into && entities.some(p => p.id === into))
    return { show: 'redirect', project: into, ...(asked && { folder: asked }) };
  if (!registryRead || (backend !== 'none' && listed === null)) return { show: 'wait' };
  // A folder's id: the project the rule gives (§4.10) — this tab's, the latest recent one, the one of its id, by name.
  const holder = isFolderId(project)
    ? projectForFolderIn(entities, project, { ...(here !== undefined && { here }), recent: recent.map(r => r.id) })
    : null;
  if (holder) return { show: 'redirect', project: holder.id, ...(holder.folders.length > 1 && { folder: project }) };
  if (detached.includes(project)) return { show: 'home', detached: project };
  return { show: 'home', gone: true };
};
