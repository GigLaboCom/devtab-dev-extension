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
 * `resolveProjectRoute` says what an address shows: a folder's page (the project's first folder, when its id is the
 * project's own and the backend it is of shows it — the stand-in's folders the demo, every other the companion), the
 * project's parts (no folder; its folders without the companion; a stand-in's folder while the companion is
 * connected; a first folder of another id, which this page does not open), the new project's page, the section's home
 * (with «not here any more» for an id no one knows), or nothing yet while what decides it is being read. Nothing is
 * written by an address.
 */
import { cleanProjectName, openedFolder, PROJECT_NAME_MAX, projectsOfFolderIn } from './projectEntities';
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
    const held = new Set(shown.flatMap(p => p.folders.map(f => f.id)));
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
  /** The section's home; `gone` — the address named a project no one knows. */
  | { show: 'home'; gone?: true }
  /** What decides it is being read (the registry, the backend's list): the page waits. */
  | { show: 'wait' }
  /** The project's first folder's page: the backend's record of it (its id is the project's). */
  | { show: 'folder'; entity: ShownProjectEntity; folder: ProjectSummary }
  /**
   * The project's parts: `none` — no folder (a path in the address goes); `offline` — its folders need the companion;
   * `standIn` — its folder is the stand-in's (the demo's), and the companion is connected; `newer` — its first folder is
   * not of its own id, which this page does not open; `unlisted` — the backend lists none of its folders now.
   */
  | {
      show: 'parts';
      entity: ShownProjectEntity;
      folders: 'none' | 'offline' | 'standIn' | 'newer' | 'unlisted';
    }
  /** An id that is no project's, of a folder some projects hold: the first of them by the recent list. */
  | { show: 'other'; id: string };

export interface ProjectRouteInput {
  /** The address's project (`#/projects/<id>`), or none. */
  project?: string;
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
    const first = entity.folders[0];
    if (!first) return { show: 'parts', entity, folders: 'none' };
    // The stand-in's folders are the demo's to show; every other folder is the companion's, even while the demo shows.
    const source = standIn?.(first.id) ? 'demo' : 'companion';
    if (backend !== source) {
      if (source === 'demo') return { show: 'parts', entity, folders: 'standIn' };
      return connecting ? { show: 'wait' } : { show: 'parts', entity, folders: 'offline' };
    }
    if (listed === null) return { show: 'wait' };
    const opened = openedFolder(entity);
    if (!opened) return { show: 'parts', entity, folders: 'newer' };
    const folder = listed.find(f => f.id === opened.id);
    return folder ? { show: 'folder', entity, folder } : { show: 'parts', entity, folders: 'unlisted' };
  }
  if (!registryRead || (backend !== 'none' && listed === null)) return { show: 'wait' };
  const holders = projectsOfFolderIn(entities, project);
  if (holders.length > 0) {
    const order = new Map(recent.map((r, i) => [r.id, i]));
    const first = [...holders].sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity))[0]!;
    return { show: 'other', id: first.id };
  }
  return { show: 'home', gone: true };
};
