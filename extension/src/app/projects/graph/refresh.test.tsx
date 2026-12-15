/**
 * The Git log's graph brought up to date (./refresh.ts, ./useGraph.ts) in the Git log view (../CommitsPanel.tsx) over
 * the fake backend (./fakeGraph.ts), here able to hold `git.graph.open` and to answer it `reused`: when it refreshes
 * (a burst of `git.changed` after the pause, HEAD moved and the connection back at once, a stale window, «Reload»),
 * one at a time, and how — the top stays the top, the anchor keeps its place, the choice its commit, a commit gone is
 * said. G-REAL (49 rows: 0 `M2` … 30 `c12` … 42 `f1` … 48 `c00`), then a commit `N` on top (50 rows: 31 `c12`, 43
 * `f1`); the view 480 px (20 rows). Pauses run on fake timers; waits count turns; cost is counted in calls.
 */
import { G_REAL, PROJECT, chainModel, fakeGraphBackend, namedModel } from './fakeGraph';
import { REFRESH_PAUSE_MS, createRefresher } from './refresh';
import { CommitsPanel } from '../CommitsPanel';
import { NO_GIT_ACTIVITY } from '../gitActivity';
import { TEXT } from '../text';
import { useWorkspace } from '../useWorkspace';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workspace } from '../useWorkspace';
import type { FakeGraphBackend } from './fakeGraph';
import type { ProjectBackend } from '@src/projects/backend';
import type { GitStatus, GraphOpen, Method, Params, Result } from '@src/projects/types';
import type { ReactElement } from 'react';

let box = { width: 800, height: 480 };
class FakeResizeObserver {
  constructor(private readonly told: ResizeObserverCallback) {}
  observe(target: Element): void {
    const contentRect = { width: box.width, height: box.height } as DOMRectReadOnly;
    this.told([{ target, contentRect } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve(): void {}
  disconnect(): void {}
}
const realObserver = globalThis.ResizeObserver;

beforeEach(() => {
  box = { width: 800, height: 480 };
  globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = realObserver;
  vi.useRealTimers();
});

const HEAD_A = 'a'.repeat(40);
const HEAD_B = 'b'.repeat(40);
const HEAD_C = 'c'.repeat(40);
const status = (headSha: string): GitStatus => ({ headSha }) as GitStatus;

const workspaceOf = (backend: ProjectBackend, over: Partial<Workspace> = {}): Workspace => ({
  backend,
  project: PROJECT,
  entity: { id: PROJECT.id, name: PROJECT.name },
  placeOf: path => `#/projects/${PROJECT.id}${path ? `/${encodeURIComponent(path)}` : ''}`,
  state: null,
  status: status(HEAD_A),
  version: 0,
  gitVersion: 0,
  changed: { paths: [], n: 0 },
  generation: 0,
  path: undefined,
  view: { kind: 'file' },
  reveal: null,
  open: () => undefined,
  setView: () => undefined,
  revealHunk: () => undefined,
  refresh: () => undefined,
  can: method => backend.capabilities().methods.includes(method),
  trash: false,
  error: null,
  setError: () => undefined,
  root: null,
  noteRoot: () => undefined,
  activity: NO_GIT_ACTIVITY,
  ...over,
});
const view = (backend: ProjectBackend, over: Partial<Workspace> = {}): ReactElement => (
  <CommitsPanel workspace={workspaceOf(backend, over)} />
);

/** The fake backend's `git.graph.open` held until `release` (`holdOpen`), or answered as the last one, `reused`. */
const controlled = (fake: FakeGraphBackend) => {
  const inner = fake.call.bind(fake);
  const held: (() => void)[] = [];
  let last: GraphOpen | null = null;
  const control = {
    reuse: false,
    holdOpen: false,
    async release() {
      while (held.length) held.shift()!();
      await Promise.resolve();
    },
  };
  fake.call = <M extends Method>(method: M, params: Params<M>): Promise<Result<M>> => {
    const answer = inner(method, params);
    if (method !== 'git.graph.open') return answer;
    const shaped = answer.then(result => {
      if (control.reuse && last) return { ...last, reused: true } as Result<M>;
      last = result as GraphOpen;
      return result;
    });
    if (!control.holdOpen) return shaped;
    return new Promise((resolve, reject) => held.push(() => void shaped.then(resolve, reject)));
  };
  return control;
};

const BEFORE = namedModel(G_REAL);
const AFTER = namedModel([{ name: 'N', parents: ['M2'] }, ...G_REAL]);
/** A force-push took f1 away: f2 now on c03. */
const FORCED = namedModel(
  G_REAL.filter(c => c.name !== 'f1').map(c => (c.name === 'f2' ? { ...c, parents: ['c03'] } : c)),
);
const F1 = BEFORE.row(42).sha;
const C12 = BEFORE.row(30).sha;

const grid = () => settle(() => screen.getByRole('grid', { name: TEXT.log.listLabel }));
const scroller = (table: HTMLElement) => table.querySelector<HTMLElement>('.kit-projects-log-graph-scroll')!;
const arrived = (table: HTMLElement, row: number) =>
  settle(() => {
    const found = table.querySelector<HTMLElement>(`[role="row"][data-row="${row}"][data-sha]`);
    if (!found) throw new Error(`row ${row} has not come`);
    return found;
  });
const selectedRows = (table: HTMLElement) =>
  [...table.querySelectorAll<HTMLElement>('[role="row"][aria-selected="true"]')].map(r => Number(r.dataset.row));
const scrollTo = (table: HTMLElement, top: number): void => {
  const element = scroller(table);
  element.scrollTop = top;
  act(() => void fireEvent.scroll(element));
};
const shown = () => document.querySelector<HTMLElement>('[data-commit]')?.dataset.commit ?? null;
const finds = (backend: FakeGraphBackend) => backend.of('git.graph.find').map(c => c.params.sha);
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** G-REAL scrolled to 30 × 24 + 10 = 730 (the anchor row 30, 10 px cut off), `row` chosen. */
const readingMiddle = async (backend: FakeGraphBackend, row = 42) => {
  const table = await grid();
  scrollTo(table, 30 * 24 + 10);
  fireEvent.click(await arrived(table, row));
  await settle(() => expect(selectedRows(table)).toEqual([row]));
  await settle(() => expect(shown()).toBe(backend.model.row(row).sha));
  return table;
};

describe('the refresher: when', () => {
  it('later_restarts_the_pause: three causes 300 ms apart — one run, 500 ms after the last', async () => {
    vi.useFakeTimers();
    const run = vi.fn(() => Promise.resolve());
    const refresher = createRefresher(run);
    refresher.later();
    await vi.advanceTimersByTimeAsync(300);
    refresher.later();
    await vi.advanceTimersByTimeAsync(300);
    refresher.later();
    await vi.advanceTimersByTimeAsync(REFRESH_PAUSE_MS - 1);
    expect(run).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('now takes a waiting pause along: one run, none after the pause', async () => {
    vi.useFakeTimers();
    const run = vi.fn(() => Promise.resolve());
    const refresher = createRefresher(run);
    refresher.later();
    refresher.now();
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('causes while one runs fold into exactly one more; a disposed refresher runs nothing', async () => {
    vi.useFakeTimers();
    let finish = (): void => undefined;
    const run = vi.fn(() => new Promise<void>(done => (finish = done)));
    const refresher = createRefresher(run);
    refresher.now();
    refresher.now();
    refresher.later();
    refresher.now();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(2);
    finish();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledTimes(2);
    refresher.dispose();
    refresher.now();
    refresher.later();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('the workspace counts every git.changed in gitVersion (version counts every event)', async () => {
    const fake = fakeGraphBackend({ model: BEFORE });
    let told: Parameters<ProjectBackend['subscribe']>[1] = () => undefined;
    fake.subscribe = (_project, listener) => {
      told = listener;
      return () => undefined;
    };
    const { result } = renderHook(() => useWorkspace(fake, PROJECT, undefined, () => undefined));
    await idle(3);
    const versionBefore = result.current.version;
    type Told = Parameters<typeof told>[0];
    for (let i = 0; i < 3; i++)
      act(() => told({ name: 'git.changed', project: PROJECT.id, data: {} } as unknown as Told));
    act(() =>
      told({ name: 'files.changed', project: PROJECT.id, data: { paths: [], more: false } } as unknown as Told),
    );
    expect(result.current.gitVersion).toBe(3);
    expect(result.current.version).toBe(versionBefore + 4);
  });
});

describe('the graph refreshes: when', () => {
  it('debounced: 10 git.changed 100 ms apart — one git.graph.open, 500 ms after the last', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: BEFORE });
    const { rerender } = render(view(backend));
    await arrived(await grid(), 0);
    expect(backend.of('git.graph.open')).toHaveLength(1);
    for (let n = 1; n <= 10; n++) {
      rerender(view(backend, { gitVersion: n }));
      if (n < 10) await advance(100);
    }
    expect(backend.of('git.graph.open')).toHaveLength(1);
    await advance(REFRESH_PAUSE_MS - 1);
    expect(backend.of('git.graph.open')).toHaveLength(1);
    await advance(1);
    expect(backend.of('git.graph.open')).toHaveLength(2);
    await advance(10_000);
    expect(backend.of('git.graph.open')).toHaveLength(2);
  });

  it('head_moves_at_once: HEAD moved — git.graph.open at once, no pause; its first reading opens nothing', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: BEFORE });
    const { rerender } = render(view(backend, { status: null }));
    await arrived(await grid(), 0);
    rerender(view(backend, { status: status(HEAD_A) }));
    await idle(5);
    expect(backend.of('git.graph.open')).toHaveLength(1);
    rerender(view(backend, { status: status(HEAD_B) }));
    expect(backend.of('git.graph.open')).toHaveLength(2);
  });

  it('folds_while_running: 3 git.changed while an open runs — after its answer exactly one more', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: BEFORE });
    const control = controlled(backend);
    const { rerender } = render(view(backend));
    await arrived(await grid(), 0);
    control.holdOpen = true;
    rerender(view(backend, { gitVersion: 1 }));
    await advance(REFRESH_PAUSE_MS);
    expect(backend.of('git.graph.open')).toHaveLength(2);
    for (let n = 2; n <= 4; n++) {
      rerender(view(backend, { gitVersion: n }));
      await advance(100);
    }
    await advance(2000);
    expect(backend.of('git.graph.open')).toHaveLength(2);
    control.holdOpen = false;
    await act(() => control.release());
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(3));
    await advance(10_000);
    expect(backend.of('git.graph.open')).toHaveLength(3);
  });

  it('no_refresh_without_cause: 10 minutes of the fake clock without an event — not one call', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: BEFORE });
    render(view(backend));
    await arrived(await grid(), 0);
    await idle(5);
    const calls = backend.calls.length;
    await advance(10 * 60_000);
    expect(backend.calls).toHaveLength(calls);
  });
});

describe('the graph refreshes: how', () => {
  it('reused_keeps_everything: the same snapshot — nothing asked or forgotten, the scroll and the choice as they were', async () => {
    const backend = fakeGraphBackend({ model: BEFORE });
    const control = controlled(backend);
    const { rerender } = render(view(backend));
    const table = await readingMiddle(backend);
    await idle(5);
    const rows = backend.of('git.graph.rows').length;
    control.reuse = true;
    rerender(view(backend, { status: status(HEAD_B) }));
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(2));
    await idle(10);
    expect(finds(backend)).toEqual([]);
    // No new store: no window asked again, none of another snapshot.
    expect(backend.of('git.graph.rows')).toHaveLength(rows);
    expect(new Set(backend.of('git.graph.rows').map(c => c.params.snapshot)).size).toBe(1);
    expect(scroller(table).scrollTop).toBe(730);
    expect(selectedRows(table)).toEqual([42]);
  });

  it('top_stays_top: at the top with row 42 chosen, a commit on top — still at the top, N on row 0, f1 chosen on 43', async () => {
    const backend = fakeGraphBackend({ model: BEFORE });
    const { rerender } = render(view(backend));
    const table = await readingMiddle(backend);
    scrollTo(table, 0);
    backend.model = AFTER;
    rerender(view(backend, { status: status(HEAD_B) }));
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(2));
    await settle(async () => expect((await arrived(table, 0)).dataset.sha).toBe(AFTER.row(0).sha));
    expect(scroller(table).scrollTop).toBe(0);
    expect(finds(backend)).toEqual([F1]);
    scrollTo(table, 30 * 24);
    await arrived(table, 43);
    expect(selectedRows(table)).toEqual([43]);
    expect(shown()).toBe(F1);
  });

  it('anchor_keeps_place: 730 (row 30, 10 px), 42 chosen — find c12 → 31, scrollTop 31 × 24 + 10 = 754, 43 chosen', async () => {
    const backend = fakeGraphBackend({ model: BEFORE });
    const { rerender } = render(view(backend));
    const table = await readingMiddle(backend);
    backend.model = AFTER;
    rerender(view(backend, { status: status(HEAD_B) }));
    await settle(() => expect(scroller(table).scrollTop).toBe(31 * 24 + 10));
    expect(finds(backend)).toEqual([C12, F1]);
    expect((await arrived(table, 31)).dataset.sha).toBe(C12);
    await settle(() => expect(selectedRows(table)).toEqual([43]));
    expect(screen.queryByText(TEXT.log.graphSelectedGone)).toBeNull();
  });

  it('selected_is_anchor: the first row seen is the chosen one — one find', async () => {
    const backend = fakeGraphBackend({ model: BEFORE });
    const { rerender } = render(view(backend));
    const table = await readingMiddle(backend, 30);
    backend.model = AFTER;
    rerender(view(backend, { status: status(HEAD_B) }));
    await settle(() => expect(scroller(table).scrollTop).toBe(31 * 24 + 10));
    await settle(() => expect(selectedRows(table)).toEqual([31]));
    expect(finds(backend)).toEqual([C12]);
  });

  it('selected_gone: a force-push took f1 — no choice, said, f1 still on the right; the anchor holds', async () => {
    const backend = fakeGraphBackend({ model: BEFORE });
    const { rerender } = render(view(backend));
    const table = await readingMiddle(backend);
    backend.model = FORCED;
    rerender(view(backend, { status: status(HEAD_B) }));
    await settle(() => expect(screen.getByText(TEXT.log.graphSelectedGone)).toBeTruthy());
    expect(TEXT.log.graphSelectedGone).toBe('The selected commit is no longer in the history.');
    expect(finds(backend)).toEqual([C12, F1]);
    await idle(5);
    expect(selectedRows(table)).toEqual([]);
    expect(table.getAttribute('aria-activedescendant')).toBeNull();
    expect(shown()).toBe(F1);
    expect(scroller(table).scrollTop).toBe(730);
    // Choosing another commit takes the note away.
    fireEvent.click(await arrived(table, 35));
    await settle(() => expect(screen.queryByText(TEXT.log.graphSelectedGone)).toBeNull());
  });

  it('anchor_gone: the anchor not in a new snapshot of 10 rows — scrollTop min(730, (10 − 20) × 24 → 0) = 0', async () => {
    const backend = fakeGraphBackend({ model: BEFORE });
    const { rerender } = render(view(backend));
    const table = await grid();
    scrollTo(table, 730);
    await arrived(table, 30);
    backend.model = chainModel(10);
    rerender(view(backend, { status: status(HEAD_B) }));
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(2));
    await settle(() => expect(table.getAttribute('aria-rowcount')).toBe('11'));
    expect(scroller(table).scrollTop).toBe(0);
    expect(finds(backend)).toEqual([C12]);
  });

  it('stale_from_rows: a window answers stale-snapshot (changed) — refreshed as above, not an error line', async () => {
    const backend = fakeGraphBackend({ model: chainModel(1000) });
    render(view(backend));
    const table = await grid();
    scrollTo(table, 300 * 24 + 10);
    fireEvent.click(await arrived(table, 305));
    await settle(() => expect(selectedRows(table)).toEqual([305]));
    backend.failNext('git.graph.rows', 'stale-snapshot', { reason: 'changed' });
    scrollTo(table, 600 * 24 + 10);
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(2));
    const [first, second] = backend.of('git.graph.open');
    expect(second!.params).toEqual(first!.params);
    // Row 600 had not come: no anchor, the scroll as it was; the choice looked for.
    await arrived(table, 600);
    expect(scroller(table).scrollTop).toBe(600 * 24 + 10);
    expect(finds(backend)).toEqual([backend.model.row(305).sha]);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.log.graphStale)).toBeNull();
  });

  it('a history that had no commit (no table shown) — the next snapshot starts at the top, not where the last table was', async () => {
    const backend = fakeGraphBackend({ model: chainModel(1000) });
    const { rerender } = render(view(backend));
    scrollTo(await grid(), 600 * 24);
    backend.model = chainModel(0);
    rerender(view(backend, { status: status(HEAD_B) }));
    await settle(() => expect(screen.getByText(TEXT.log.noCommits)).toBeTruthy());
    backend.model = BEFORE;
    rerender(view(backend, { status: status(HEAD_C) }));
    const table = await grid();
    await arrived(table, 1);
    expect(scroller(table).scrollTop).toBe(0);
  });

  it('changing_shows_reload: open answers stale-snapshot (changing) — said with «Reload»; a click, or the next git.changed, opens again', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: BEFORE });
    const { rerender } = render(view(backend));
    await arrived(await grid(), 0);
    backend.failNext('git.graph.open', 'stale-snapshot', { reason: 'changing' });
    rerender(view(backend, { status: status(HEAD_B) }));
    await settle(() => expect(screen.getByRole('button', { name: TEXT.log.graphReload })).toBeTruthy());
    expect(screen.getByText(TEXT.log.graphStale)).toBeTruthy();
    expect(backend.of('git.graph.open')).toHaveLength(2);
    // The table stays meanwhile.
    expect(screen.getByRole('grid')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: TEXT.log.graphReload }));
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(3));
    await settle(() => expect(screen.queryByText(TEXT.log.graphStale)).toBeNull());
    backend.failNext('git.graph.open', 'stale-snapshot', { reason: 'changing' });
    rerender(view(backend, { status: status(HEAD_C) }));
    await settle(() => expect(screen.getByText(TEXT.log.graphStale)).toBeTruthy());
    rerender(view(backend, { status: status(HEAD_C), gitVersion: 1 }));
    await advance(REFRESH_PAUSE_MS);
    expect(backend.of('git.graph.open')).toHaveLength(5);
    await settle(() => expect(screen.queryByText(TEXT.log.graphStale)).toBeNull());
  });

  it('the connection back: refreshed at once, the table never blank, the place and the choice kept', async () => {
    const backend = fakeGraphBackend({ model: BEFORE });
    const { rerender } = render(view(backend));
    const table = await readingMiddle(backend);
    backend.model = AFTER;
    rerender(view(backend, { generation: 1 }));
    expect(screen.queryByText(TEXT.log.loading)).toBeNull();
    await settle(() => expect(scroller(table).scrollTop).toBe(754));
    await settle(() => expect(selectedRows(table)).toEqual([43]));
    expect(screen.getByRole('grid')).toBe(table);
  });
});

describe('cost, counted', () => {
  it('calls_per_refresh: a new snapshot — 1 open and at most 2 finds; the same one (reused) — 1 open, 0 finds', async () => {
    const backend = fakeGraphBackend({ model: BEFORE });
    const control = controlled(backend);
    const { rerender } = render(view(backend));
    const table = await readingMiddle(backend);
    const since = (from: number, method: string) => backend.calls.slice(from).filter(c => c.method === method).length;
    let from = backend.calls.length;
    backend.model = AFTER;
    rerender(view(backend, { status: status(HEAD_B) }));
    await settle(() => expect(selectedRows(table)).toEqual([43]));
    await idle(5);
    expect(since(from, 'git.graph.open')).toBe(1);
    expect(since(from, 'git.graph.find')).toBeLessThanOrEqual(2);
    expect(since(from, 'git.graph.find')).toBeGreaterThan(0);
    from = backend.calls.length;
    control.reuse = true;
    rerender(view(backend, { status: status(HEAD_C) }));
    await settle(() => expect(since(from, 'git.graph.open')).toBe(1));
    await idle(10);
    expect(since(from, 'git.graph.open')).toBe(1);
    expect(since(from, 'git.graph.find')).toBe(0);
    expect(since(from, 'git.graph.rows')).toBe(0);
  });
});
