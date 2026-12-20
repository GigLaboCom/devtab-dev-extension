/**
 * Seam `FolderViewSettings` (project-folders-tree §4.1) — the page's one way to project-settings' setting «Folders»
 * (`folderView`): which view a project with several folders shows, and the quick switch's write. It reads and writes
 * through project-settings' store (`ProjectSettingsStore`, ./projectSettings/store.ts), the one writer of the records:
 *
 *   `projects.settings.<project>` — the project's own value (none: «Default»); the switch changes this field alone, in
 *                                  the store's turn for the project (its Web Lock `devtab-project-settings:<id>`);
 *   `projects.defaults`          — the section's default (none: the built-in), written by Settings → «Project
 *                                  defaults» → «Folders», read here only.
 * Precedence: the project's own value, else the section's, else the built-in `tree` (`FOLDER_VIEW_BUILT_IN`, the
 * store's `PROJECT_SETTINGS_BUILT_IN.folderView`). A record of another version reads as having no value; the person's
 * choice writes a record of this version anew, as every choice of the store does.
 *
 * Never rejects; nothing is logged here (the store logs its own phrases).
 */
import { isProjectFolderView } from './projectFolderView';
import { isProjectId } from './projectId';
import { PROJECT_SETTINGS_BUILT_IN } from './projectSettings/settings';
import type { ProjectFolderView } from './projectFolderView';
import type { ProjectSettingsStore } from './projectSettings/store';

/** The view where neither the project nor the section says one. */
export const FOLDER_VIEW_BUILT_IN: ProjectFolderView = PROJECT_SETTINGS_BUILT_IN.folderView;

/** What is chosen for a project: its own value and the section's (null — none written). */
export interface FolderViewChoice {
  own: ProjectFolderView | null;
  section: ProjectFolderView | null;
}

/** The project's own value, over the section's, over the built-in. */
export const folderViewChosen = (choice: FolderViewChoice): ProjectFolderView =>
  choice.own ?? choice.section ?? FOLDER_VIEW_BUILT_IN;

export interface FolderViewSettings {
  /** What is chosen for the project now. */
  read(project: string): Promise<FolderViewChoice>;
  /** The project's own value written (the switch); false — not written (the storage refused). */
  setOwn(project: string, view: ProjectFolderView): Promise<boolean>;
  /** A change of any project's record or of the section's; gives back the unsubscribe. */
  watch(listener: () => void): () => void;
}

/** Over project-settings' store: the one writer of a project's settings and of the section's defaults. */
export const folderViewSettingsOver = (store: ProjectSettingsStore): FolderViewSettings => ({
  async read(project) {
    if (!isProjectId(project)) return { own: null, section: null };
    try {
      const [own, section] = await Promise.all([store.get(project), store.defaults()]);
      return { own: own?.folderView ?? null, section: section.folderView ?? null };
    } catch {
      return { own: null, section: null };
    }
  },
  async setOwn(project, view) {
    if (!isProjectId(project) || !isProjectFolderView(view)) return false;
    try {
      return (await store.set(project, { folderView: view })).ok;
    } catch {
      return false;
    }
  },
  watch(listener) {
    return store.watch(() => listener());
  },
});

/** The page's memory: the tests. `refuse` — the switch's write fails (a full storage). */
export const memoryFolderViewSettings = (
  start: { own?: Readonly<Record<string, ProjectFolderView>>; section?: ProjectFolderView | null } = {},
): FolderViewSettings & {
  readonly own: Map<string, ProjectFolderView>;
  section: ProjectFolderView | null;
  refuse: boolean;
  /** The section's default changed (Settings, in a test). */
  setSection(view: ProjectFolderView | null): void;
} => {
  const listeners = new Set<() => void>();
  const tell = (): void => listeners.forEach(listener => listener());
  const store = {
    own: new Map(Object.entries(start.own ?? {})),
    section: start.section ?? null,
    refuse: false,
    read: (project: string) =>
      Promise.resolve({ own: store.own.get(project) ?? null, section: store.section } as FolderViewChoice),
    setOwn: (project: string, view: ProjectFolderView) => {
      if (store.refuse || !isProjectId(project)) return Promise.resolve(false);
      store.own.set(project, view);
      tell();
      return Promise.resolve(true);
    },
    watch: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    setSection: (view: ProjectFolderView | null) => {
      store.section = view;
      tell();
    },
  };
  return store;
};
