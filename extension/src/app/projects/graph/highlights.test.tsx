/**
 * The Git log's highlights (./highlights.ts) and «which branches hold this commit» (./containing.ts, ./InBranches.tsx)
 * in the Git log view (../CommitsPanel.tsx) over the fake backend (./fakeGraph.ts). G-REAL (49 rows: 0 `M2` — HEAD,
 * `main` current; 1 `O` — `origin/main`; 2…4 `c1`, `b1`, `a1` — `c`, `b`, `a`; 37 `L1` — `long`; 38 `M1`; 40 `f2` —
 * `topic`; 42 `f1`; 43 `p2` — `gh-pages`; 45 `p1`; 48 `c00` — the tag `v0.1`), with `M2`, `L1`, `M1` the person's own.
 * Merges: 0, 1, 38; every row is on HEAD but 43 and 45. The view is tall enough for every row (1200 px). Pauses run on
 * fake timers; waits count turns; cost is counted in calls.
 */
import { graphBehaviors } from './behaviors';
import { DETAIL_PAUSE_MS } from './containing';
import { G_REAL, PROJECT, chainModel, fakeGraphBackend, namedModel } from './fakeGraph';
import { ideHighlighters, pageMemory, styleOf } from './highlights';
import { CommitsPanel } from '../CommitsPanel';
import { NO_GIT_ACTIVITY } from '../gitActivity';
import { TEXT } from '../text';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import dnaSections from '@workspace/dna/sections.css?raw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workspace } from '../useWorkspace';
import type { FakeGraphBackend } from './fakeGraph';
import type { ProjectBackend } from '@src/projects/backend';
import type { GitStatus, GraphContaining, Method, Params, Result } from '@src/projects/types';
import type { ReactElement } from 'react';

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
  box = { width: 800, height: 1200 };
  globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = realObserver;
  graphBehaviors.highlightMemory.set(new Set());
  vi.useRealTimers();
});

const MINE = new Set(['M2', 'L1', 'M1']);
const MODEL = () => namedModel(G_REAL.map(c => ({ ...c, mine: MINE.has(c.name) })));
const status = (headSha: string): GitStatus => ({ headSha }) as GitStatus;

const workspaceOf = (backend: ProjectBackend, over: Partial<Workspace> = {}): Workspace => ({
  backend,
  project: PROJECT,
  entity: { id: PROJECT.id, name: PROJECT.name },
  placeOf: path => `#/projects/${PROJECT.id}${path ? `/${encodeURIComponent(path)}` : ''}`,
  state: null,
  status: status('a'.repeat(40)),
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

const grid = () => settle(() => screen.getByRole('grid', { name: TEXT.log.listLabel }));
const arrived = (table: HTMLElement, row: number) =>
  settle(() => {
    const found = table.querySelector<HTMLElement>(`[role="row"][data-row="${row}"][data-sha]`);
    if (!found) throw new Error(`row ${row} has not come`);
    return found;
  });
const rowsWith = (table: HTMLElement, attribute: string) =>
  [...table.querySelectorAll<HTMLElement>(`[role="row"][data-sha][${attribute}]`)].map(r => Number(r.dataset.row));
const drawn = (table: HTMLElement) => table.querySelectorAll('[role="row"][data-sha]').length;
const everyRow = async () => {
  const table = await grid();
  await arrived(table, 48);
  return table;
};
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** The promises that are due, without the fake clock moving. */
const flush = async () => {
  for (let i = 0; i < 10; i++) await act(() => Promise.resolve());
};
const branchesLine = () => document.querySelector<HTMLElement>('[data-log-branches]');
/** The line's text without its «Show all». */
const lineText = () => {
  const line = branchesLine()!.cloneNode(true) as HTMLElement;
  line.querySelector('[data-log-branches-all]')?.remove();
  return line.textContent!.trim();
};
const containing = (backend: FakeGraphBackend) => backend.of('git.graph.containing').map(c => c.params);
const menu = () => {
  act(() => void fireEvent.keyDown(screen.getByRole('button', { name: TEXT.log.highlight }), { key: 'Enter' }));
  return screen.getByRole('menu');
};
const turn = (label: string) => fireEvent.click(within(menu()).getByRole('menuitemcheckbox', { name: label }));
const answer = (names: readonly string[], total: number): GraphContaining => ({
  branches: names.map(name => ({ name, kind: name.includes('/') ? ('remote' as const) : ('local' as const) })),
  total,
});
const SEVEN = ['main', 'origin/main', 'a', 'b', 'c', 'long', 'topic'];

/** Where a rule of this selector alone stands in sections.css, and what it sets. */
const ruleOf = (selector: string): { at: number; body: string } => {
  const at = dnaSections.indexOf(`\n  ${selector} {`);
  if (at < 0) throw new Error(`no rule ${selector}`);
  return { at, body: dnaSections.slice(at, dnaSections.indexOf('}', at)) };
};

describe('highlights: which rows stand out', () => {
  it('current_branch_rows: the background --muted on the 47 rows on HEAD, not on 43 and 45; hover and choice over it', async () => {
    render(view(fakeGraphBackend({ model: MODEL() })));
    const table = await everyRow();
    expect(drawn(table)).toBe(49);
    const tinted = rowsWith(table, 'data-tinted');
    expect(tinted).toHaveLength(47);
    expect(tinted).not.toContain(43);
    expect(tinted).not.toContain(45);
    const tint = ruleOf('.kit-projects-log-graph-row[data-tinted]');
    expect(tint.body).toContain('background: var(--muted)');
    // The same weight of selector, later in the file: the pointer's and the choice's background win.
    expect(ruleOf('.kit-projects-log-graph-row:hover').at).toBeGreaterThan(tint.at);
    expect(ruleOf(".kit-projects-log-graph-row[aria-selected='true']").at).toBeGreaterThan(tint.at);
    expect(ruleOf(".kit-projects-log-graph-row[aria-selected='true']").body).toContain('var(--table-active)');
  });

  it('merge_rows_muted: the subject and the author muted on rows 0, 1, 38 and on no other', async () => {
    render(view(fakeGraphBackend({ model: MODEL() })));
    const table = await everyRow();
    expect(rowsWith(table, 'data-dimmed')).toEqual([0, 1, 38]);
    expect(dnaSections).toMatch(
      /\.kit-projects-log-graph-row\[data-dimmed\] \.kit-projects-log-graph-summary,\s*\.kit-projects-log-graph-row\[data-dimmed\] > \.kit-projects-log-graph-author \{\s*color: var\(--muted-foreground\);/,
    );
  });

  it('my_rows_bold: the author in bold on rows 0, 37, 38 — «you» already', async () => {
    render(view(fakeGraphBackend({ model: MODEL() })));
    const table = await everyRow();
    expect(rowsWith(table, 'data-bold-author')).toEqual([0, 37, 38]);
    for (const r of [0, 37, 38])
      expect((await arrived(table, r)).querySelector('.kit-projects-log-graph-author')!.textContent).toBe(TEXT.log.you);
    expect(ruleOf('.kit-projects-log-graph-row[data-bold-author] > .kit-projects-log-graph-author').body).toContain(
      'font-weight: var(--font-weight-semibold)',
    );
  });

  it('toggles_turn_off: «Current branch» off — no row tinted; the rest as they were; all three off — rows as without', async () => {
    render(view(fakeGraphBackend({ model: MODEL() })));
    const table = await everyRow();
    const items = within(menu()).getAllByRole('menuitemcheckbox');
    expect(items.map(i => [i.textContent, i.getAttribute('aria-checked')])).toEqual([
      ['Current branch', 'true'],
      ['My commits', 'true'],
      ['Merge commits', 'true'],
    ]);
    fireEvent.click(items[0]!);
    await settle(() => expect(rowsWith(table, 'data-tinted')).toEqual([]));
    expect(rowsWith(table, 'data-dimmed')).toEqual([0, 1, 38]);
    expect(rowsWith(table, 'data-bold-author')).toEqual([0, 37, 38]);
    expect(within(menu()).getByRole('menuitemcheckbox', { name: 'Current branch' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    act(() => void fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' }));
    turn('My commits');
    turn('Merge commits');
    await settle(() => expect(rowsWith(table, 'data-dimmed')).toEqual([]));
    expect(rowsWith(table, 'data-bold-author')).toEqual([]);
    expect((await arrived(table, 5)).getAttribute('aria-label')).not.toContain(TEXT.log.rowOnCurrentBranch);
  });

  it('the choice lasts while the page is open: the view shown again keeps it; nothing is written to the storage', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    const first = render(view(backend));
    await everyRow();
    turn('Current branch');
    first.unmount();
    render(view(backend));
    const table = await everyRow();
    expect(rowsWith(table, 'data-tinted')).toEqual([]);
    expect(rowsWith(table, 'data-dimmed')).toEqual([0, 1, 38]);
    expect(graphBehaviors.highlightMemory.off()).toEqual(new Set(['current-branch']));
  });

  it('aria_current_branch: row 5 is named «…, on the current branch»; row 43 is not', async () => {
    render(view(fakeGraphBackend({ model: MODEL() })));
    const table = await everyRow();
    expect(TEXT.log.rowOnCurrentBranch).toBe(', on the current branch');
    expect((await arrived(table, 5)).getAttribute('aria-label')).toContain(', on the current branch');
    expect((await arrived(table, 43)).getAttribute('aria-label')).not.toContain(', on the current branch');
  });

  it('styles are put together; a highlighter turned off adds nothing; the page memory tells its listeners', () => {
    const row = MODEL().row(0);
    expect(styleOf(row, ideHighlighters, new Set())).toEqual({
      tinted: true,
      boldAuthor: true,
      dimmed: true,
      said: TEXT.log.rowOnCurrentBranch,
    });
    expect(styleOf(row, ideHighlighters, new Set(['current-branch', 'merge-commits']))).toEqual({ boldAuthor: true });
    expect(styleOf(MODEL().row(43), ideHighlighters, new Set())).toEqual({});
    const memory = pageMemory();
    const told = vi.fn();
    const undo = memory.subscribe(told);
    const before = memory.off();
    expect(memory.off()).toBe(before);
    memory.set(new Set(['my-commits']));
    expect(told).toHaveBeenCalledTimes(1);
    expect(memory.off()).toEqual(new Set(['my-commits']));
    undo();
    memory.set(new Set());
    expect(told).toHaveBeenCalledTimes(1);
  });
});

describe('which branches hold the commit', () => {
  // The pause before the companion is asked runs on the fake clock.
  beforeEach(() => void vi.useFakeTimers());

  it('containing_after_pause: row 42 chosen — no call for 149 ms, «loading…» meanwhile; one at 150 ms, for row 42', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    render(view(backend));
    const table = await everyRow();
    fireEvent.click(await arrived(table, 42));
    await flush();
    expect(branchesLine()?.textContent).toBe('In branches: loading…');
    await advance(DETAIL_PAUSE_MS - 1);
    expect(containing(backend)).toEqual([]);
    await advance(1);
    await settle(() => expect(containing(backend)).toHaveLength(1));
    expect(containing(backend)[0]).toEqual({ project: PROJECT.id, snapshot: 'g_0000000001', row: 42 });
    await settle(() => expect(lineText()).toBe('In 7 branches: main, origin/main, a, b, c'));
    await idle(20);
    expect(containing(backend)).toHaveLength(1);
  });

  it('containing_shows_five: seven branches — «In 7 branches: main, origin/main, a, b, c» and «Show all»; then all 7', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    backend.containing = () => answer(SEVEN, 7);
    render(view(backend));
    const table = await everyRow();
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(lineText()).toBe('In 7 branches: main, origin/main, a, b, c'));
    // The current branch in bold.
    expect(branchesLine()!.querySelector('strong')!.textContent).toBe('main');
    const all = screen.getByRole('button', { name: 'Show all' });
    fireEvent.click(all);
    await settle(() => expect(lineText()).toBe('In 7 branches: main, origin/main, a, b, c, long, topic'));
    expect(screen.queryByRole('button', { name: 'Show all' })).toBeNull();
  });

  it('not_in_branch: total 0 — «Not in any branch.»', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    backend.containing = () => answer([], 0);
    render(view(backend));
    const table = await everyRow();
    fireEvent.click(await arrived(table, 48));
    await settle(() => expect(lineText()).toBe('Not in any branch.'));
  });

  it('more_than_hundred: 100 names of 150 — five and «Show all»; then the 100 and «and 50 more»', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    const names = Array.from({ length: 100 }, (_, i) => `b${String(i).padStart(3, '0')}`);
    backend.containing = () => answer(names, 150);
    render(view(backend));
    const table = await everyRow();
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(lineText()).toBe('In 150 branches: b000, b001, b002, b003, b004'));
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    await settle(() => expect(lineText()).toBe(`In 150 branches: ${names.join(', ')} and 50 more`));
    expect(branchesLine()!.querySelectorAll('span')).toHaveLength(100);
  });

  it('filtered_uses_plain_snapshot: a table filtered by "c0" — opened without filters, c06 found there, asked there', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    render(view(backend));
    const input = await settle(() => screen.getByPlaceholderText(TEXT.log.filterText));
    fireEvent.change(input, { target: { value: 'c0' } });
    fireEvent.submit(input.closest('form')!);
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(2));
    // The filtered table holds c09 … c00: c06 is its row 3, and row 36 of the history without filters.
    const table = await grid();
    await arrived(table, 9);
    const c06 = backend.model.row(36);
    expect(c06.summary).toBe('Commit c06');
    const shown = await arrived(table, 3);
    expect(shown.dataset.sha).toBe(c06.sha);
    fireEvent.click(shown);
    await settle(() => expect(containing(backend)).toHaveLength(1));
    const opens = backend.of('git.graph.open').map(c => c.params);
    expect(opens[1]).toEqual({ project: PROJECT.id, order: 'date', text: 'c0' });
    expect(opens[2]).toEqual({ project: PROJECT.id, order: 'date' });
    // The plain snapshot is the third opened.
    const plain = 'g_0000000003';
    expect(backend.of('git.graph.find').map(c => c.params)).toEqual([
      { project: PROJECT.id, snapshot: plain, sha: c06.sha },
    ]);
    expect(containing(backend)).toEqual([{ project: PROJECT.id, snapshot: plain, row: 36 }]);
    await settle(() => expect(lineText()).toMatch(/^In \d+ branches: main, origin\/main/));
    // Another commit of the same table: the plain snapshot is not opened again.
    fireEvent.click(await arrived(table, 5));
    await settle(() => expect(containing(backend)).toHaveLength(2));
    expect(backend.of('git.graph.open')).toHaveLength(3);
  });

  it('subfolder_hides_line: the snapshot without filters is filtered too — no «In branches» line, no containing', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    backend.subfolder = true;
    render(view(backend));
    const table = await everyRow();
    fireEvent.click(await arrived(table, 42));
    // The table's own snapshot is filtered with no filter set: nothing more is opened to tell.
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(1));
    await idle(20);
    expect(branchesLine()).toBeNull();
    expect(containing(backend)).toEqual([]);
    expect(backend.of('git.graph.find')).toEqual([]);
    expect(backend.of('git.graph.open')).toHaveLength(1);
  });

  it('late_answer_dropped: 42 chosen, then 40 before 42’s answer — 40’s is shown, 42’s dropped', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    backend.containing = row => answer([`only-${row}`], 1);
    const inner = backend.call.bind(backend);
    let let42Go = (): void => undefined;
    backend.call = <M extends Method>(method: M, params: Params<M>): Promise<Result<M>> => {
      const result = inner(method, params);
      if (method !== 'git.graph.containing' || (params as { row: number }).row !== 42) return result;
      return new Promise(resolve => (let42Go = () => void result.then(resolve)));
    };
    render(view(backend));
    const table = await everyRow();
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(containing(backend)).toHaveLength(1));
    fireEvent.click(await arrived(table, 40));
    await settle(() => expect(lineText()).toBe('In 1 branch: only-40'));
    let42Go();
    await idle(10);
    expect(lineText()).toBe('In 1 branch: only-40');
    expect(containing(backend).map(p => p.row)).toEqual([42, 40]);
  });

  it('a stale snapshot is opened again and asked once more; another failure is an error line', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    render(view(backend));
    const table = await everyRow();
    backend.failNext('git.graph.containing', 'stale-snapshot', { reason: 'changed' });
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(lineText()).toBe('In 7 branches: main, origin/main, a, b, c'));
    expect(backend.of('git.graph.open').map(c => c.params)).toEqual([
      { project: PROJECT.id, order: 'date' },
      { project: PROJECT.id, order: 'date' },
    ]);
    expect(backend.of('git.graph.find').map(c => c.params.sha)).toEqual([backend.model.row(42).sha]);
    expect(containing(backend).map(p => [p.snapshot, p.row])).toEqual([
      ['g_0000000001', 42],
      ['g_0000000002', 42],
    ]);
    // Stale twice: said, not asked a third time.
    backend.failNext('git.graph.containing', 'stale-snapshot', { reason: 'changed' });
    backend.failNext('git.graph.containing', 'stale-snapshot', { reason: 'changed' });
    fireEvent.click(await arrived(table, 40));
    await settle(() => expect(branchesLine()?.dataset.logBranches).toBe('failed'));
    expect(containing(backend)).toHaveLength(4);
    backend.failNext('git.graph.containing', 'internal');
    fireEvent.click(await arrived(table, 38));
    await settle(() => expect(branchesLine()?.dataset.logBranches).toBe('failed'));
    expect(branchesLine()!.getAttribute('role')).toBe('alert');
  });

  it('an older companion without git.graph.containing: no line, no call', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    const methods = backend.capabilities().methods.filter(m => m !== 'git.graph.containing');
    backend.capabilities = () => ({ methods, demo: false });
    render(view(backend));
    const table = await everyRow();
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(document.querySelector('[data-commit]')).not.toBeNull());
    await idle(20);
    expect(branchesLine()).toBeNull();
    expect(containing(backend)).toEqual([]);
  });
});

describe('which branches: cost, counted', () => {
  beforeEach(() => void vi.useFakeTimers());

  it('one_call_per_settled_selection: ten moves down 50 ms apart — exactly one containing, for the last row', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    render(view(backend));
    const table = await everyRow();
    fireEvent.click(await arrived(table, 0));
    for (let i = 0; i < 10; i++) {
      await advance(50);
      act(() => void fireEvent.keyDown(table, { key: 'ArrowDown' }));
    }
    await advance(DETAIL_PAUSE_MS);
    await settle(() => expect(containing(backend)).toHaveLength(1));
    await advance(10 * DETAIL_PAUSE_MS);
    expect(containing(backend).map(p => p.row)).toEqual([10]);
  });

  it('no_find_on_same_snapshot: without filters — git.graph.find never called; the table’s snapshot and rows asked', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    render(view(backend));
    const table = await everyRow();
    for (const r of [42, 40, 5]) {
      fireEvent.click(await arrived(table, r));
      await settle(() => expect(containing(backend).at(-1)?.row).toBe(r));
    }
    expect(backend.of('git.graph.find')).toEqual([]);
    expect(backend.of('git.graph.open')).toHaveLength(1);
    expect(new Set(containing(backend).map(p => p.snapshot))).toEqual(new Set(['g_0000000001']));
  });

  it('details_requeried (refresh): a commit on top keeps f1 chosen — containing asked again, once, for its new row 43', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    const { rerender } = render(view(backend));
    const table = await everyRow();
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(containing(backend)).toHaveLength(1));
    backend.model = namedModel([{ name: 'N', parents: ['M2'] }, ...G_REAL]);
    rerender(view(backend, { status: status('b'.repeat(40)) }));
    await settle(() => expect(backend.of('git.graph.open')).toHaveLength(2));
    await settle(() => expect(containing(backend)).toHaveLength(2));
    await idle(20);
    expect(containing(backend)).toEqual([
      { project: PROJECT.id, snapshot: 'g_0000000001', row: 42 },
      { project: PROJECT.id, snapshot: 'g_0000000002', row: 43 },
    ]);
    // The refresh's own find of the chosen commit, and no other.
    expect(backend.of('git.graph.find').map(c => c.params.sha)).toEqual([backend.model.row(43).sha]);
  });

  it('a refresh that takes the chosen commit away: the details know it from the refresh — no find of their own', async () => {
    const backend = fakeGraphBackend({ model: MODEL() });
    const { rerender } = render(view(backend));
    const table = await everyRow();
    const f1 = backend.model.row(42).sha;
    fireEvent.click(await arrived(table, 42));
    await settle(() => expect(containing(backend)).toHaveLength(1));
    // A force-push took f1 away: f2 now on c03.
    backend.model = namedModel(
      G_REAL.filter(c => c.name !== 'f1').map(c => (c.name === 'f2' ? { ...c, parents: ['c03'] } : c)),
    );
    rerender(view(backend, { status: status('b'.repeat(40)) }));
    await settle(() => expect(document.querySelector('[data-log="selected-gone"]')).not.toBeNull());
    await settle(() => expect(lineText()).toBe(TEXT.log.inNoBranch));
    await idle(20);
    // The refresh's own find of the chosen commit, and no other; nothing asked about a commit that is not there.
    expect(backend.of('git.graph.find').map(c => c.params.sha)).toEqual([f1]);
    expect(containing(backend)).toHaveLength(1);
  });

  it('a refresh while the chosen row is out of view: its row is the one the refresh found — no find of its own', async () => {
    box = { width: 800, height: 480 };
    const backend = fakeGraphBackend({ model: chainModel(1000) });
    const { rerender } = render(view(backend));
    const table = await grid();
    const scroller = table.querySelector<HTMLElement>('.kit-projects-log-graph-scroll')!;
    const scrollTo = (top: number) => {
      scroller.scrollTop = top;
      act(() => void fireEvent.scroll(scroller));
    };
    scrollTo(300 * 24);
    fireEvent.click(await arrived(table, 305));
    await settle(() => expect(containing(backend)).toHaveLength(1));
    scrollTo(600 * 24);
    await arrived(table, 600);
    rerender(view(backend, { status: status('b'.repeat(40)) }));
    await settle(() => expect(containing(backend)).toHaveLength(2));
    await idle(20);
    const sha = backend.model.row(305).sha;
    expect(backend.of('git.graph.find').map(c => c.params.sha)).toEqual([backend.model.row(600).sha, sha]);
    expect(containing(backend)).toEqual([
      { project: PROJECT.id, snapshot: 'g_0000000001', row: 305 },
      { project: PROJECT.id, snapshot: 'g_0000000002', row: 305 },
    ]);
  });
});
