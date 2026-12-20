/**
 * Seam `ProjectLinkPlacement` (project-links) and the shapes of the tabs the opener (./open.ts) makes and finds: where
 * a tab just made for a project's link belongs. The default leaves it where the opener made it — right of the project's
 * tab; a tab group of the project can take its place with one line of the section's root (src/projects/behaviors.ts,
 * `placement: placeBesideProject`). Types and the seam only: no code that opens anything, no DOM, no React.
 */

/** The project a link is opened for. */
export interface ProjectLinkOwner {
  readonly id: string;
  readonly name: string;
}

/** A tab the opener made or found. */
export interface ProjectLinkTab {
  readonly id: number;
  readonly windowId: number;
}

/** The tab of the page that opens the link (the project's page), where it stands now. */
export interface ProjectLinkPageTab extends ProjectLinkTab {
  readonly index: number;
}

/**
 * Seam `ProjectLinkPlacement`: where a tab just made for a project's link belongs. Called once for every tab the
 * opener creates, right after it is created and before it is remembered; never for a tab brought forward. `page`: the
 * project page's own tab, or null when the page is not in a tab.
 */
export interface ProjectLinkPlacement {
  place(tab: ProjectLinkTab, project: ProjectLinkOwner, page: ProjectLinkPageTab | null): Promise<void>;
}

/** The default: the tab stays where it was made — next to the project's tab. */
export const placeBesideProject: ProjectLinkPlacement = { place: () => Promise.resolve() };
