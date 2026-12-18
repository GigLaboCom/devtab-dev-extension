/**
 * How a project with several folders shows them (D99, «как показывать несколько папок проекта» — the owner: «сделай оба
 * варианта»): `one` — one folder at a time, chosen with the folder button on the project's bar (project-parts §4.3);
 * `tree` — every folder in one tree (project-folders-tree, not built yet: it adds `tree` to `PROJECT_FOLDER_VIEWS`).
 * Which a project uses is project-settings' setting `folderView`; while only one view is built the setting is hidden.
 *
 * No imports: the page and the settings read it.
 */
export type ProjectFolderView = 'one' | 'tree';

/** The views built, the default first. */
export const PROJECT_FOLDER_VIEWS: readonly ProjectFolderView[] = ['one'];

/** The view a project uses: its setting, when it names a view that is built; else the first. */
export const projectFolderViewOf = (setting?: unknown): ProjectFolderView =>
  PROJECT_FOLDER_VIEWS.find(view => view === setting) ?? PROJECT_FOLDER_VIEWS[0]!;
