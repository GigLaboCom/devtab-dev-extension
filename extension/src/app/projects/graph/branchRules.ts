/**
 * Two branches against each other (`git.graph.compare`), as pure rules: which branches can be compared (the local and
 * remote ones of a snapshot without a filter, in the order of labels), what the fields start with, what a row's menu
 * offers, and which rows of a list of commits to ask for (`git.graph.rows {list}`) as it is scrolled. The companion
 * works out what each branch reaches; the page only names the two heads and shows the rows it answers.
 */
import { inLabelOrder } from './labels';
import { listBatches, MAX_LIST_RUNS } from './listRows';
import type { GraphRef, GraphRefAt } from '@src/projects/types';

/** Menu items «Compare {branch} with {current}» on one row at most; the rest through «Compare branches…». */
export const MAX_COMPARE_MENU_ITEMS = 5;
/** The shared commit's subject is cut to this many characters (code points). */
export const BASE_SUMMARY_CHARS = 60;

/** A branch the fields offer: its name, local or remote, and its head's row in the snapshot. */
export interface ComparedBranch {
  name: string;
  kind: 'local' | 'remote';
  row: number;
  current: boolean;
}

const isBranch = (ref: GraphRef): ref is GraphRef & { kind: 'local' | 'remote' } =>
  ref.kind === 'local' || ref.kind === 'remote';

/** The snapshot's branches, local and remote, in the order of labels; each name once. */
export const branchesOf = (refs: readonly GraphRefAt[]): ComparedBranch[] => {
  const seen = new Set<string>();
  const out: ComparedBranch[] = [];
  for (const ref of inLabelOrder(refs.filter(isBranch)) as (GraphRefAt & { kind: 'local' | 'remote' })[]) {
    if (seen.has(ref.name)) continue;
    seen.add(ref.name);
    out.push({ name: ref.name, kind: ref.kind, row: ref.row, current: ref.current });
  }
  return out;
};

/** What «Branch» and «Against» start with: the current branch, and `main` (`git.refs.main`) unless it is current. */
export const defaultPair = (
  branches: readonly ComparedBranch[],
  current: string | null,
  main: string | null,
): { a: string; b: string } => {
  const has = (name: string | null): name is string => name !== null && branches.some(b => b.name === name);
  return { a: has(current) ? current : '', b: has(main) && main !== current ? main : '' };
};

/** The branches a row's menu offers to compare with the current one: its own but the current, at most five. */
export const menuBranches = (
  rowRefs: readonly GraphRef[],
  branches: readonly ComparedBranch[],
  current: string | null,
): string[] => {
  if (current === null || !branches.some(b => b.name === current)) return [];
  const known = new Set(branches.map(b => b.name));
  return inLabelOrder(rowRefs.filter(isBranch))
    .map(ref => ref.name)
    .filter((name, i, all) => name !== current && known.has(name) && all.indexOf(name) === i)
    .slice(0, MAX_COMPARE_MENU_ITEMS);
};

/** A subject cut to `BASE_SUMMARY_CHARS` characters, the last of them `…` when it was longer. */
export const shortSubject = (summary: string): string => {
  const chars = [...summary];
  return chars.length <= BASE_SUMMARY_CHARS ? summary : `${chars.slice(0, BASE_SUMMARY_CHARS - 1).join('')}…`;
};

/**
 * The rows to ask for so the list's entries `from` … `to` (the drawn ones) and the `extra` rows are held: those not
 * held yet, and — to fill the last call up to the limits (`window` numbers, `runs` runs) — the first row of each next
 * run of the list after `to`. A run of consecutive rows is never stretched beyond what is drawn, so a list of
 * consecutive rows asks for exactly what is drawn; a list of scattered rows asks a full call at a time, so scrolling it
 * to its end takes no more calls than its rows over `runs`.
 */
export const rowsToAsk = (
  list: readonly number[],
  from: number,
  to: number,
  held: (row: number) => boolean,
  extra: readonly number[] = [],
  window = 200,
  runs = MAX_LIST_RUNS,
): number[] => {
  const first = Math.max(0, from);
  const last = Math.min(list.length - 1, to);
  const missing = new Set<number>();
  for (let i = first; i <= last; i++) if (!held(list[i]!)) missing.add(list[i]!);
  for (const row of extra) if (row >= 0 && !held(row)) missing.add(row);
  if (missing.size === 0) return [];
  const batches = listBatches(missing, window, runs);
  const tail = batches[batches.length - 1]!;
  let size = tail.length;
  let count = tail.filter((row, i) => i === 0 || tail[i - 1] !== row - 1).length;
  // Rows below the full calls would move into them: the padding stays within the last one.
  const floor = batches.length > 1 ? batches[batches.length - 2]!.at(-1)! : -1;
  const padding: number[] = [];
  for (let i = last + 1; i < list.length && size < window && count < runs; i++) {
    const row = list[i]!;
    // Only a run's first row: it adds one run and never stretches one beyond what is drawn.
    if (list[i - 1] === row - 1 || row <= floor || held(row) || missing.has(row)) continue;
    padding.push(row);
    size += 1;
    count += 1;
  }
  return [...batches.flat(), ...padding].sort((x, y) => x - y);
};
