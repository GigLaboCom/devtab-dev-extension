/**
 * Which rows of the Git log's table stand out (an IDE's log, «Highlight»): the commits of the current branch on a
 * tinted background, the person's own with the author in bold, merges in the muted colour. Each is a highlighter (the
 * seam `RowHighlighter`) the person turns on or off in the menu over the table; all are on until turned off, and the
 * choice lasts until the page is closed (the seam `HighlightMemory`; never in the storage). The styles of the
 * highlighters on are put together, as an IDE's are; the row chosen and the row under the pointer keep their own
 * background over the tint (sections.css). What a row is comes with it from the companion: `onHead`, `mine`,
 * `parentCount` — nothing is worked out on the page.
 */
import { TEXT } from '../text';
import { useMemo, useSyncExternalStore } from 'react';
import type { GraphRow } from './types';

/** How a row stands out: the parts of the highlighters on, put together. */
export interface RowStyle {
  /** The row's background tinted (`--muted`): a commit of the current branch. */
  tinted?: boolean;
  /** The author in bold. */
  boldAuthor?: boolean;
  /** The subject and the author in the muted colour. */
  dimmed?: boolean;
  /** What the row's name adds for a screen reader. */
  said?: string;
}

/** A seam (AGENTS.md, "Replaceable Behavior"): one kind of row that stands out, and how. */
export interface RowHighlighter {
  /** Stable: the memory keeps the ids of the ones turned off. */
  readonly id: string;
  /** Its item in the menu. */
  label(): string;
  /** Its style for a row; null: the row is not one of its kind. */
  style(row: GraphRow): RowStyle | null;
}

/** A commit reachable from HEAD (`onHead`; HEAD detached as well): on the tinted background, and said. */
export const currentBranchHighlighter: RowHighlighter = {
  id: 'current-branch',
  label: () => TEXT.log.highlightCurrentBranch,
  style: row => (row.onHead ? { tinted: true, said: TEXT.log.rowOnCurrentBranch } : null),
};

/** The person's own commit (`mine`: the author's address is the repository's `user.email`): the author in bold. */
export const myCommitsHighlighter: RowHighlighter = {
  id: 'my-commits',
  label: () => TEXT.log.highlightMyCommits,
  style: row => (row.mine ? { boldAuthor: true } : null),
};

/** A merge (two parents or more in git, not in the graph): the subject and the author muted. */
export const mergeCommitsHighlighter: RowHighlighter = {
  id: 'merge-commits',
  label: () => TEXT.log.highlightMergeCommits,
  style: row => (row.parentCount >= 2 ? { dimmed: true } : null),
};

/** An IDE's three, in its menu's order. */
export const ideHighlighters: readonly RowHighlighter[] = [
  currentBranchHighlighter,
  myCommitsHighlighter,
  mergeCommitsHighlighter,
];

/** The style of a row: those of the highlighters not turned off, put together. */
export const styleOf = (row: GraphRow, highlighters: readonly RowHighlighter[], off: ReadonlySet<string>): RowStyle => {
  const style: RowStyle = {};
  for (const highlighter of highlighters) {
    if (off.has(highlighter.id)) continue;
    const part = highlighter.style(row);
    if (!part) continue;
    if (part.tinted) style.tinted = true;
    if (part.boldAuthor) style.boldAuthor = true;
    if (part.dimmed) style.dimmed = true;
    if (part.said) style.said = (style.said ?? '') + part.said;
  }
  return style;
};

/** A seam: where the highlighters turned off are kept. */
export interface HighlightMemory {
  /** The ids turned off: the same set until it changes. */
  off(): ReadonlySet<string>;
  set(off: ReadonlySet<string>): void;
  /** Returns the undo. */
  subscribe(listener: () => void): () => void;
}

/** In the page's memory: kept while the page is open — across projects and views —, gone when it is closed. */
export const pageMemory = (): HighlightMemory => {
  let off: ReadonlySet<string> = new Set();
  const listeners = new Set<() => void>();
  return {
    off: () => off,
    set(next) {
      off = new Set(next);
      for (const listener of [...listeners]) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

/** What the table and the menu take. */
export interface RowHighlights {
  highlighters: readonly RowHighlighter[];
  off: ReadonlySet<string>;
  turn(id: string, on: boolean): void;
  styleOf(row: GraphRow): RowStyle;
}

export const useRowHighlights = (highlighters: readonly RowHighlighter[], memory: HighlightMemory): RowHighlights => {
  const off = useSyncExternalStore(memory.subscribe, memory.off);
  return useMemo(
    () => ({
      highlighters,
      off,
      turn(id, on) {
        const next = new Set(memory.off());
        if (on) next.delete(id);
        else next.add(id);
        memory.set(next);
      },
      styleOf: row => styleOf(row, highlighters, off),
    }),
    [highlighters, memory, off],
  );
};
