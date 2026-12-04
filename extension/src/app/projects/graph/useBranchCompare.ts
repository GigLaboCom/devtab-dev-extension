/**
 * What the Git log needs to offer two branches against each other (./BranchCompare.tsx): the snapshot without a filter
 * (./usePlainSnapshot.ts), its branches, the items of a row's menu («Compare {branch} with {current}») and what the
 * fields start with. Nothing is offered without `git.graph.compare`, or when the project is a folder inside its
 * repository (every snapshot of it is filtered). A table the person filtered offers the comparison before the snapshot
 * without a filter is opened — it is opened when the comparison is shown — its rows' labels and current branch standing
 * for the branches until then.
 */
import { branchesOf, defaultPair, menuBranches } from './branchRules';
import { MAX_GRAPH_WINDOW } from './rowStore';
import { usePlainSnapshot } from './usePlainSnapshot';
import { TEXT, printable } from '../text';
import { useMemo } from 'react';
import type { ComparedBranch } from './branchRules';
import type { Graph } from './useGraph';
import type { PlainSnapshot, TableSnapshot } from './usePlainSnapshot';
import type { GraphLimits, GraphRef } from '@src/projects/types';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';

export interface BranchCompareOffer {
  plain: PlainSnapshot;
  branches: readonly ComparedBranch[];
  /** «Compare branches…» is offered. */
  offered: boolean;
  /** `welcome.limits.maxGraphWindow`. */
  window: number;
  /** The plain snapshot went stale: opened again. */
  reopen(): void;
  /** A row's menu items for its branches; none without a current branch. */
  menuItems(refs: readonly GraphRef[], compare: (a: string, b: string) => void): ContextMenuEntry[];
  /** What «Branch» and «Against» start with. */
  pair(main: string | null): { a: string; b: string };
}

export const useBranchCompare = ({
  table,
  graph,
  limits,
  enabled,
  wanted,
  onError,
}: {
  /** The table's snapshot. */
  table: TableSnapshot | undefined;
  graph: Graph;
  limits: GraphLimits | undefined;
  /** The companion offers `git.graph.compare` (and the table). */
  enabled: boolean;
  /** The comparison is shown. */
  wanted: boolean;
  onError(error: unknown): void;
}): BranchCompareOffer => {
  const window = limits?.maxGraphWindow ?? MAX_GRAPH_WINDOW;
  const { plain, reopen } = usePlainSnapshot({
    table,
    window,
    enabled,
    wanted,
    reloadTable: graph.reload,
    onError,
  });
  const branches = useMemo(() => (plain.kind === 'open' ? branchesOf(plain.refs) : []), [plain]);
  // Not opened yet: the filtered table's labels and its current branch stand for the branches of the menu.
  const open = plain.kind === 'unknown' ? (table?.open ?? null) : null;
  const named = useMemo(
    () =>
      open
        ? branchesOf([
            ...open.refs,
            ...(open.current ? [{ name: open.current, kind: 'local' as const, current: true, row: 0 }] : []),
          ])
        : branches,
    [open, branches],
  );
  const current = plain.kind === 'open' ? plain.current : (open?.current ?? null);
  return {
    plain,
    branches,
    offered: plain.kind === 'unknown' || (plain.kind === 'open' && branches.length > 0),
    window,
    reopen,
    menuItems: (refs, compare) => {
      const names = current === null ? [] : menuBranches(refs, named, current);
      return names.length === 0
        ? []
        : [
            'separator',
            ...names.map(name => ({
              id: `compare-branch:${name}`,
              label: TEXT.log.compareBranchWith(printable(name), printable(current!)),
              onSelect: () => compare(name, current!),
            })),
          ];
    },
    pair: main => defaultPair(branches, current, main),
  };
};
