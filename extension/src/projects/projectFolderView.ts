/**
 * How a project with several folders shows them (D99, «как показывать несколько папок проекта» — the owner: «сделай оба
 * варианта»): `one` — one folder at a time, chosen with the folder button on the project's bar (project-parts §4.3);
 * `tree` — every folder in one tree, each a root of its own (project-folders-tree). Which a project uses is
 * project-settings' setting `folderView` (the project's own value, over the section's default, over the built-in
 * `tree`); the setting is shown once more than one view is built. An edition without the tree
 * (`Edition.projectFolderTree`) offers `one` alone, and a project set to `tree` is shown one folder at a time.
 *
 * No imports: the page and the settings read it.
 */
export type ProjectFolderView = 'one' | 'tree';

/** The views built; the first is what a project shows when its setting names none that is offered. */
export const PROJECT_FOLDER_VIEWS: readonly ProjectFolderView[] = ['one', 'tree'];

/** Whether a value is one of the views (a record read from storage says anything). */
export const isProjectFolderView = (value: unknown): value is ProjectFolderView => value === 'one' || value === 'tree';

/** The view a project uses: its setting, when it names a view that is offered (`views`, every built one); else the first. */
export const projectFolderViewOf = (
  setting?: unknown,
  views: readonly ProjectFolderView[] = PROJECT_FOLDER_VIEWS,
): ProjectFolderView => views.find(view => view === setting) ?? views[0] ?? 'one';

/** The views an edition offers: the tree only where it has it. */
export const offeredFolderViews = (tree: boolean): readonly ProjectFolderView[] =>
  tree ? PROJECT_FOLDER_VIEWS : PROJECT_FOLDER_VIEWS.filter(view => view !== 'tree');
