/**
 * The Git log graph's filters: a part of the message (`text`), a part of the author's name or address (`author`) and the
 * scope's path (a file, with its renames, or a folder). The companion filters, never the page: a filtered snapshot
 * (`filtered: true`) holds only the commits that match, and an edge across the commits it hid goes to the nearest shown
 * ancestor and is dashed. Another filter or scope opens its own snapshot (./useGraph.ts), the table shown kept until it
 * comes; the chosen commit stays chosen when the new snapshot has it (`git.graph.find`), in the middle of the view, and
 * is let go quietly when it has not — its details stay on the right. A filter the companion refuses is said at its field.
 */
import { isCompanionError } from '@src/projects/types';
import type { GraphQuery } from './useGraph';

export type FilterField = 'text' | 'author' | 'path';

/** A filter the companion did not take: which one, and the page's words for it. */
export interface FieldError {
  field: FilterField;
  line: string;
}

/** The filter a refused `git.graph.open` names: `invalid-params` with `field` text or author, `invalid-path`; else null. */
export const filterFieldOf = (error: unknown): FilterField | null => {
  if (isCompanionError(error, 'invalid-path')) return 'path';
  if (!isCompanionError(error, 'invalid-params')) return null;
  const field = error.data?.field;
  return field === 'text' || field === 'author' ? field : null;
};

/**
 * Whether the table says that it shows only matching commits: a filtered snapshot of a filter of the person's. A project
 * in a folder of a larger repository is always filtered by that folder, and says nothing of it.
 */
export const filterNoted = (filtered: boolean, query: GraphQuery): boolean =>
  filtered && (!!query.text || !!query.author || query.path !== null);
