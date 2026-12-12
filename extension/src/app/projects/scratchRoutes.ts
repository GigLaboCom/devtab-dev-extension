/**
 * Seam `ScratchRoutes` (docs/replaceable-behaviors.md): where the list of scratches and a scratch are, as the Scratches
 * group's links and a scratch's bar name them, and how the page goes there. In the extension they are the Projects
 * section's addresses (`#/projects`, `#/projects/scratches/<id>`, ../route.ts) and the way back reads «All projects»;
 * the product site's scratches page (packages/tools/web, `mountScratches`) has its own, within the page.
 */
import { TEXT } from './text';
import { go, routeHash } from '../route';

export interface ScratchRoutes {
  /** The list of scratches: the way back from a scratch. */
  readonly list: string;
  /** What the way back to the list reads. */
  readonly listLabel: string;
  /** A scratch's address. */
  scratch(id: string): string;
  /** Shows one of these addresses (a scratch made, opened from its menu, or deleted). */
  go(href: string): void;
}

/** The Projects section's addresses: the scratches are on its home, a scratch at `#/projects/scratches/<id>`. */
export const sectionScratchRoutes = (): ScratchRoutes => ({
  list: routeHash({ section: 'projects' }),
  listLabel: TEXT.allProjects,
  scratch: id => routeHash({ section: 'projects', scratch: id }),
  go,
});
