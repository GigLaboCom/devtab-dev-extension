/**
 * The switch of the graph's order (./order.ts, ./OrderSwitch.tsx, ./useGraph.ts) in the Git log view
 * (../CommitsPanel.tsx) over the fake backend (./fakeGraph.ts, G-REAL in both orders; here able to hold
 * `git.graph.open`): by date first; a switch opens the same question in the other order, keeps the chosen commit chosen
 * in the middle of the view (or goes to the top), keeps the table and says it is busy until the new snapshot comes, and
 * drops an answer that comes after a newer switch. G-REAL by date: 1 `O`, 37 `L1`, 38 `M1`, 40 `f2`, 42 `f1`; grouped:
 * 1 `L1`, 2 `O`, 3 … 5 `c1` `b1` `a1`, 38 `M1`, 39 `f2`, 40 `f1`. The view is 480 px (20 rows). Waits count turns; cost
 * is counted in calls.
 */
import { G_GROUPED, G_REAL, PROJECT, fakeGraphBackend, namedModel } from './fakeGraph';
import { placeSwitched } from './order';
import { CommitsPanel } from '../CommitsPanel';
import { NO_GIT_ACTIVITY } from '../gitActivity';
import { TEXT } from '../text';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Workspace } from '../useWorkspace';
import type { FakeGraphBackend } from './fakeGraph';
import type { ProjectBackend } from '@src/projects/backend';
import type { Method, Params, Result } from '@src/projects/types';
import type { ReactElement } from 'react';

class FakeResizeObserver {
  constructor(private readonly told: ResizeObserverCallback) {}
  observe(target: Element): void {
    const contentRect = { width: 800, height: 480 } as DOMRectReadOnly;
    this.told([{ target, contentRect } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve(): void {}
  disconnect(): void {}
}
const realObserver = globalThis.ResizeObserver;

beforeEach(() => {
  globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = realObserver;
});

const workspaceOf = (backend: ProjectBackend): Workspace => ({
  backend,
  project: PROJECT,
  entity: { id: PROJECT.id, name: PROJECT.name },
  placeOf: path => `#/projects/${PROJECT.id}${path ? `/${encodeURIComponent(path)}` : ''}`,
  state: null,
  status: null,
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
});
const view = (backend: ProjectBackend): ReactElement => <CommitsPanel workspace={workspaceOf(backend)} />;

/** Each `git.graph.open` from now on held, to be let go one by one in any order. */
const holdOpens = (fake: FakeGraphBackend) => {
  const inner = fake.call.bind(fake);
  const held: (() => void)[] = [];
  const control = {
    hold: false,
    held,
    /** Lets the `n`-th held opening (0: the first held) answer. */
    release: (n: number) => act(async () => held[n]!()),
  };
  fake.call = <M extends Method>(method: M, params: Params<M>): Promise<Result<M>> => {
    const answer = inner(method, params);
    if (method !== 'git.graph.open' || !control.hold) return answer;
    return new Promise((resolve, reject) => held.push(() => void answer.then(resolve, reject)));
  };
  return control;
};

const DATED = namedModel(G_REAL);
const F1 = DATED.row(42).sha;

const grid = () => settle(() => screen.getByRole('grid', { name: TEXT.log.listLabel }));
const scroller = (table: HTMLElement) => table.querySelector<HTMLElement>('.kit-projects-log-graph-scroll')!;
const arrived = (table: HTMLElement, row: number) =>
  settle(() => {
    const found = table.querySelector<HTMLElement>(`[role="row"][data-row="${row}"][data-sha]`);
    if (!found) throw new Error(`row ${row} has not come`);
    return found;
  });
const summaryOf = async (table: HTMLElement, row: number) =>
  (await arrived(table, row)).querySelector('.kit-projects-log-graph-summary')!.textContent;
const selectedRows = (table: HTMLElement) =>
  [...table.querySelectorAll<HTMLElement>('[role="row"][aria-selected="true"]')].map(r => Number(r.dataset.row));
const scrollTo = (table: HTMLElement, top: number): void => {
  const element = scroller(table);
  element.scrollTop = top;
  act(() => void fireEvent.scroll(element));
};
const orderGroup = () => screen.getByRole('radiogroup', { name: TEXT.log.orderLabel });
const item = (name: string) => within(orderGroup()).getByRole('radio', { name });
const choose = (name: string) => act(() => void fireEvent.click(item(name)));
const opens = (backend: FakeGraphBackend) => backend.of('git.graph.open').map(c => c.params);
const finds = (backend: FakeGraphBackend) => backend.of('git.graph.find').map(c => c.params.sha);
/** The snapshot whose rows the table asked for last. */
const rowsOf = (backend: FakeGraphBackend) => backend.of('git.graph.rows').at(-1)?.params.snapshot;
/** The colour of row `row`'s node. */
const nodeFill = async (table: HTMLElement, row: number) => {
  const shown = await arrived(table, row);
  return settle(() => {
    const node = shown.querySelector(`circle[data-node="${row}"]`);
    if (!node) throw new Error(`no node in row ${row} yet`);
    return node.getAttribute('fill');
  });
};
/** In the grouped order, once its snapshot's rows have come. */
const grouped = async (backend: FakeGraphBackend, table: HTMLElement) => {
  choose(TEXT.log.orderGrouped);
  await settle(() => expect(opens(backend).at(-1)?.order).toBe('grouped'));
  const snapshot = `g_${String(opens(backend).length).padStart(10, '0')}`;
  await settle(() => expect(orderGroup().getAttribute('aria-busy')).toBe('false'));
  await settle(() => expect(rowsOf(backend)).toBe(snapshot));
  await settle(() => expect(table.querySelector('[role="row"][data-sha]')).not.toBeNull());
};

describe('the order of the graph', () => {
  it('default_is_date: git.graph.open with order date; «By date» chosen, with its tooltip', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    expect(opens(backend)).toEqual([{ project: PROJECT.id, order: 'date' }]);
    expect(item(TEXT.log.orderDate).getAttribute('aria-checked')).toBe('true');
    expect(item(TEXT.log.orderGrouped).getAttribute('aria-checked')).toBe('false');
    expect(item(TEXT.log.orderDate).title).toBe('Newest first, branches mixed by time');
    expect(item(TEXT.log.orderGrouped).title).toBe('A merge’s commits right under it');
    expect(orderGroup().getAttribute('aria-busy')).toBe('false');
  });

  it('switch_opens_grouped: «Merges grouped» — git.graph.open with order grouped, every other field the same', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    await arrived(table, 0);
    await grouped(backend, table);
    const [first, second] = opens(backend);
    expect(opens(backend)).toHaveLength(2);
    expect(second).toEqual({ ...first, order: 'grouped' });
    expect(item(TEXT.log.orderGrouped).getAttribute('aria-checked')).toBe('true');
    // Clicking the chosen item again changes nothing.
    choose(TEXT.log.orderGrouped);
    await idle(5);
    expect(opens(backend)).toHaveLength(2);
    expect(item(TEXT.log.orderGrouped).getAttribute('aria-checked')).toBe('true');
  });

  it('keeps_selected_commit: f1 chosen on row 42, switched — found on row 40, chosen, in the middle (within the table)', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    scrollTo(table, 30 * 24);
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(selectedRows(table)).toEqual([42]));
    await grouped(backend, table);
    expect(finds(backend)).toEqual([F1]);
    await settle(() => expect(selectedRows(table)).toEqual([40]));
    expect((await arrived(table, 40)).dataset.sha).toBe(F1);
    // 40 × 24 − (480 − 24) / 2 = 732 is past the end of 49 rows in 480 px (49 × 24 − 480 = 696): the end.
    expect(scroller(table).scrollTop).toBe(696);
    expect(await placeSwitched(F1, 49, 480, () => Promise.resolve(40))).toEqual({
      scrollTop: 696,
      selectedGone: false,
    });
    // With room below, the row stands in the middle: 732.
    expect(await placeSwitched(F1, 1000, 480, () => Promise.resolve(40))).toEqual({
      scrollTop: 732,
      selectedGone: false,
    });
    // Back by date: row 42 again.
    choose(TEXT.log.orderDate);
    await settle(() => expect(selectedRows(table)).toEqual([42]));
    expect(finds(backend)).toEqual([F1, F1]);
  });

  it('no_selection_goes_top: nothing chosen, scrolled down, switched — the new table at the top', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    scrollTo(table, 300);
    await arrived(table, 12);
    await grouped(backend, table);
    expect(scroller(table).scrollTop).toBe(0);
    expect(selectedRows(table)).toEqual([]);
  });

  it('merged_under_merge: grouped — f2, f1 right under M1, c1, b1, a1 right under O, L1 right under M2', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    await arrived(table, 0);
    await grouped(backend, table);
    for (const row of [0, 1, 2, 3, 4, 5]) expect(await summaryOf(table, row)).toBe(`Commit ${G_GROUPED[row]}`);
    expect(G_GROUPED.slice(0, 6)).toEqual(['M2', 'L1', 'O', 'c1', 'b1', 'a1']);
    scrollTo(table, 30 * 24);
    for (const [row, name] of [
      [38, 'M1'],
      [39, 'f2'],
      [40, 'f1'],
    ] as const)
      expect(await summaryOf(table, row)).toBe(`Commit ${name}`);
  });

  it('long_edge_moves: by date the long edge M2 → L1 (row 1’s arrow to 37); grouped M2 → L1 is short and L1 → M1 long', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    const dated = await arrived(table, 1);
    await settle(() => expect(dated.querySelector('[data-target="37"]')?.getAttribute('data-piece')).toBe('arrowDown'));
    await grouped(backend, table);
    const m2 = await arrived(table, 0);
    await settle(() => expect(m2.querySelector('[data-piece="down"][data-edge="0-1"]')).not.toBeNull());
    expect(m2.querySelector('[data-target]')).toBeNull();
    const below = await arrived(table, 2);
    await settle(() => expect(below.querySelector('[data-target="38"]')?.getAttribute('data-piece')).toBe('arrowDown'));
    expect(below.querySelector('[data-target="38"]')!.getAttribute('data-edge')).toBe('1-38');
  });

  it('lanes_are_the_same: f1’s node has the same colour in both orders', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    scrollTo(table, 30 * 24);
    const byDate = await nodeFill(table, 42);
    expect(byDate).toMatch(/^var\(--kit-graph-[1-8]\)$/);
    await grouped(backend, table);
    scrollTo(table, 30 * 24);
    await settle(async () => expect(await summaryOf(table, 40)).toBe('Commit f1'));
    expect(await nodeFill(table, 40)).toBe(byDate);
  });

  it('while the other order opens: the table stays as it was and the switch is busy; then the new table', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    const control = holdOpens(backend);
    render(view(backend));
    const table = await grid();
    await arrived(table, 1);
    control.hold = true;
    choose(TEXT.log.orderGrouped);
    await settle(() => expect(control.held).toHaveLength(1));
    await idle(5);
    expect(orderGroup().getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByText(TEXT.log.loading)).toBeNull();
    expect(await summaryOf(table, 1)).toBe('Commit O');
    await control.release(0);
    await settle(async () => expect(await summaryOf(table, 1)).toBe('Commit L1'));
    expect(orderGroup().getAttribute('aria-busy')).toBe('false');
  });

  it('late_answer_dropped: two switches at once, the first one answered last — the second one’s snapshot shown', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    const control = holdOpens(backend);
    render(view(backend));
    const table = await grid();
    await arrived(table, 1);
    control.hold = true;
    choose(TEXT.log.orderGrouped);
    await settle(() => expect(control.held).toHaveLength(1));
    choose(TEXT.log.orderDate);
    await settle(() => expect(control.held).toHaveLength(2));
    const [, toGrouped, toDate] = backend.of('git.graph.open');
    expect([toGrouped!.params.order, toDate!.params.order]).toEqual(['grouped', 'date']);
    await control.release(1);
    await settle(() => expect(orderGroup().getAttribute('aria-busy')).toBe('false'));
    await control.release(0);
    await idle(10);
    // The date order's new snapshot (the third opened) is the one shown; the grouped one's answer was dropped.
    expect(rowsOf(backend)).toBe('g_0000000003');
    expect(backend.of('git.graph.rows').some(c => c.params.snapshot === 'g_0000000002')).toBe(false);
    expect(await summaryOf(table, 1)).toBe('Commit O');
    expect(item(TEXT.log.orderDate).getAttribute('aria-checked')).toBe('true');
    expect(orderGroup().getAttribute('aria-busy')).toBe('false');
  });

  it('switch_hidden_for_old_list: a companion without git.graph.* — the list, and no switch', async () => {
    const backend = fakeGraphBackend({ model: DATED, graph: false });
    render(view(backend));
    await settle(() => expect(screen.getByRole('list', { name: TEXT.log.listLabel })).toBeDefined());
    expect(screen.queryByRole('radiogroup', { name: TEXT.log.orderLabel })).toBeNull();
    expect(backend.of('git.graph.open')).toHaveLength(0);
  });

  it('a failed switch says so as an opening does; the table and the switch stay usable', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    await arrived(table, 1);
    backend.failNext('git.graph.open', 'internal');
    choose(TEXT.log.orderGrouped);
    await settle(() => expect(screen.getByRole('alert')).toBeDefined());
    expect(orderGroup().getAttribute('aria-busy')).toBe('false');
    expect(await summaryOf(table, 1)).toBe('Commit O');
    backend.failNext('git.graph.open', 'stale-snapshot', { reason: 'changing' });
    choose(TEXT.log.orderDate);
    await settle(() => expect(document.querySelector('[data-log="stale"]')).not.toBeNull());
    choose(TEXT.log.orderGrouped);
    await settle(async () => expect(await summaryOf(table, 1)).toBe('Commit L1'));
    expect(document.querySelector('[data-log="stale"]')).toBeNull();
  });

  it('the chosen commit not in the new order’s snapshot (the history changed meanwhile): not chosen, said, at the top', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    scrollTo(table, 30 * 24);
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(selectedRows(table)).toEqual([42]));
    // A force-push took f1 away: f2 now on c03.
    backend.model = namedModel(
      G_REAL.filter(c => c.name !== 'f1').map(c => (c.name === 'f2' ? { ...c, parents: ['c03'] } : c)),
    );
    choose(TEXT.log.orderGrouped);
    await settle(() => expect(document.querySelector('[data-log="selected-gone"]')).not.toBeNull());
    expect(finds(backend)).toEqual([F1]);
    expect(selectedRows(table)).toEqual([]);
    expect(scroller(table).scrollTop).toBe(0);
  });
});

describe('the cost of a switch, counted', () => {
  it('one_open_per_switch: a switch with a commit chosen — exactly 1 git.graph.open and at most 1 git.graph.find', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    scrollTo(table, 30 * 24);
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(selectedRows(table)).toEqual([42]));
    await idle(5);
    const before = { opens: opens(backend).length, finds: finds(backend).length };
    await grouped(backend, table);
    await idle(10);
    expect(opens(backend).length - before.opens).toBe(1);
    expect(finds(backend).length - before.finds).toBeLessThanOrEqual(1);
    expect(finds(backend).length - before.finds).toBe(1);
  });

  it('no_find_without_selection: a switch with nothing chosen — no git.graph.find', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    await arrived(table, 0);
    await grouped(backend, table);
    choose(TEXT.log.orderDate);
    await settle(async () => expect(await summaryOf(table, 1)).toBe('Commit O'));
    await idle(10);
    expect(opens(backend)).toHaveLength(3);
    expect(finds(backend)).toEqual([]);
  });
});
