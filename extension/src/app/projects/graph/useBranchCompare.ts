/**
 * What the Git log needs to offer two branches against each other (./BranchCompare.tsx): the snapshot without a filter
 * (./usePlainSnapshot.ts), its branches, the items of a row's menu («Compare {branch} with {current}») and what the
 * fields start with. Nothing is offered without `git.graph.compare`, or when the project is a folder inside its
 * repository (every snapshot of it is filtered).
 */
import { branchesOf, defaultPair, menuBranches } from './branchRules';
import { MAX_GRAPH_WINDOW } from './rowStore';
import { usePlainSnapshot } from './usePlainSnapshot';
import { TEXT, printable } from '../text';
import { useMemo } from 'react';
import type { ComparedBranch } from './branchRules';
import type { Graph } from './useGraph';
import type { PlainSnapshot } from './usePlainSnapshot';
import type { ProjectBackend } from '@src/projects/backend';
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
  backend,
  project,
  graph,
  limits,
  enabled,
  onError,
}: {
  backend: ProjectBackend;
  project: string;
  graph: Graph;
  limits: GraphLimits | undefined;
  /** The companion offers `git.graph.compare` (and the table). */
  enabled: boolean;
  onError(error: unknown): void;
}): BranchCompareOffer => {
  const window = limits?.maxGraphWindow ?? MAX_GRAPH_WINDOW;
  const { plain, reopen } = usePlainSnapshot({
    backend,
    project,
    state: graph.state,
    order: graph.order,
    window,
    enabled,
    reloadTable: graph.reload,
    onError,
  });
  const branches = useMemo(() => (plain.kind === 'open' ? branchesOf(plain.refs) : []), [plain]);
  const current = plain.kind === 'open' ? plain.current : null;
  return {
    plain,
    branches,
    offered: plain.kind === 'open' && branches.length > 0,
    window,
    reopen,
    menuItems: (refs, compare) => {
      const names = current === null ? [] : menuBranches(refs, branches, current);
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
