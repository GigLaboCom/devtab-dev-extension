/**
 * The graph's filters (./filters.ts, ./useGraph.ts) in the Git log view (../CommitsPanel.tsx) over the fake backend
 * (./fakeGraph.ts), which filters G-REAL as the companion does: `text: "c0"` gives the snapshot F — `c09` … `c00`, rows
 * 0 … 9, `c06` (row 3) joined to `c05` (4) and `c03` (6) by dashed edges across the hidden `M1`, `f2`, `f1`. A filter
 * goes after the 300 ms pause or at once on Enter; the companion's dashed edges are drawn dashed and say why on hover;
 * the note over the table; the chosen commit carried over by its sha or let go quietly; «Clear»; a refused filter said
 * at its field with the table kept. G-REAL by date: 38 `M1`, 39 `c05`. The view is 480 px (20 rows). Waits count turns;
 * cost is counted in calls.
 */
import { G_REAL, PROJECT, fakeGraphBackend, namedModel } from './fakeGraph';
import { filterFieldOf, filterNoted } from './filters';
import { byLaneGeometry } from './geometry';
import { CommitsPanel } from '../CommitsPanel';
import { errorLine } from '../errors';
import { NO_GIT_ACTIVITY } from '../gitActivity';
import { TEXT } from '../text';
import { CompanionError } from '@src/projects/types';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workspace } from '../useWorkspace';
import type { FakeGraphBackend } from './fakeGraph';
import type { Piece } from './geometry';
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
  vi.useRealTimers();
});

const workspaceOf = (backend: ProjectBackend, path?: string): Workspace => ({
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
  path,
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
const view = (backend: ProjectBackend, path?: string): ReactElement => (
  <CommitsPanel workspace={workspaceOf(backend, path)} />
);

const DATED = namedModel(G_REAL);
/** The snapshot F: G-REAL filtered by `text: "c0"`. */
const F = namedModel(G_REAL, 'date', { text: 'c0' });
const M1 = DATED.row(38).sha;
const C05 = DATED.row(39).sha;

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
const textField = () => screen.getByRole('searchbox', { name: TEXT.log.filterText });
const authorField = () => screen.getByRole('searchbox', { name: TEXT.log.filterAuthor });
const type = (field: HTMLElement, value: string) => act(() => void fireEvent.change(field, { target: { value } }));
const enter = (field: HTMLElement) => act(() => void fireEvent.submit(field.closest('form')!));
const opens = (backend: FakeGraphBackend) => backend.of('git.graph.open').map(c => c.params);
const finds = (backend: FakeGraphBackend) => backend.of('git.graph.find').map(c => c.params.sha);
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const rowCount = (table: HTMLElement) => Number(table.getAttribute('aria-rowcount')) - 1;
/** Filtered by `text`: once its snapshot's table is drawn. */
const filtered = async (backend: FakeGraphBackend, text: string) => {
  const before = opens(backend).length;
  type(textField(), text);
  enter(textField());
  await settle(() => expect(opens(backend)).toHaveLength(before + 1));
  const table = await grid();
  await settle(() => expect(rowCount(table)).toBe(F.total));
  await arrived(table, 0);
  return table;
};
/** The pieces drawn in a row: `g` of an edge's piece with the dash of its shaft and its tooltip. */
const piecesOf = async (table: HTMLElement, row: number) => {
  const shown = await arrived(table, row);
  await settle(() => expect(shown.querySelector('[data-node]')).not.toBeNull());
  return [...shown.querySelectorAll<SVGGElement>('g[data-piece]')].map(g => ({
    piece: g.dataset.piece,
    edge: g.dataset.edge,
    dash: g.querySelector('line')?.getAttribute('stroke-dasharray') ?? null,
    title: g.querySelector(':scope > title')?.textContent ?? null,
  }));
};

describe('the snapshot F (G-REAL, text "c0") as the companion gives it', () => {
  it('ten rows c09 … c00; c06’s parents c05 (4) and c03 (6), both dashed; c00 alone on lane 1 with v0.1', () => {
    expect(F.total).toBe(10);
    expect(Array.from({ length: 10 }, (_, r) => F.row(r).summary)).toEqual(
      Array.from({ length: 10 }, (_, r) => `Commit c0${9 - r}`),
    );
    expect(F.row(3).parents.map(p => [p.row, p.dashed])).toEqual([
      [4, true],
      [6, true],
    ]);
    for (const r of [0, 1, 2, 4, 5, 6, 7, 8])
      expect(F.row(r).parents.map(p => [p.row, p.dashed])).toEqual([[r + 1, false]]);
    expect(F.row(9).parents).toEqual([]);
    expect(Array.from({ length: 10 }, (_, r) => F.row(r).lane)).toEqual([2, 2, 2, 2, 2, 2, 2, 2, 2, 1]);
    expect(F.row(9).refs.map(ref => ref.name)).toEqual(['v0.1']);
    // HEAD (M2) is hidden: no row of HEAD's.
    expect(F.headRow).toBeNull();
  });

  it('geometry of rows 3 … 6: the dashed edges’ pieces as step 4 draws them', () => {
    const source = { total: F.total, get: (r: number) => F.row(r) };
    const rows = byLaneGeometry.rows(source, 3, 7);
    const named = (p: Piece): string =>
      p.kind === 'node'
        ? `node@${p.col}`
        : p.kind === 'up' || p.kind === 'down'
          ? `${p.kind} ${p.col}→${p.toCol} ${p.edge.up}-${p.edge.down}${p.dashed ? ' dashed' : ''}`
          : p.kind;
    const of = (r: number) => rows.get(r)!.pieces.map(named).sort();
    expect(of(3)).toEqual(['down 0→0 3-6 dashed', 'down 0→1 3-4 dashed', 'node@0', 'up 0→0 2-3'].sort());
    expect(of(4)).toEqual(
      ['up 0→0 3-6 dashed', 'down 0→0 3-6 dashed', 'node@1', 'down 1→1 4-5', 'up 1→0 3-4 dashed'].sort(),
    );
    expect(of(5)).toEqual(['up 0→0 3-6 dashed', 'down 0→0 3-6 dashed', 'node@1', 'down 1→0 5-6', 'up 1→1 4-5'].sort());
    expect(of(6)).toEqual(['node@0', 'down 0→0 6-7', 'up 0→0 3-6 dashed', 'up 0→1 5-6'].sort());
  });
});

describe('the filters of the graph', () => {
  it('filter_opens_snapshot: «c0» typed, 300 ms of the fake clock — one git.graph.open with text "c0"', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    expect(opens(backend)).toHaveLength(1);
    type(textField(), 'c0');
    await advance(299);
    expect(opens(backend)).toHaveLength(1);
    await advance(1);
    expect(opens(backend)).toEqual([
      { project: PROJECT.id, order: 'date' },
      { project: PROJECT.id, order: 'date', text: 'c0' },
    ]);
  });

  it('enter_opens_at_once: «c0» typed and Enter — git.graph.open with no time passed', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    type(textField(), 'c0');
    enter(textField());
    expect(opens(backend)).toHaveLength(2);
    expect(opens(backend)[1]).toEqual({ project: PROJECT.id, order: 'date', text: 'c0' });
    // The pause that was running asks nothing more.
    await advance(1000);
    expect(opens(backend)).toHaveLength(2);
  });

  it('dashed_drawn: snapshot F, row 3 — the two down pieces dashed "3 3", up from c07 not', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    const table = await filtered(backend, 'c0');
    expect(await summaryOf(table, 3)).toBe('Commit c06');
    const pieces = await piecesOf(table, 3);
    expect(pieces.filter(p => p.piece === 'down').map(p => [p.edge, p.dash])).toEqual(
      expect.arrayContaining([
        ['3-4', '3 3'],
        ['3-6', '3 3'],
      ]),
    );
    expect(pieces.filter(p => p.piece === 'down')).toHaveLength(2);
    expect(pieces.find(p => p.piece === 'up' && p.edge === '2-3')?.dash).toBeNull();
    // Row 4: the dashed edge c06 → c03 passes by dashed; c05 → c04 is solid.
    const four = await piecesOf(table, 4);
    expect(four.filter(p => p.edge === '3-6').map(p => p.dash)).toEqual(['3 3', '3 3']);
    expect(four.find(p => p.edge === '4-5')?.dash).toBeNull();
  });

  it('dashed_tooltip: a dashed piece says «Commits in between are hidden by the filter.»; a solid one says nothing', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    const table = await filtered(backend, 'c0');
    const pieces = await piecesOf(table, 3);
    for (const p of pieces.filter(p => p.dash === '3 3')) expect(p.title).toBe(TEXT.log.graphDashed);
    expect(TEXT.log.graphDashed).toBe('Commits in between are hidden by the filter.');
    expect(pieces.filter(p => p.title !== null)).toHaveLength(2);
    expect(pieces.find(p => p.edge === '2-3')?.title).toBeNull();
    // The tooltip is the piece's first child, over its hit area too.
    const g = (await arrived(table, 3)).querySelector('g[data-edge="3-4"]')!;
    expect(g.firstElementChild?.tagName.toLowerCase()).toBe('title');
  });

  it('note_when_filtered: snapshot F — «Only matching commits; dashed lines skip the hidden ones.»', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    expect(document.querySelector('[data-log="filtered"]')).toBeNull();
    await filtered(backend, 'c0');
    await settle(() =>
      expect(document.querySelector('[data-log="filtered"]')?.textContent).toBe(
        'Only matching commits; dashed lines skip the hidden ones.',
      ),
    );
    expect(TEXT.log.graphFiltered).toBe('Only matching commits; dashed lines skip the hidden ones.');
  });

  it('no_note_for_subfolder: a project in a folder (filtered: true with no filter) — no note', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    const inner = backend.call.bind(backend);
    backend.call = async <M extends Method>(method: M, params: Params<M>): Promise<Result<M>> => {
      const answer = await inner(method, params);
      return method === 'git.graph.open' ? ({ ...(answer as object), filtered: true } as Result<M>) : answer;
    };
    render(view(backend));
    const table = await grid();
    await arrived(table, 0);
    await idle(5);
    expect(rowCount(table)).toBe(49);
    expect(document.querySelector('[data-log="filtered"]')).toBeNull();
    expect(filterNoted(true, { text: '', author: '', path: null })).toBe(false);
    expect(filterNoted(true, { text: '', author: 'x', path: null })).toBe(true);
    expect(filterNoted(true, { text: '', author: '', path: 'src' })).toBe(true);
    expect(filterNoted(false, { text: 'c0', author: '', path: null })).toBe(false);
  });

  it('no_matches: rows 0 — «No commits match.»', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    type(textField(), 'nothing like it');
    enter(textField());
    await settle(() => expect(document.querySelector('[data-log="empty"]')?.textContent).toBe(TEXT.log.noMatches));
    expect(TEXT.log.noMatches).toBe('No commits match.');
    expect(screen.queryByRole('grid')).toBeNull();
  });

  it('root_matched: «c00» — one row, the root, with no edge down', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    type(textField(), 'c00');
    enter(textField());
    const table = await grid();
    await settle(() => expect(rowCount(table)).toBe(1));
    expect(await summaryOf(table, 0)).toBe('Commit c00');
    const pieces = await piecesOf(table, 0);
    expect(pieces.filter(p => p.piece === 'down' || p.piece === 'arrowDown')).toEqual([]);
  });

  it('selection_follows: c05 chosen unfiltered (row 39), «c0» — git.graph.find with c05, row 4 chosen', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    let table = await grid();
    scrollTo(table, 30 * 24);
    fireEvent.click(await arrived(table, 39));
    await settle(() => expect(selectedRows(table)).toEqual([39]));
    table = await filtered(backend, 'c0');
    expect(finds(backend)).toEqual([C05]);
    await settle(() => expect(selectedRows(table)).toEqual([4]));
    expect((await arrived(table, 4)).dataset.sha).toBe(C05);
    expect(document.querySelector('[data-log="selected-gone"]')).toBeNull();
  });

  it('selection_lost: M1 chosen, «c0» — find gives null; nothing chosen, M1 still shown on the right, nothing said', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    let table = await grid();
    scrollTo(table, 30 * 24);
    fireEvent.click(await arrived(table, 38));
    await settle(() => expect(document.querySelector('[data-commit]')?.getAttribute('data-commit')).toBe(M1));
    table = await filtered(backend, 'c0');
    expect(finds(backend)).toEqual([M1]);
    await idle(5);
    expect(selectedRows(table)).toEqual([]);
    expect(document.querySelector('[data-commit]')?.getAttribute('data-commit')).toBe(M1);
    expect(document.querySelector('[data-log="selected-gone"]')).toBeNull();
    expect(scroller(table).scrollTop).toBe(0);
  });

  it('clear_restores: «Clear» — git.graph.open without text and author; 49 rows, no note', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    type(authorField(), 'someone');
    type(textField(), 'c0');
    enter(textField());
    await settle(() =>
      expect(opens(backend).at(-1)).toEqual({ project: PROJECT.id, order: 'date', text: 'c0', author: 'someone' }),
    );
    await settle(async () => expect(rowCount(await grid())).toBeLessThan(10));
    act(() => void fireEvent.click(screen.getByRole('button', { name: TEXT.log.clearFilters })));
    await settle(() => expect(opens(backend).at(-1)).toEqual({ project: PROJECT.id, order: 'date' }));
    const table = await grid();
    await settle(() => expect(rowCount(table)).toBe(49));
    expect(await summaryOf(table, 0)).toBe('Commit M2');
    expect(document.querySelector('[data-log="filtered"]')).toBeNull();
    expect((textField() as HTMLInputElement).value).toBe('');
    expect((authorField() as HTMLInputElement).value).toBe('');
  });

  it('bad_filter_field: invalid-params with field "text" — the error line at the field; the table as it was', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    const table = await grid();
    await arrived(table, 1);
    backend.failNext('git.graph.open', 'invalid-params', { field: 'text' });
    type(textField(), 'c0');
    enter(textField());
    const line = await settle(() => {
      const found = document.querySelector<HTMLElement>('[data-log-field="text"]');
      if (!found) throw new Error('no error line yet');
      return found;
    });
    expect(line.getAttribute('role')).toBe('alert');
    expect(line.textContent).toBe(
      errorLine(new CompanionError('invalid-params', 'x', { field: 'text' }), 'read', PROJECT.id),
    );
    expect(textField().getAttribute('aria-invalid')).toBe('true');
    expect(authorField().getAttribute('aria-invalid')).toBeNull();
    await idle(5);
    // The table as it was: the same rows, no «Loading…», no note.
    expect(screen.getByRole('grid')).toBe(table);
    expect(rowCount(table)).toBe(49);
    expect(await summaryOf(table, 1)).toBe('Commit O');
    expect(screen.queryByText(TEXT.log.loading)).toBeNull();
    expect(document.querySelector('[data-log="filtered"]')).toBeNull();
    // Another filter that is taken: the line goes.
    type(textField(), 'c0 ');
    type(textField(), 'c0');
    type(authorField(), 'Someone');
    enter(authorField());
    await settle(() => expect(document.querySelector('[data-log-field]')).toBeNull());
    expect(textField().getAttribute('aria-invalid')).toBeNull();
  });

  it('a refused author or path is said at its field too; another error is not a field’s', () => {
    expect(filterFieldOf(new CompanionError('invalid-params', 'x', { field: 'author' }))).toBe('author');
    expect(filterFieldOf(new CompanionError('invalid-path', 'x'))).toBe('path');
    expect(filterFieldOf(new CompanionError('invalid-params', 'x', { field: 'order' }))).toBeNull();
    expect(filterFieldOf(new CompanionError('internal', 'x'))).toBeNull();
    expect(filterFieldOf(new Error('x'))).toBeNull();
  });

  it('file_scope: «This file» with src/app.txt open — git.graph.open with path "src/app.txt"; its commits, dashed between', async () => {
    // The file changed in c05, f1 and c01.
    const model = namedModel(
      G_REAL.map(c => (['c05', 'f1', 'c01'].includes(c.name) ? { ...c, paths: ['src/app.txt'] } : c)),
    );
    const backend = fakeGraphBackend({ model });
    render(view(backend, 'src/app.txt'));
    await arrived(await grid(), 0);
    const scope = screen.getByLabelText(TEXT.log.scopeLabel);
    act(() => void fireEvent.click(within(scope).getByText(TEXT.log.scopeFile)));
    await settle(() =>
      expect(opens(backend).at(-1)).toEqual({ project: PROJECT.id, order: 'date', path: 'src/app.txt' }),
    );
    const table = await grid();
    await settle(() => expect(rowCount(table)).toBe(3));
    expect([await summaryOf(table, 0), await summaryOf(table, 1), await summaryOf(table, 2)]).toEqual([
      'Commit c05',
      'Commit f1',
      'Commit c01',
    ]);
    const pieces = await piecesOf(table, 0);
    expect(pieces.filter(p => p.piece === 'down').map(p => [p.edge, p.dash])).toEqual([['0-2', '3 3']]);
    expect(document.querySelector('[data-log="filtered"]')?.textContent).toBe(TEXT.log.graphFiltered);
  });

  it('while a filter’s snapshot opens the table stays and the filters say they are busy', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    const inner = backend.call.bind(backend);
    let let_go = (): void => undefined;
    backend.call = <M extends Method>(method: M, params: Params<M>): Promise<Result<M>> => {
      const answer = inner(method, params);
      if (method !== 'git.graph.open' || !(params as { text?: string }).text) return answer;
      return new Promise((resolve, reject) => (let_go = () => void answer.then(resolve, reject)));
    };
    render(view(backend));
    const table = await grid();
    await arrived(table, 1);
    type(textField(), 'c0');
    enter(textField());
    await idle(5);
    const form = textField().closest('form')!;
    expect(form.getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByText(TEXT.log.loading)).toBeNull();
    expect(await summaryOf(table, 1)).toBe('Commit O');
    await act(async () => let_go());
    await settle(async () => expect(await summaryOf(await grid(), 1)).toBe('Commit c08'));
    expect(form.getAttribute('aria-busy')).toBe('false');
  });

  it('→ follows dashed edges: c06 (row 3) offers its two parents, c05 (4) and c03 (6)', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    const table = await filtered(backend, 'c0');
    fireEvent.click(await arrived(table, 3));
    act(() => void fireEvent.keyDown(table, { key: 'ArrowRight' }));
    const list = await settle(() => screen.getByRole('listbox'));
    expect([...list.querySelectorAll<HTMLElement>('[role="option"]')].map(o => Number(o.dataset.row))).toEqual([4, 6]);
  });

  it('a long dashed edge: arrows next to both ends, their shafts dashed, the heads solid', async () => {
    // kA0 → h (hidden) → kBase, beside 35 commits of another branch on kBase: kA0 → kBase is 36 rows long.
    const history = [
      { name: 'kA0', parents: ['h'] },
      ...Array.from({ length: 35 }, (_, i) => ({ name: `kB${35 - i}`, parents: [i === 34 ? 'kBase' : `kB${34 - i}`] })),
      { name: 'h', parents: ['kBase'] },
      { name: 'kBase', parents: [] },
    ];
    const backend = fakeGraphBackend({ model: namedModel(history) });
    render(view(backend));
    await arrived(await grid(), 0);
    type(textField(), ' k');
    enter(textField());
    const table = await grid();
    await settle(() => expect(rowCount(table)).toBe(37));
    const shafts = async (row: number, kind: string) => {
      const shown = await arrived(table, row);
      const arrow = await settle(() => {
        const found = shown.querySelector<SVGGElement>(`g[data-piece="${kind}"]`);
        if (!found) throw new Error(`no ${kind} in row ${row} yet`);
        return found;
      });
      return [...arrow.querySelectorAll('line')].map(l => l.getAttribute('stroke-dasharray'));
    };
    // Drawn from row 0 to the arrow in row 1, and from the arrow in row 35 to row 36.
    expect(await shafts(1, 'arrowDown')).toEqual(['3 3', null, null]);
    scrollTo(table, 30 * 24);
    expect(await shafts(35, 'arrowUp')).toEqual(['3 3', null, null]);
  });
});

describe('the cost of the filters, counted', () => {
  it('typing_is_debounced: 10 characters 100 ms apart — 1 git.graph.open, 300 ms after the last', async () => {
    vi.useFakeTimers();
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    expect(opens(backend)).toHaveLength(1);
    const word = 'commit c0x';
    for (let n = 1; n <= word.length; n++) {
      type(textField(), word.slice(0, n));
      if (n < word.length) await advance(100);
    }
    expect(opens(backend)).toHaveLength(1);
    await advance(299);
    expect(opens(backend)).toHaveLength(1);
    await advance(1);
    expect(opens(backend)).toHaveLength(2);
    expect(opens(backend)[1]!.text).toBe(word);
    await advance(5000);
    expect(opens(backend)).toHaveLength(2);
  });

  it('same_filter_no_reopen: the same filter again (Enter, then the pause) — 0 calls', async () => {
    const backend = fakeGraphBackend({ model: DATED });
    render(view(backend));
    await arrived(await grid(), 0);
    await filtered(backend, 'c0');
    await idle(5);
    const before = backend.calls.length;
    enter(textField());
    type(textField(), 'c0 ');
    type(textField(), 'c0');
    await idle(40);
    expect(backend.calls.slice(before).filter(c => c.method.startsWith('git.graph.'))).toEqual([]);
  });
});
