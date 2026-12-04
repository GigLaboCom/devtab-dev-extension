/**
 * For the tests of two branches against each other: the fake backend of ./fakeGraph.ts made to answer
 * `git.graph.compare` as the companion does — the rows each head reaches by the parents of the history's rows, at most
 * `MAX_COMPARE_ROWS` of each side, the topmost row both reach; `invalid-params` on a filtered snapshot — or as a test
 * says, with the answers held until let go and failures on demand; `git.refs.main` as a test says; and, for a project
 * that is a folder inside its repository, every snapshot filtered. Not part of the app.
 */
import { CompanionError } from '@src/projects/types';
import type { FakeGraphBackend } from './fakeGraph';
import type { ErrorCode, GitRefs, GraphCompared, GraphOpen, Method, Params, Result } from '@src/projects/types';

/** Rows of each side of one answer, as the companion announces (`maxGraphCompareRows`). */
export const MAX_COMPARE_ROWS = 1000;

export interface CompareControl {
  /** Each `git.graph.open` answered: what it asked and the snapshot it gave. */
  opened: { params: Record<string, unknown>; snapshot: string | null }[];
  /** `git.graph.compare` answers wait until `release`. */
  hold: boolean;
  /** Lets the `n`-th held answer come (0: the first held). */
  release(n: number): void;
  /** The answer instead of the one worked out from the history. */
  answer: ((a: number, b: number) => GraphCompared) | null;
  /** `git.refs.main`. */
  main: string | null;
  /** Every snapshot filtered, even without a filter. */
  subfolder: boolean;
  /** The next `git.graph.compare` fails so. */
  failNext(code: ErrorCode, data?: Record<string, unknown>): void;
}

/** What `a` and `b` reach in a history whose row `r`'s parents are `parents(r)`, as the companion answers it. */
export const companionCompare = (parents: (row: number) => readonly number[], a: number, b: number): GraphCompared => {
  const reach = (from: number): Set<number> => {
    const seen = new Set<number>();
    const walk = [from];
    while (walk.length) {
      const r = walk.pop()!;
      if (seen.has(r)) continue;
      seen.add(r);
      walk.push(...parents(r));
    }
    return seen;
  };
  const A = reach(a);
  const B = reach(b);
  const onlyA = [...A].filter(r => !B.has(r)).sort((x, y) => x - y);
  const onlyB = [...B].filter(r => !A.has(r)).sort((x, y) => x - y);
  const both = [...A].filter(r => B.has(r));
  return {
    onlyA: onlyA.slice(0, MAX_COMPARE_ROWS),
    onlyB: onlyB.slice(0, MAX_COMPARE_ROWS),
    totalA: onlyA.length,
    totalB: onlyB.length,
    base: both.length ? Math.min(...both) : null,
  };
};

export const withCompare = (fake: FakeGraphBackend): CompareControl => {
  const inner = fake.call.bind(fake);
  const held: (() => void)[] = [];
  const failures: { code: ErrorCode; data?: Record<string, unknown> }[] = [];
  const filtered = new Set<string>();
  // Each snapshot's history, in its order.
  const models = new Map<string, FakeGraphBackend['model']>();
  const control: CompareControl = {
    opened: [],
    hold: false,
    release: n => held[n]!(),
    answer: null,
    main: null,
    subfolder: false,
    failNext: (code, data) => void failures.push({ code, ...(data && { data }) }),
  };
  const compare = (params: Params<'git.graph.compare'>): Promise<GraphCompared> => {
    const failure = failures.shift();
    if (failure) return Promise.reject(new CompanionError(failure.code, 'compare failed', failure.data));
    if (filtered.has(params.snapshot))
      return Promise.reject(new CompanionError('invalid-params', 'a filtered snapshot', { field: 'snapshot' }));
    const model = models.get(params.snapshot) ?? fake.model;
    return Promise.resolve(
      control.answer?.(params.a, params.b) ??
        companionCompare(r => model.row(r).parents.map(p => p.row), params.a, params.b),
    );
  };
  fake.call = <M extends Method>(method: M, params: Params<M>): Promise<Result<M>> => {
    if (method === 'git.graph.compare') {
      fake.calls.push({ method, params: { ...(params as object) } });
      const run = () => compare(params as Params<'git.graph.compare'>) as Promise<Result<M>>;
      if (!control.hold) return run();
      return new Promise((resolve, reject) => held.push(() => void run().then(resolve, reject)));
    }
    const answer = inner(method, params);
    if (method === 'git.refs') return answer.then(refs => ({ ...(refs as GitRefs), main: control.main }) as Result<M>);
    if (method === 'git.graph.open')
      return answer.then(result => {
        const opened = result as GraphOpen;
        const made = { ...opened, filtered: opened.filtered || control.subfolder };
        control.opened.push({ params: { ...(params as object) }, snapshot: opened.snapshot ?? null });
        if (made.filtered && opened.snapshot) filtered.add(opened.snapshot);
        if (opened.snapshot)
          models.set(
            opened.snapshot,
            opened.order === 'grouped' ? (fake.model.ordered?.('grouped') ?? fake.model) : fake.model,
          );
        return made as Result<M>;
      });
    return answer;
  };
  return control;
};
