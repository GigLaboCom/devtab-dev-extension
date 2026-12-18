/**
 * The parts of a project this section knows (project-parts §4.14, seam `ProjectPartHandlers`,
 * src/projects/projectParts.ts), made from the section's seams: what becomes of each when two projects merge, and when
 * a project goes.
 *
 *   links        `from`'s links join `into`'s with their ids (`ProjectLinks.adopt`): `into`'s first, an address there
 *                already once, past the limit left out — the dialog says how many of each
 *   link-tabs    the tabs remembered for the links that came with their ids follow them (a session's memory); a gone
 *                project's are forgotten
 *   mark         the mark chosen for `into` stays; when it has none, the one chosen for `from` is its
 *   tab-group    the service worker's queue makes `from`'s groups `into`'s (`projectTabGroup/merge`); not undone
 *   shown-folder `into`'s stays (a record under the project's prefix: it goes and comes back with the project)
 *   folder-views the one-tree view's collapsed roots and tiles: `into`'s stay; what it has none of comes from `from`
 *   profile      the editor profile chosen for `into` stays; when it has none, the one chosen for `from` is its; a gone
 *                project's choice goes (only where the edition keeps profiles)
 *   settings     `into`'s word on each setting stays; where it says nothing, `from`'s (project-settings §4.7) — the
 *                dialog says so when `from` has settings of its own; the record goes with the project's own
 *   folder-memory a folder `into` keeps no own memory of takes `from`'s own copy (project-settings §4.11); a folder taken
 *                from the project takes the pair's own copy with it, «Undo» brings it back
 */
import { TEXT, printable } from './text';
import { chooseForProject } from '@src/editorSettings/profiles';
import { PROJECT_LINKS_MAX } from '@src/projects/projectLinks/store';
import { folderMemoryPart } from '@src/projects/projectSettings/folderMemory';
import { projectSettingsPart } from '@src/projects/projectSettings/part';
import type { EditorProfilesStore } from '@src/editorSettings/profilesStore';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectPartHandler, ProjectPartHandlers } from '@src/projects/projectParts';
import type { PanelTiles } from '@src/projects/tiles';

/** A project's name, as the dialog names it. */
type NameOf = (id: string) => string;

const linksPart = (behaviors: ProjectsBehaviors): ProjectPartHandler | null => {
  const store = behaviors.projectLinks?.store;
  if (!store) return null;
  return {
    id: 'links',
    async describe(into, from) {
      const [mine, theirs] = await Promise.all([store.list(into), store.list(from)]);
      if (theirs.length === 0) return null;
      const urls = new Set(mine.map(l => l.url));
      let count = mine.length;
      let moving = 0;
      let here = 0;
      let left = 0;
      for (const link of theirs)
        if (urls.has(link.url)) here += 1;
        else if (count >= PROJECT_LINKS_MAX) left += 1;
        else {
          urls.add(link.url);
          count += 1;
          moving += 1;
        }
      const line = TEXT.projectParts.mergeLinks(moving, here);
      return left > 0 ? `${line} ${TEXT.projectParts.mergeLinksLeft(left, PROJECT_LINKS_MAX)}` : line;
    },
    async merge(from, into) {
      const theirs = await store.list(from);
      if (theirs.length > 0) await store.adopt(into, theirs);
    },
    // The record goes with the project's own (`projects.links.<id>`).
    forget: () => Promise.resolve(),
  };
};

const linkTabsPart = (behaviors: ProjectsBehaviors): ProjectPartHandler | null => {
  const links = behaviors.projectLinks;
  if (!links) return null;
  return {
    id: 'link-tabs',
    async merge(from, into) {
      const [tabs, theirs, mine] = await Promise.all([
        links.tabs.of(from),
        links.store.list(from),
        links.store.list(into),
      ]);
      // A link that came with its id (the same address under it now): its tab is the merged-into project's.
      for (const [id, tab] of tabs) {
        const was = theirs.find(l => l.id === id);
        if (was && mine.some(l => l.id === id && l.url === was.url)) await links.tabs.set(into, id, tab);
      }
      await links.tabs.forgetProject(from);
    },
    forget: id => links.tabs.forgetProject(id),
    async keep(id) {
      const tabs = await links.tabs.of(id);
      return async () => {
        await links.tabs.forgetProject(id);
        for (const [link, tab] of tabs) await links.tabs.set(id, link, tab);
      };
    },
  };
};

const markPart = (behaviors: ProjectsBehaviors, nameOf: NameOf): ProjectPartHandler | null => {
  const marks = behaviors.projectMarks;
  if (!marks) return null;
  return {
    id: 'mark',
    async describe(into, from) {
      const [mine, theirs] = await Promise.all([marks.get(into), marks.get(from)]);
      const project = printable(nameOf(into));
      return !mine && theirs
        ? TEXT.projectParts.mergeKeepsName(project, printable(nameOf(from)))
        : TEXT.projectParts.mergeKeeps(project);
    },
    async merge(from, into) {
      const [mine, theirs] = await Promise.all([marks.get(into), marks.get(from)]);
      if (!mine && theirs) await marks.set(into, theirs);
    },
    // The record goes with the project's own (`projects.mark.<id>`).
    forget: () => Promise.resolve(),
  };
};

const tabGroupPart = (behaviors: ProjectsBehaviors): ProjectPartHandler | null => {
  const merge = behaviors.tabGroupMerge;
  if (!merge) return null;
  return {
    id: 'tab-group',
    async merge(from, into) {
      await merge(from, into);
    },
    // The worker forgets a group nobody's page names when it is next asked for it.
    forget: () => Promise.resolve(),
  };
};

/** `into`'s stays; its record (`projects.shownFolder.<id>`) goes and comes back with the project's own. */
const shownFolderPart: ProjectPartHandler = {
  id: 'shown-folder',
  merge: () => Promise.resolve(),
  forget: () => Promise.resolve(),
};

/**
 * The one-tree view of a project's folders (project-folders-tree §4.8): `into`'s collapsed roots and tiles stay; what
 * it has none of comes from `from`. Both records are the project's own (`projects.treeRoots.<id>`,
 * `projects.treeTiles.<id>`): they go and come back with the project.
 */
const folderViewsPart = (behaviors: ProjectsBehaviors): ProjectPartHandler | null => {
  const roots = behaviors.treeRoots;
  const tiles = behaviors.treeTilesMemory;
  if (!roots && !tiles) return null;
  return {
    id: 'folder-views',
    async merge(from, into) {
      if (roots && (await roots.get(into)) === null) {
        const theirs = await roots.get(from);
        if (theirs !== null) await roots.set(into, theirs);
      }
      if (tiles && (await tiles.load(into)) === null) {
        const theirs = await tiles.load(from);
        // Checked as it is read, as any tiles are (`normalizeTiles`).
        if (theirs !== null) tiles.save(into, theirs as PanelTiles);
      }
    },
    forget: () => Promise.resolve(),
  };
};

/** The editor profile chosen for a project (D39), where the edition keeps profiles. */
export const editorProfilePart = (profiles: EditorProfilesStore): ProjectPartHandler => ({
  id: 'profile',
  async merge(from, into) {
    const record = await profiles.load();
    const theirs = record.projects[from];
    if (theirs === undefined) return;
    const taken = record.projects[into] === undefined ? chooseForProject(record, into, theirs) : record;
    await profiles.save(chooseForProject(taken, from, null));
  },
  async forget(id) {
    const record = await profiles.load();
    if (record.projects[id] !== undefined) await profiles.save(chooseForProject(record, id, null));
  },
  async keep(id) {
    const chosen = (await profiles.load()).projects[id] ?? null;
    return async () => {
      const record = await profiles.load();
      if ((record.projects[id] ?? null) !== chosen) await profiles.save(chooseForProject(record, id, chosen));
    };
  },
});

/**
 * The parts of a project in this section, in the order a merge walks them: the links before the tabs remembered for
 * them. `nameOf` — a project's name as the dialog says it; `extra` — the parts the page adds (the editor's profile).
 */
export const projectPartHandlers = (
  behaviors: ProjectsBehaviors,
  nameOf: NameOf = id => id,
  extra: ProjectPartHandlers = [],
): ProjectPartHandlers =>
  [
    linksPart(behaviors),
    linkTabsPart(behaviors),
    markPart(behaviors, nameOf),
    tabGroupPart(behaviors),
    shownFolderPart,
    behaviors.projectSettings
      ? projectSettingsPart(behaviors.projectSettings, (into, from) =>
          TEXT.projectSettings.merge(printable(nameOf(into)), printable(nameOf(from))),
        )
      : null,
    behaviors.folderMemory ? folderMemoryPart(behaviors.folderMemory) : null,
    folderViewsPart(behaviors),
    ...extra,
  ].filter((part): part is ProjectPartHandler => part !== null);
