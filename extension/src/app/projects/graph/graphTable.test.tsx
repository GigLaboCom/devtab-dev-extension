/**
 * The Git log's table with the commit graph, in the Git log view (../CommitsPanel.tsx) over a fake backend
 * (./fakeGraph.ts: G-REAL, a chain of any length; calls written down, windows held, failures given): what is drawn and
 * how much, the cell and the columns, the keys and the choice, a commit asked for from elsewhere, the snapshot going
 * stale, a companion without the methods, the screen reader's names, the SVG's pieces — and the demo's graph. The
 * view's height and width come from a fake ResizeObserver; waits count turns (`settle`), the pause before «Reload» runs
 * on fake timers. No test measures time; cost is counted (rows in the DOM, the geometry's reads, calls).
 */
import { GRAPH_METHODS, G_REAL, PROJECT, chainModel, fakeGraphBackend, namedModel } from './fakeGraph';
import { GraphTable } from './GraphTable';
import { pairedLabels } from './labels';
import { createRowStore } from './rowStore';
import { CommitsPanel } from '../CommitsPanel';
import { NO_GIT_ACTIVITY } from '../gitActivity';
import { TEXT } from '../text';
import { demoBackend } from '@src/projects/demo/backend';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LogAsk } from '../CommitsPanel';
import type { Workspace } from '../useWorkspace';
import type { GraphGeometry, Work } from './geometry';
import type { ProjectBackend } from '@src/projects/backend';
import type { ReactElement } from 'react';

/** The size the fake ResizeObserver reports for the table's scrolled box. */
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

const workspaceOf = (backend: ProjectBackend, generation = 0): Workspace => ({
  backend,
  project: PROJECT,
  entity: { id: PROJECT.id, name: PROJECT.name },
  placeOf: path => `#/projects/${PROJECT.id}${path ? `/${encodeURIComponent(path)}` : ''}`,
  state: null,
  status: null,
  version: 0,
  gitVersion: 0,
  changed: { paths: [], n: 0 },
  generation,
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

const view = (backend: ProjectBackend, ask: LogAsk | null = null, generation = 0): ReactElement => (
  <CommitsPanel workspace={workspaceOf(backend, generation)} ask={ask} />
);

const grid = () => settle(() => screen.getByRole('grid', { name: TEXT.log.listLabel }));
const scroller = (table: HTMLElement) => table.querySelector<HTMLElement>('.kit-projects-log-graph-scroll')!;
const rowEl = (table: HTMLElement, row: number) => table.querySelector<HTMLElement>(`[role="row"][data-row="${row}"]`);
/** A row that has come (not its placeholder), waited for. */
const arrived = (table: HTMLElement, row: number) =>
  settle(() => {
    const found = table.querySelector<HTMLElement>(`[role="row"][data-row="${row}"][data-sha]`);
    if (!found) throw new Error(`row ${row} has not come`);
    return found;
  });
const drawnRows = (table: HTMLElement) => table.querySelectorAll('[role="row"][data-row]').length;
const selectedRows = (table: HTMLElement) =>
  [...table.querySelectorAll<HTMLElement>('[role="row"][aria-selected="true"]')].map(r => Number(r.dataset.row));
const scrollTo = (table: HTMLElement, top: number): void => {
  const box = scroller(table);
  box.scrollTop = top;
  act(() => void fireEvent.scroll(box));
};
const key = (table: HTMLElement, name: string, extra: Partial<KeyboardEventInit> = {}): void =>
  void act(() => void fireEvent.keyDown(table, { key: name, ...extra }));
const shown = () => document.querySelector<HTMLElement>('[data-commit]')?.dataset.commit ?? null;

describe('drawn: only what is seen', () => {
  it('draws_only_what_is_seen: 200 000 rows in 480 px — a table 4 800 000 px tall, at most 41 rows in the DOM', async () => {
    const backend = fakeGraphBackend({ model: chainModel(200_000) });
    render(view(backend));
    const table = await grid();
    await arrived(table, 0);
    expect(table.querySelector<HTMLElement>('.kit-projects-log-graph-rows')!.style.height).toBe('4800000px');
    expect(drawnRows(table)).toBeLessThanOrEqual(20 + 20 + 1);
    scrollTo(table, 123_456 * 24 + 7);
    await arrived(table, 123_460);
    expect(drawnRows(table)).toBeLessThanOrEqual(20 + 20 + 1);
    // What is seen has come: no placeholder among the rows in view.
    for (let r = 123_456; r <= 123_476; r++) expect(rowEl(table, r)?.getAttribute('aria-busy')).toBeNull();
  });

  it('dom_rows_bounded: any scroll of 200 000 rows in 720 px — at most 30 + 21 rows in the DOM', async () => {
    box = { width: 800, height: 720 };
    const backend = fakeGraphBackend({ model: chainModel(200_000) });
    render(view(backend));
    const table = await grid();
    await arrived(table, 0);
    for (const top of [0, 13, 24 * 1000 + 5, 2_400_017, 200_000 * 24 - 720]) {
      scrollTo(table, top);
      expect(drawnRows(table)).toBeLessThanOrEqual(30 + 21);
    }
  });

  it('a row that has not come is a placeholder of the same height, without text, busy', async () => {
    const backend = fakeGraphBackend({ model: chainModel(1000) });
    backend.holding = true;
    render(view(backend));
    const table = await grid();
    const placeholder = await settle(() => rowEl(table, 0)!);
    expect(placeholder.getAttribute('aria-busy')).toBe('true');
    expect(placeholder.textContent).toBe('');
    expect(placeholder.style.height).toBe('24px');
    await act(() => backend.release());
    expect((await arrived(table, 0)).getAttribute('aria-busy')).toBeNull();
  });

  it('geometry_work_per_frame: a frame after a scroll of 50 rows reads at most (drawn + 2) × 30 rows', async () => {
    const backend = fakeGraphBackend({ model: chainModel(5000) });
    const opened = await backend.call('git.graph.open', { project: PROJECT.id, order: 'date' });
    const store = createRowStore({
      total: opened.rows,
      fetch: (start, count) =>
        backend.call('git.graph.rows', { project: PROJECT.id, snapshot: opened.snapshot!, start, count }),
      onStale: () => undefined,
      onError: () => undefined,
    });
    const work: Work = { reads: 0, compares: 0 };
    const { byLaneGeometry } = await import('./geometry');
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
        work={work}
      />,
    );
    const table = await grid();
    scrollTo(table, 1000 * 24);
    await arrived(table, 1010);
    await idle(5);
    work.reads = 0;
    scrollTo(table, 1050 * 24);
    const drawn = drawnRows(table);
    expect(work.reads).toBeGreaterThan(0);
    expect(work.reads).toBeLessThanOrEqual((drawn + 2) * 30);
  });
});

describe('the cell and the columns', () => {
  it('width_is_capped: a row 20 columns wide — an SVG of 16 × 16 + 8 = 264 px, faded at its edge', async () => {
    const backend = fakeGraphBackend({ model: chainModel(3) });
    const opened = await backend.call('git.graph.open', { project: PROJECT.id, order: 'date' });
    const store = createRowStore({
      total: opened.rows,
      fetch: (start, count) =>
        backend.call('git.graph.rows', { project: PROJECT.id, snapshot: opened.snapshot!, start, count }),
      onStale: () => undefined,
      onError: () => undefined,
    });
    const wide: GraphGeometry = {
      rows: (source, from, to) =>
        new Map(
          Array.from({ length: Math.max(0, Math.min(to, source.total) - from) }, (_, i) => [
            from + i,
            {
              row: from + i,
              nodeCol: from + i === 0 ? 19 : 0,
              width: from + i === 0 ? 20 : 1,
              pieces: [{ kind: 'node' as const, col: from + i === 0 ? 19 : 0, color: 1, head: false }],
            },
          ]),
        ),
    };
    render(
      <GraphTable
        store={store}
        geometry={wide}
        selected={null}
        labels={pairedLabels}
        upstream={null}
        reveal={null}
        menu={{ onContextMenu: () => undefined, onKeyDown: () => undefined }}
        onChoose={() => undefined}
        onShow={() => undefined}
      />,
    );
    const table = await grid();
    const first = await arrived(table, 0);
    const svg = first.querySelector('svg')!;
    expect(svg.getAttribute('width')).toBe('264');
    expect(svg.hasAttribute('data-clipped')).toBe(true);
    expect(svg.querySelector('mask.kit-projects-log-graph-fade')).not.toBeNull();
    // Every drawn row takes the same width; only the wide one fades.
    const second = (await arrived(table, 1)).querySelector('svg')!;
    expect(second.getAttribute('width')).toBe('264');
    expect(second.hasAttribute('data-clipped')).toBe(false);
  });

  it('columns_hide_by_width: 600 px — no Hash; 500 — no Hash or Author; 400 — the commit alone', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    const heads = async () =>
      [...(await grid()).querySelectorAll('[role="columnheader"]')].map(h => h.textContent ?? '');
    for (const [width, expected] of [
      [800, [TEXT.log.columnCommit, TEXT.log.columnAuthor, TEXT.log.columnDate, TEXT.log.columnHash]],
      [600, [TEXT.log.columnCommit, TEXT.log.columnAuthor, TEXT.log.columnDate]],
      [500, [TEXT.log.columnCommit, TEXT.log.columnDate]],
      [400, [TEXT.log.columnCommit]],
    ] as const) {
      box = { width, height: 480 };
      render(view(backend));
      const table = await grid();
      expect(await heads()).toEqual(expected);
      expect(table.getAttribute('aria-colcount')).toBe(String(expected.length));
      expect((await arrived(table, 1)).querySelectorAll('[role="gridcell"]')).toHaveLength(expected.length);
      cleanup();
    }
  });
});

describe('the choice and the keys', () => {
  it('keys_move_selection: ↓, PageDown (480 px), End, Home — rows 1, 20, the last, 0; each commit on the right', async () => {
    const backend = fakeGraphBackend({ model: chainModel(1000) });
    render(view(backend));
    const table = await grid();
    fireEvent.click(await arrived(table, 0));
    await settle(() => expect(selectedRows(table)).toEqual([0]));
    expect(document.activeElement).toBe(table);
    const sha = (row: number) => backend.model.row(row).sha;
    for (const [name, row] of [
      ['ArrowDown', 1],
      ['PageDown', 20],
      ['End', 999],
      ['Home', 0],
    ] as const) {
      key(table, name);
      await settle(() => expect(selectedRows(table)).toEqual([row]));
      await settle(() => expect(shown()).toBe(sha(row)));
      expect(table.getAttribute('aria-activedescendant')).toBe(`graph-row-${row}`);
      const top = scroller(table).scrollTop;
      expect(row * 24).toBeGreaterThanOrEqual(top);
      expect((row + 1) * 24).toBeLessThanOrEqual(top + 480);
    }
    // Enter on the row shown asks nothing more.
    const asked = backend.of('git.show').length;
    key(table, 'Enter');
    await idle(5);
    expect(backend.of('git.show')).toHaveLength(asked);
  });

  it('one stop of the keyboard: the table; its scrolled box and its rows take no focus', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    await arrived(table, 0);
    expect(table.tabIndex).toBe(0);
    expect(scroller(table).tabIndex).toBe(-1);
    expect(table.querySelectorAll('[role="row"][tabindex]')).toHaveLength(0);
    expect(table.querySelectorAll('button, a[href], input')).toHaveLength(0);
  });

  it('selection_is_by_sha: row 5 chosen, then a snapshot with that commit on row 6 — row 6 is chosen', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    const { rerender } = render(view(backend));
    const table = await grid();
    fireEvent.click(await arrived(table, 5));
    await settle(() => expect(selectedRows(table)).toEqual([5]));
    // A new commit on top: every row one lower; the connection came back, the graph is opened again.
    backend.model = namedModel([{ name: 'N', parents: ['M2'] }, ...G_REAL]);
    rerender(view(backend, null, 1));
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(2));
    const again = await grid();
    await arrived(again, 6);
    await settle(() => expect(selectedRows(again)).toEqual([6]));
  });

  it('⌘-click or Ctrl-click a second row compares the two, the lower one the older', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    render(view(backend));
    const table = await grid();
    fireEvent.click(await arrived(table, 2));
    fireEvent.click(await arrived(table, 5), { metaKey: true });
    const compared = await settle(() => {
      const found = document.querySelector<HTMLElement>('[data-compare]');
      if (!found) throw new Error('no comparison yet');
      return found;
    });
    const short = (row: number) => backend.model.row(row).short;
    expect(compared.querySelector('.kit-projects-log-title')?.textContent).toBe(
      TEXT.log.changesBetween(short(5), short(2)),
    );
  });

  it('Shift+F10 on the table opens the chosen commit’s menu, at its row; a right click a row’s', async () => {
    render(<CommitsPanel workspace={workspaceOf(fakeGraphBackend({ model: namedModel(G_REAL) }))} />);
    const table = await grid();
    fireEvent.click(await arrived(table, 3));
    key(table, 'F10', { shiftKey: true });
    const menu = await settle(() => screen.getByRole('menu'));
    expect([...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].map(i => i.dataset.item)).toEqual([
      'show-changes',
      'show-changes-since',
      'compare-branch:b',
      'go-to-parent',
      'go-to-child',
    ]);
    act(() => void fireEvent.keyDown(menu, { key: 'Escape' }));
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    act(() => void fireEvent.contextMenu(rowEl(table, 7)!));
    const other = await settle(() => screen.getByRole('menu'));
    expect(
      within(other)
        .getAllByRole('menuitem')
        .map(i => i.dataset.item),
    ).toContain('compare-with');
  });
});

describe('a commit asked for from elsewhere (the blame, a block’s history)', () => {
  it('ask_commit_centers: row 300 of 1000 in 480 px — scrolled to 300 × 24 − 228, chosen', async () => {
    const backend = fakeGraphBackend({ model: chainModel(1000) });
    const sha = backend.model.row(300).sha;
    render(view(backend, { kind: 'commit', sha, n: 1 }));
    const table = await grid();
    await settle(() => expect(scroller(table).scrollTop).toBe(300 * 24 - 228));
    await arrived(table, 300);
    expect(selectedRows(table)).toEqual([300]);
    expect(backend.of('git.graph.find').map(c => c.params.sha)).toEqual([sha]);
    await settle(() => expect(shown()).toBe(sha));
  });

  it('ask_unknown_commit: not in the graph — said, and its commit is shown all the same (git.show)', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    const sha = 'feedfacefeedfacefeedfacefeedfacefeedface';
    render(view(backend, { kind: 'commit', sha, n: 1 }));
    await grid();
    await settle(() => expect(screen.getByText(TEXT.log.graphNotFound)).toBeTruthy());
    expect(backend.of('git.show').some(c => c.params.sha === sha)).toBe(true);
  });
});

describe('the snapshot goes stale', () => {
  it('stale_reopens_once: a window answers stale-snapshot — opened again with the same question, nothing said', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    backend.failNext('git.graph.rows', 'stale-snapshot', { reason: 'unknown' });
    render(view(backend));
    await grid();
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(2));
    const [first, second] = backend.of('git.graph.open');
    expect(second!.params).toEqual(first!.params);
    await arrived(await grid(), 0);
    expect(document.querySelector('[data-log="stale"]')).toBeNull();
    expect(screen.queryByText(TEXT.log.graphStale)).toBeNull();
  });

  it('stale_twice_shows_reload: the new snapshot stale within 10 s too — said, with «Reload», which opens again', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    backend.failNext('git.graph.rows', 'stale-snapshot', { reason: 'unknown' });
    backend.failNext('git.graph.rows', 'stale-snapshot', { reason: 'changed' });
    render(view(backend));
    await settle(() => expect(screen.getByText(TEXT.log.graphStale)).toBeTruthy());
    expect(backend.of('git.graph.open')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: TEXT.log.graphReload }));
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(3));
    await arrived(await grid(), 0);
    expect(screen.queryByText(TEXT.log.graphStale)).toBeNull();
  });

  it('stale again only after 10 s of the fake clock: opened again silently once more', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: chainModel(1000) });
    backend.failNext('git.graph.rows', 'stale-snapshot', { reason: 'unknown' });
    render(view(backend));
    await grid();
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(2));
    await arrived(await grid(), 0);
    await act(() => vi.advanceTimersByTimeAsync(10_001));
    backend.failNext('git.graph.rows', 'stale-snapshot', { reason: 'changed' });
    scrollTo(await grid(), 600 * 24);
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(3));
    expect(screen.queryByText(TEXT.log.graphStale)).toBeNull();
  });

  it('a snapshot the refs kept changing while it was built (open: stale-snapshot, changing) — said, with «Reload»', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL) });
    backend.failNext('git.graph.open', 'stale-snapshot', { reason: 'changing' });
    render(view(backend));
    await settle(() => expect(screen.getByRole('button', { name: TEXT.log.graphReload })).toBeTruthy());
    expect(backend.of('git.graph.open')).toHaveLength(1);
  });
});

describe('what the view says instead of the table', () => {
  it('older_companion_keeps_list: no git.graph.open in its methods — the list as before, no git.graph.* call', async () => {
    const backend = fakeGraphBackend({ model: namedModel(G_REAL), graph: false });
    render(view(backend));
    await settle(() =>
      expect(document.querySelector('.kit-projects-log-commits .kit-projects-log-commit')).not.toBeNull(),
    );
    await idle(5);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(backend.calls.filter(c => c.method.startsWith('git.graph.'))).toEqual([]);
    expect(backend.of('git.log').length).toBeGreaterThan(0);
  });

  it('not a repository, no commit yet, nothing matches', async () => {
    render(view(fakeGraphBackend({ model: chainModel(0), repository: false })));
    await settle(() => expect(screen.getByText(TEXT.log.notRepository)).toBeTruthy());
    cleanup();
    render(view(fakeGraphBackend({ model: chainModel(0) })));
    await settle(() => expect(screen.getByText(TEXT.log.noCommits)).toBeTruthy());
    expect(screen.queryByRole('grid')).toBeNull();
  });
});

describe('what a screen reader and the SVG get', () => {
  it('aria: 49 rows — a grid of 50 rows with its header, row 0 the second, M2 named a merge of 2 commits', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const table = await grid();
    expect(table.getAttribute('aria-rowcount')).toBe('50');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(4);
    const head = table.querySelector('.kit-projects-log-graph-head')!;
    expect(head.getAttribute('role')).toBe('row');
    expect(head.getAttribute('aria-rowindex')).toBe('1');
    const m2 = await arrived(table, 0);
    expect(m2.getAttribute('aria-rowindex')).toBe('2');
    expect(m2.id).toBe('graph-row-0');
    expect(m2.getAttribute('aria-selected')).toBe('false');
    expect(m2.getAttribute('aria-label')).toContain(TEXT.log.rowMerge(2));
    expect(m2.getAttribute('aria-label')!.startsWith('Commit M2, ')).toBe(true);
    expect(within(m2).getAllByRole('gridcell')).toHaveLength(4);
    expect(m2.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    expect((await arrived(table, 2)).getAttribute('aria-label')).not.toContain(TEXT.log.rowMerge(2));
  });

  it('svg_pieces: row 1 of G-REAL — its node, the arrow down to row 37, the colour var(--kit-graph-7)', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const row = await arrived(await grid(), 1);
    const node = await settle(() => {
      const found = row.querySelector<SVGElement>('circle[data-node="1"]');
      if (!found) throw new Error('no node yet');
      return found;
    });
    expect(node.getAttribute('r')).toBe('4');
    expect(node.getAttribute('fill')).toBe(`var(--kit-graph-${(585482318 % 8) + 1})`);
    expect(node.getAttribute('fill')).toBe('var(--kit-graph-7)');
    const arrow = row.querySelector('[data-target="37"]')!;
    expect(arrow.getAttribute('data-piece')).toBe('arrowDown');
    expect(arrow.getAttribute('data-edge')).toBe('0-37');
    expect(arrow.querySelectorAll('line')).toHaveLength(3);
    // Nodes over the lines: the circle is the SVG's last element.
    expect(row.querySelector('svg')!.lastElementChild).toBe(node);
  });

  it('head_ring: row 0 of G-REAL — a ring (r 5) and a dot (r 2)', async () => {
    render(view(fakeGraphBackend({ model: namedModel(G_REAL) })));
    const row = await arrived(await grid(), 0);
    const head = await settle(() => {
      const found = row.querySelector('[data-node="0"][data-head]');
      if (!found) throw new Error('no node yet');
      return found;
    });
    expect(head.querySelector('circle[r="5"]')?.getAttribute('fill')).toBe('var(--background)');
    expect(head.querySelector('circle[r="5"]')?.getAttribute('stroke-width')).toBe('2');
    expect(head.querySelector('circle[r="2"]')).not.toBeNull();
  });
});

describe('the demo', () => {
  it('shows its history as the graph: the merge with its two parents and the branch it merged; the merge’s details', async () => {
    const backend = demoBackend({ wait: () => Promise.resolve() });
    expect(GRAPH_METHODS.every(m => backend.capabilities().methods.includes(m))).toBe(true);
    const workspace = workspaceOf(backend);
    const [tides] = (await backend.call('projects.list', {})).filter(p => p.id === 'p_demo0tides');
    render(<CommitsPanel workspace={{ ...workspace, project: tides! }} />);
    const table = await grid();
    await arrived(table, 3);
    const summaries = [...table.querySelectorAll('.kit-projects-log-graph-summary')].map(s => s.textContent);
    expect(summaries).toEqual([
      'Name the harbour stations',
      "Merge branch 'hours-output'",
      'Print the next high in hours',
      'Predict from the last two highs',
    ]);
    const merge = (await arrived(table, 1)).querySelector('svg')!;
    await settle(() => expect(merge.querySelectorAll('[data-piece="down"]')).toHaveLength(2));
    fireEvent.click(await arrived(table, 1));
    await settle(() => expect(document.querySelector('[data-merge-view]')).not.toBeNull());
    // The branch's commit is a commit of its own on the right too.
    fireEvent.click(await arrived(table, 2));
    await settle(() =>
      expect(document.querySelector('[data-commit] .kit-projects-log-title')?.textContent).toBe(
        'Print the next high in hours',
      ),
    );
  });
});
