/**
 * Following the lines of the Git log's graph (./useFollow.tsx): the pointer lights up the piece of a branch (once a
 * frame, again when rows come, never asking the companion), a long edge's arrow tells where it goes and a click goes
 * there, → and ← go to a parent and a child and offer the choice at a merge or a fork, the commit's menu does the same.
 * In the Git log view (../CommitsPanel.tsx) over the fake backend (./fakeGraph.ts: G-REAL), or the table alone over a
 * store that holds only the rows a test gives it. Frames and pauses run on fake timers; waits count turns (`settle`).
 * No test measures time; cost is counted (calls of the companion, walks of the highlight).
 */
import { G_REAL, PROJECT, fakeGraphBackend, namedModel } from './fakeGraph';
import { byLaneGeometry } from './geometry';
import { GraphTable } from './GraphTable';
import { pairedLabels } from './labels';
import { MAX_LIST_RUNS } from './listRows';
import { createRowStore } from './rowStore';
import { branchPieceHighlight } from './segment';
import { byLine } from '../commitParts';
import { CommitsPanel } from '../CommitsPanel';
import { NO_GIT_ACTIVITY } from '../gitActivity';
import { TEXT } from '../text';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workspace } from '../useWorkspace';
import type { FakeGraphBackend, NamedCommit } from './fakeGraph';
import type { RowStore } from './rowStore';
import type { GraphHighlight } from './segment';
import type { ProjectBackend } from '@src/projects/backend';
import type { ReactElement } from 'react';

/** The size the fake ResizeObserver reports for the table's scrolled box. */
let box = { width: 800, height: 1200 };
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
  // Every row of G-REAL in view (50 rows of 24 px), so every one is drawn.
  box = { width: 800, height: 1200 };
  globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = realObserver;
  vi.useRealTimers();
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

const grid = () => settle(() => screen.getByRole('grid', { name: TEXT.log.listLabel }));
const scroller = (table: HTMLElement) => table.querySelector<HTMLElement>('.kit-projects-log-graph-scroll')!;
const arrived = (table: HTMLElement, row: number) =>
  settle(() => {
    const found = table.querySelector<HTMLElement>(`[role="row"][data-row="${row}"][data-sha]`);
    if (!found) throw new Error(`row ${row} has not come`);
    return found;
  });
/** A piece of a row's graph, waited for (its geometry needs the neighbourhood). */
const piece = (table: HTMLElement, row: number, selector: string) =>
  settle(() => {
    const found = table.querySelector<SVGElement>(`[role="row"][data-row="${row}"] ${selector}`);
    if (!found) throw new Error(`no ${selector} in row ${row} yet`);
    return found;
  });
const selectedRows = (table: HTMLElement) =>
  [...table.querySelectorAll<HTMLElement>('[role="row"][aria-selected="true"]')].map(r => Number(r.dataset.row));
/** The rows whose node is lit. */
const litNodes = (table: HTMLElement) =>
  [...table.querySelectorAll<SVGElement>('circle[data-node][data-lit], g[data-node][data-lit]')]
    .map(n => Number(n.getAttribute('data-node')))
    .sort((a, b) => a - b);
const key = (target: HTMLElement, name: string, extra: Partial<KeyboardEventInit> = {}): void =>
  void act(() => void fireEvent.keyDown(target, { key: name, ...extra }));
const shown = () => document.querySelector<HTMLElement>('[data-commit]')?.dataset.commit ?? null;
const listbox = () => settle(() => screen.getByRole('listbox'));
const options = (list: HTMLElement) => within(list).getAllByRole('option');
const said = () => document.querySelector('[data-log-said]')?.textContent ?? null;
/** One frame of the page: what the pointer is over is taken. */
const frame = () => act(() => vi.advanceTimersToNextFrame());
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const listsOf = (backend: FakeGraphBackend, from = 0) =>
  backend
    .of('git.graph.rows')
    .slice(from)
    .filter(c => Array.isArray(c.params.list))
    .map(c => c.params.list as number[]);

/** The table alone over a store that holds only the rows the test loads; no window is ever answered. */
const alone = async (commits: readonly NamedCommit[], held: readonly number[], chosen: number) => {
  const backend = fakeGraphBackend({ model: namedModel(commits) });
  const opened = await backend.call('git.graph.open', { project: PROJECT.id, order: 'date' });
  const store: RowStore = createRowStore({
    total: opened.rows,
    fetch: () => new Promise(() => undefined),
    fetchList: list => backend.call('git.graph.rows', { project: PROJECT.id, snapshot: opened.snapshot!, list }),
    onStale: () => undefined,
    onError: () => undefined,
  });
  await store.load(held);
  const before = backend.of('git.graph.rows').length;
  const Table = (): ReactElement => {
    const [selected, setSelected] = useState<string | null>(backend.model.row(chosen).sha);
    return (
      <GraphTable
        store={store}
        geometry={byLaneGeometry}
        selected={selected}
        labels={pairedLabels}
        upstream={null}
        reveal={null}
        menu={{ onContextMenu: () => undefined, onKeyDown: () => undefined }}
        onChoose={row => setSelected(row.sha)}
        onShow={row => setSelected(row.sha)}
        highlight={branchPieceHighlight}
      />
    );
  };
  render(<Table />);
  return { backend, store, table: await grid(), before };
};

describe('the pointer lights up the piece of a branch', () => {
  it('hover_highlights: the node of row 31 — rows 5 … 36 lit with their underlay, row 0 not; gone when it leaves', async () => {
    vi.useFakeTimers();
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    await arrived(table, 48);
    fireEvent.mouseMove(await piece(table, 31, 'circle[data-node="31"]'));
    await frame();
    await settle(() => expect(litNodes(table)).toEqual(range(5, 36)));
    const row = (r: number) => table.querySelector(`[role="row"][data-row="${r}"]`)!;
    expect(row(5).querySelector('[data-underlay]')).not.toBeNull();
    expect(row(36).querySelector('[data-underlay]')).not.toBeNull();
    expect(row(0).querySelector('[data-underlay]')).toBeNull();
    // The line between two rows of the piece: drawn twice, the line itself 2.5 wide.
    const edge = row(31).querySelector('[data-edge="30-31"]')!;
    expect(edge.hasAttribute('data-lit')).toBe(true);
    expect(edge.querySelector('line')!.getAttribute('stroke-width')).toBe('2.5');
    expect(edge.querySelector('[data-underlay]')!.getAttribute('stroke-width')).toBe('4');
    // A node is still one `[data-node]`; the circle where the pointer finds it names its row apart.
    expect(row(31).querySelectorAll('svg [data-node]')).toHaveLength(1);
    expect(row(31).querySelector('[data-hit-node="31"]')).not.toBeNull();
    fireEvent.mouseLeave(scroller(table));
    await frame();
    await settle(() => expect(litNodes(table)).toEqual([]));
    expect(table.querySelectorAll('[data-underlay]')).toHaveLength(0);
    // The pointer beside a node, on its transparent circle: that node's piece.
    fireEvent.mouseMove(row(42).querySelector('[data-hit-node="42"]')!);
    await frame();
    await settle(() => expect(litNodes(table)).toEqual([40, 42]));
  });

  it('hover_merge_edge: the merge’s second edge (38-40) — the branch it merged, 40 and 42, with the merge', async () => {
    vi.useFakeTimers();
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    await arrived(table, 48);
    fireEvent.mouseMove((await piece(table, 39, '[data-edge="38-40"]')).querySelector('[data-hit]')!);
    await frame();
    await settle(() => expect(litNodes(table)).toEqual([38, 40, 42]));
    // Every piece of the two edges, in rows 38 … 42, and nothing else.
    const lit = [...table.querySelectorAll('[data-edge][data-lit]')].map(e => e.getAttribute('data-edge'));
    expect([...new Set(lit)].sort()).toEqual(['38-40', '40-42']);
    expect(lit).toHaveLength(table.querySelectorAll('[data-edge="38-40"], [data-edge="40-42"]').length);
  });

  it('hover_does_not_call_companion: 100 moves over different pieces — not one call', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    render(view(backend));
    const table = await grid();
    await arrived(table, 48);
    await piece(table, 48, '[data-node="48"]');
    const pieces = [...table.querySelectorAll<SVGElement>('[data-edge] [data-hit], [data-node], [data-hit-node]')];
    expect(pieces.length).toBeGreaterThan(50);
    const calls = backend.calls.length;
    for (let i = 0; i < 100; i++) {
      fireEvent.mouseMove(pieces[(i * 7) % pieces.length]!);
      await frame();
    }
    expect(backend.calls.length - calls).toBe(0);
  });

  it('hover_once_a_frame: 20 moves in one frame — the piece found once, for the last one', async () => {
    vi.useFakeTimers();
    let walks = 0;
    const counted: GraphHighlight = {
      lit: (...args) => {
        walks += 1;
        return branchPieceHighlight.lit(...args);
      },
    };
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    const opened = await backend.call('git.graph.open', { project: PROJECT.id, order: 'date' });
    const store = createRowStore({
      total: opened.rows,
      fetch: (start, count) =>
        backend.call('git.graph.rows', { project: PROJECT.id, snapshot: opened.snapshot!, start, count }),
      onStale: () => undefined,
      onError: () => undefined,
    });
    render(
      <GraphTable
        store={store}
        geometry={byLaneGeometry}
        selected={null}
        labels={pairedLabels}
        upstream={null}
        reveal={null}
        menu={{ onContextMenu: () => undefined, onKeyDown: () => undefined }}
        onChoose={() => undefined}
        onShow={() => undefined}
        highlight={counted}
      />,
    );
    const table = await grid();
    await piece(table, 48, '[data-node="48"]');
    for (let r = 10; r < 30; r++) fireEvent.mouseMove(table.querySelector(`circle[data-node="${r}"]`)!);
    expect(walks).toBe(0);
    await frame();
    await settle(() => expect(litNodes(table)).toEqual(range(5, 36)));
    expect(walks).toBe(1);
  });

  it('rows that come later: the same node lights up what they add', async () => {
    vi.useFakeTimers();
    const chain: NamedCommit[] = range(0, 99).map(i => ({ name: `n${i}`, parents: i < 99 ? [`n${i + 1}`] : [] }));
    const backend = fakeGraphBackend({ model: namedModel(chain) });
    backend.holding = true;
    backend.serveAtMost = 1;
    render(view(backend));
    const table = await grid();
    await act(() => backend.release());
    await arrived(table, 30);
    // Rows 0 … 30 held (the window served one row, with its 30 below): the chain stops at 30; the nodes drawn are
    // those whose neighbourhood came (up to 28).
    fireEvent.mouseMove(await piece(table, 10, 'circle[data-node="10"]'));
    await frame();
    await settle(() => expect(litNodes(table)).toEqual(range(0, 28)));
    backend.holding = false;
    backend.serveAtMost = null;
    await act(() => backend.release());
    // Every row came: the piece runs on, as far as the rows drawn (the 50 seen and 10 below).
    await settle(() => expect(litNodes(table)).toEqual(range(0, 59)));
  });
});

describe('a long edge’s arrow', () => {
  it('arrow_click_jumps: a click on data-target 37 in row 1, 480 px — row 37 chosen, scrollTop 37 × 24 − 228 = 660', async () => {
    box = { width: 800, height: 480 };
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    render(view(backend));
    const table = await grid();
    fireEvent.click(await piece(table, 1, '[data-target="37"]'));
    await settle(() => expect(selectedRows(table)).toEqual([37]));
    expect(scroller(table).scrollTop).toBe(660);
    await settle(() => expect(shown()).toBe(backend.model.row(37).sha));
    expect(document.activeElement).toBe(table);
  });

  it('arrow_tooltip_loads: the pointer on the arrow, row 37 not held — git.graph.rows {list: [37]}, then «Go to …: Commit L1»', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    backend.holding = true;
    backend.serveAtMost = 1;
    render(view(backend));
    const table = await grid();
    // The first window served one row: rows 0 … 30 held; the next window waits.
    await act(() => backend.release());
    const arrow = await piece(table, 1, '[data-target="37"]');
    expect(table.querySelector('[role="row"][data-row="37"][data-sha]')).toBeNull();
    fireEvent.mouseMove(arrow.querySelector('[data-hit]')!);
    await frame();
    const tip = await settle(() => screen.getByRole('tooltip'));
    expect(tip.textContent).toBe(TEXT.log.loading);
    await settle(() => expect(listsOf(backend)).toEqual([[37]]));
    await act(() => backend.release());
    const l1 = backend.model.row(37);
    await settle(() => expect(screen.getByRole('tooltip').textContent).toContain(`Go to ${l1.short}: Commit L1`));
    expect(screen.getByRole('tooltip').querySelector('.kit-projects-log-graph-tip-meta')?.textContent).toBe(byLine(l1));
  });

  it('a subject longer than 50 characters is cut with «…»; who and when on the second line', async () => {
    vi.useFakeTimers();
    const long = 'x'.repeat(60);
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    const model = backend.model;
    backend.model = { ...model, row: r => (r === 37 ? { ...model.row(r), summary: long } : model.row(r)) };
    render(view(backend));
    const table = await grid();
    await arrived(table, 48);
    fireEvent.mouseMove((await piece(table, 1, '[data-target="37"]')).querySelector('[data-hit]')!);
    await frame();
    const tip = await settle(() => screen.getByRole('tooltip'));
    const row = backend.model.row(37);
    expect(tip.children[0]!.textContent).toBe(TEXT.log.goTo(row.short, `${'x'.repeat(50)}…`));
    expect(tip.children[1]!.textContent).toBe(byLine(row));
  });
});

describe('→ to a parent, ← to a child', () => {
  it('parent_chooser_on_merge: row 38, → — a choice of 2: 1 row 39 (c05), 2 row 40 (f2); the digit 2 chooses 40', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    render(view(backend));
    const table = await grid();
    fireEvent.click(await arrived(table, 38));
    key(table, 'ArrowRight');
    const list = await listbox();
    expect(screen.getByText(TEXT.log.chooseParent)).toBeTruthy();
    expect(options(list).map(o => Number(o.dataset.row))).toEqual([39, 40]);
    expect(options(list)[0]!.textContent).toContain(backend.model.row(39).short);
    expect(options(list)[0]!.textContent).toContain('Commit c05');
    expect(options(list)[1]!.textContent).toContain('Commit f2');
    expect(options(list).map(o => o.querySelector('.kit-projects-log-graph-option-number')?.textContent)).toEqual([
      '1',
      '2',
    ]);
    key(list, '2');
    await settle(() => expect(selectedRows(table)).toEqual([40]));
    await settle(() => expect(screen.queryByRole('listbox')).toBeNull());
    await settle(() => expect(shown()).toBe(backend.model.row(40).sha));
  });

  it('the digits’ row by its place: on a French layout the 2 key writes «é»; with Shift only a digit counts', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    fireEvent.click(await arrived(table, 38));
    key(table, 'ArrowRight');
    const list = await listbox();
    // Shift+2 of a US layout.
    key(list, '@', { code: 'Digit2', shiftKey: true });
    expect(screen.getByRole('listbox')).toBe(list);
    key(list, 'é', { code: 'Digit2' });
    await settle(() => expect(selectedRows(table)).toEqual([40]));
    await settle(() => expect(screen.queryByRole('listbox')).toBeNull());
  });

  it('child_chooser_on_fork: row 5, ← — a choice of 4: rows 1 (O), 2 (c1), 3 (b1), 4 (a1) in this order', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    fireEvent.click(await arrived(table, 5));
    key(table, 'ArrowLeft');
    const list = await listbox();
    expect(screen.getByText(TEXT.log.chooseChild)).toBeTruthy();
    expect(options(list).map(o => Number(o.dataset.row))).toEqual([1, 2, 3, 4]);
    expect(options(list).map(o => o.querySelector('.kit-projects-log-graph-option-summary')?.textContent)).toEqual([
      'Commit O',
      'Commit c1',
      'Commit b1',
      'Commit a1',
    ]);
  });

  it('single_long_child: row 37, ← — row 0 chosen, no choice', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    render(view(backend));
    const table = await grid();
    fireEvent.click(await arrived(table, 37));
    key(table, 'ArrowLeft');
    await settle(() => expect(selectedRows(table)).toEqual([0]));
    expect(screen.queryByRole('listbox')).toBeNull();
    await settle(() => expect(shown()).toBe(backend.model.row(0).sha));
  });

  it('a single parent: row 31, → — row 32 chosen; row 1, ← — row 0', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    fireEvent.click(await arrived(table, 31));
    key(table, 'ArrowRight');
    await settle(() => expect(selectedRows(table)).toEqual([32]));
    fireEvent.click(await arrived(table, 1));
    key(table, 'ArrowLeft');
    await settle(() => expect(selectedRows(table)).toEqual([0]));
  });

  it('long_child_not_loaded: row 37, row 0 not held, ← — one git.graph.rows {list: [0]}; then row 0 chosen', async () => {
    const { backend, table, before } = await alone(G_REAL, range(1, 48), 37);
    await arrived(table, 37);
    key(table, 'ArrowLeft');
    await settle(() => expect(selectedRows(table)).toEqual([0]));
    expect(listsOf(backend, before)).toEqual([[0]]);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('no_older: row 48 (a root), → — «No older commit.»', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    fireEvent.click(await arrived(table, 48));
    key(table, 'ArrowRight');
    await settle(() => expect(said()).toBe(TEXT.log.noOlder));
    expect(selectedRows(table)).toEqual([48]);
  });

  it('no_newer: row 0 (a head), ← — «No newer commit.»', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    fireEvent.click(await arrived(table, 0));
    key(table, 'ArrowLeft');
    await settle(() => expect(said()).toBe(TEXT.log.noNewer));
    expect(selectedRows(table)).toEqual([0]);
  });

  it('a boundary of a shallow clone, →: «No older commit.»', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    const model = backend.model;
    backend.model = {
      ...model,
      row: r => (r === 47 ? { ...model.row(r), parents: [], boundary: true } : model.row(r)),
    };
    render(view(backend));
    const table = await grid();
    fireEvent.click(await arrived(table, 47));
    key(table, 'ArrowRight');
    await settle(() => expect(said()).toBe(TEXT.log.noOlder));
  });

  it('chooser_keys: ↓ and Enter choose the second item; again, Escape closes and the keyboard is back in the table', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    fireEvent.click(await arrived(table, 38));
    key(table, 'ArrowRight');
    let list = await listbox();
    await settle(() => expect(document.activeElement).toBe(list));
    expect(list.getAttribute('aria-activedescendant')).toBe(options(list)[0]!.id);
    key(list, 'ArrowDown');
    await settle(() => expect(list.getAttribute('aria-activedescendant')).toBe(options(list)[1]!.id));
    expect(options(list)[1]!.getAttribute('aria-selected')).toBe('true');
    key(list, 'Enter');
    await settle(() => expect(selectedRows(table)).toEqual([40]));
    await settle(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(document.activeElement).toBe(table);

    fireEvent.click(await arrived(table, 38));
    key(table, 'ArrowRight');
    list = await listbox();
    key(list, 'Escape');
    await settle(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(document.activeElement).toBe(table);
    expect(selectedRows(table)).toEqual([38]);
  });

  it('a click on an item chooses it', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    fireEvent.click(await arrived(table, 5));
    key(table, 'ArrowLeft');
    const list = await listbox();
    fireEvent.click(options(list)[2]!.querySelector('.kit-projects-log-graph-option-summary')!);
    await settle(() => expect(selectedRows(table)).toEqual([3]));
  });

  it('items of rows not held say «Loading…» until they come', async () => {
    const octopus: NamedCommit[] = [
      { name: 'O', parents: ['a', 'b'] },
      ...range(1, 40).map(i => ({ name: `x${i}`, parents: i < 40 ? [`x${i + 1}`] : ['a'] })),
      { name: 'a', parents: ['b'] },
      { name: 'b', parents: [] },
    ];
    const { backend, table } = await alone(octopus, [0, 41], 0);
    backend.holding = true;
    await arrived(table, 0);
    key(table, 'ArrowRight');
    const list = await listbox();
    expect(options(list).map(o => o.textContent)).toEqual([
      expect.stringContaining('Commit a'),
      expect.stringContaining(TEXT.log.loading),
    ]);
    await act(() => backend.release());
    await settle(() => expect(options(list)[1]!.textContent).toContain('Commit b'));
  });
});

describe('the commit’s menu', () => {
  it('menu_items: the menu of row 0 — «Go to parent commit» active, «Go to child commit» not', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    const m2 = await arrived(table, 0);
    act(() => void fireEvent.contextMenu(m2));
    const menu = await settle(() => screen.getByRole('menu'));
    const item = (id: string) => menu.querySelector<HTMLElement>(`[data-item="${id}"]`)!;
    expect(item('go-to-parent').textContent).toBe(TEXT.log.goToParent);
    expect(item('go-to-parent').hasAttribute('data-disabled')).toBe(false);
    expect(item('go-to-child').textContent).toBe(TEXT.log.goToChild);
    expect(item('go-to-child').hasAttribute('data-disabled')).toBe(true);
  });

  it('«Go to child commit» on row 37 goes to row 0; «Go to parent commit» on row 38 offers the choice', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    const l1 = await arrived(table, 37);
    act(() => void fireEvent.contextMenu(l1));
    let menu = await settle(() => screen.getByRole('menu'));
    act(() => void fireEvent.click(menu.querySelector('[data-item="go-to-child"]')!));
    await settle(() => expect(selectedRows(table)).toEqual([0]));
    const m1 = await arrived(table, 38);
    act(() => void fireEvent.contextMenu(m1));
    menu = await settle(() => screen.getByRole('menu'));
    act(() => void fireEvent.click(menu.querySelector('[data-item="go-to-parent"]')!));
    const list = await listbox();
    expect(options(list).map(o => Number(o.dataset.row))).toEqual([39, 40]);
  });
});

describe('cost, counted', () => {
  const fork = (children: number, at: (i: number) => number, total: number): NamedCommit[] => {
    const rows: NamedCommit[] = range(0, total - 2).map(r => ({ name: `r${r}`, parents: [] }));
    for (let i = 0; i < children; i++) rows[at(i)] = { name: `k${i}`, parents: ['base'] };
    return [...rows, { name: 'base', parents: [] }];
  };

  it('chooser_batches_rows: 300 children, none held — git.graph.rows called ceil(300 / 200) = 2 times', async () => {
    const { backend, store, table, before } = await alone(
      fork(300, i => i, 301),
      [300],
      300,
    );
    // The chosen row is held (out of view: the table shows its top).
    expect(store.get(300)).toBeDefined();
    key(table, 'ArrowLeft');
    const list = await listbox();
    expect(options(list)).toHaveLength(300);
    const lists = listsOf(backend, before);
    expect(lists).toHaveLength(Math.ceil(300 / 200));
    expect(lists.flat()).toEqual(range(0, 299));
    // Numbered 1 … 9, none after.
    expect(options(list)[8]!.querySelector('.kit-projects-log-graph-option-number')!.textContent).toBe('9');
    expect(options(list)[9]!.querySelector('.kit-projects-log-graph-option-number')!.textContent).toBe('');
  });

  it('chooser_batches_rows: 300 children every other row — calls ≤ ceil(runs / 16), each within 200 rows and 16 runs', async () => {
    const { backend, store, table, before } = await alone(
      fork(300, i => 2 * i, 601),
      [600],
      600,
    );
    expect(store.get(600)).toBeDefined();
    key(table, 'ArrowLeft');
    const list = await listbox();
    expect(options(list)).toHaveLength(300);
    const lists = listsOf(backend, before);
    const runsOf = (rows: readonly number[]) => rows.filter((r, i) => i === 0 || rows[i - 1] !== r - 1).length;
    const asked = lists.flat().sort((a, b) => a - b);
    expect(lists.length).toBeLessThanOrEqual(Math.ceil(runsOf(asked) / MAX_LIST_RUNS));
    for (const one of lists) {
      expect(one.length).toBeLessThanOrEqual(200);
      expect(runsOf(one)).toBeLessThanOrEqual(MAX_LIST_RUNS);
    }
  });
});
