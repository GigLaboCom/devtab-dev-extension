/**
 * Two branches against each other (./BranchCompare.tsx, ./useBranchCompare.ts, ./usePlainSnapshot.ts) in the Git log
 * view (../CommitsPanel.tsx) over the fake backend (./fakeGraph.ts with ./compareFake.ts: `git.graph.compare` worked out
 * from the history as the companion does). G-REAL by date: 0 `M2` (`main`, current), 1 `O` (`origin/main`), 2 `c1`
 * (`c`), 3 `b1` (`b`), 4 `a1` (`a`), 5 `c37`, 37 `L1` (`long`), 40 `f2` (`topic`), 43 `p2` (`gh-pages`), 45 `p1`. Every
 * box is 480 px tall (20 rows). Waits count turns; cost is counted in calls.
 */
import {
  BASE_SUMMARY_CHARS,
  MAX_COMPARE_MENU_ITEMS,
  defaultPair,
  menuBranches,
  rowsToAsk,
  shortSubject,
} from './branchRules';
import { withCompare } from './compareFake';
import { G_REAL, PROJECT, chainModel, fakeGraphBackend, namedModel } from './fakeGraph';
import { MAX_LIST_RUNS } from './listRows';
import { CommitsPanel } from '../CommitsPanel';
import { NO_GIT_ACTIVITY } from '../gitActivity';
import { TEXT } from '../text';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Workspace } from '../useWorkspace';
import type { CompareControl } from './compareFake';
import type { FakeGraphBackend } from './fakeGraph';
import type { ProjectBackend } from '@src/projects/backend';
import type { GraphRef } from '@src/projects/types';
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

const DATED = namedModel(G_REAL);
const sha = (row: number) => DATED.row(row).sha;
const range = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, i) => from + i);
/** `n` commits in one line with two branches: `main` (current) on row 0, `old` on row 1. */
const chained = (n: number) => ({
  ...chainModel(n),
  refs: [
    { name: 'main', kind: 'local' as const, current: true, row: 0 },
    { name: 'old', kind: 'local' as const, current: false, row: 1 },
  ],
});

const setUp = (model = DATED): { backend: FakeGraphBackend; control: CompareControl } => {
  const backend = fakeGraphBackend({ model });
  return { backend, control: withCompare(backend) };
};
const grid = () => settle(() => screen.getByRole('grid', { name: TEXT.log.listLabel }));
const arrived = (table: HTMLElement, row: number) =>
  settle(() => {
    const found = table.querySelector<HTMLElement>(`[role="row"][data-row="${row}"][data-sha]`);
    if (!found) throw new Error(`row ${row} has not come`);
    return found;
  });
const selectedRows = (table: HTMLElement) =>
  [...table.querySelectorAll<HTMLElement>('[role="row"][aria-selected="true"]')].map(r => Number(r.dataset.row));
const compares = (backend: FakeGraphBackend) => backend.of('git.graph.compare').map(c => c.params);
const listCalls = (backend: FakeGraphBackend) =>
  backend.of('git.graph.rows').flatMap(c => (Array.isArray(c.params.list) ? [c.params.list as number[]] : []));
const runsOf = (list: readonly number[]) => {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted.filter((r, i) => i === 0 || sorted[i - 1] !== r - 1).length;
};

const compareButton = () => screen.queryByRole('button', { name: TEXT.log.compareBranches });
const field = (name: string) => screen.getByRole<HTMLInputElement>('combobox', { name });
/** Chooses `branch` in the field named `name` from its list. */
const choose = async (name: string, branch: string) => {
  act(() => void fireEvent.click(field(name)));
  const list = await settle(() => screen.getByRole('listbox', { name }));
  act(() => void fireEvent.click(within(list).getByRole('option', { name: branch })));
};
/** «Compare branches…», then the two fields as asked. */
const comparing = async (a: string | null, b: string | null) => {
  const button = await settle(() => {
    const found = compareButton();
    if (!found) throw new Error('no «Compare branches…» yet');
    return found;
  });
  act(() => void fireEvent.click(button));
  await settle(() => field(TEXT.log.compareBranch));
  if (a !== null && field(TEXT.log.compareBranch).value !== a) await choose(TEXT.log.compareBranch, a);
  if (b !== null && field(TEXT.log.compareAgainst).value !== b) await choose(TEXT.log.compareAgainst, b);
};
const side = (branch: string) => screen.getByRole('region', { name: TEXT.log.compareOnly(branch) });
const sideRows = (branch: string) =>
  [...side(branch).querySelectorAll<HTMLElement>('li[data-sha]')].map(
    li => li.querySelector('.kit-projects-log-summary')!.textContent,
  );
const baseLine = () => document.querySelector<HTMLElement>('[data-compare-base]')!;
const listScroller = (branch: string) => side(branch).querySelector<HTMLElement>('.kit-projects-log-compare-scroll')!;
const openMenu = async (table: HTMLElement, row: number) => {
  const target = await arrived(table, row);
  act(() => void fireEvent.contextMenu(target));
  return settle(() => screen.getByRole('menu'));
};
const compareItems = (menu: HTMLElement) =>
  [...menu.querySelectorAll<HTMLElement>('[data-item^="compare-branch:"]')].map(item => item.textContent);

describe('opening the comparison', () => {
  it('menu_item: row 3 (b1) offers «Compare b with main»; choosing it — git.graph.compare {a: 3, b: 0}', async () => {
    const { backend } = setUp();
    render(view(backend));
    const table = await grid();
    let menu = await openMenu(table, 3);
    expect(compareItems(menu)).toEqual([TEXT.log.compareBranchWith('b', 'main')]);
    act(() => void fireEvent.click(menu.querySelector('[data-item="compare-branch:b"]')!));
    await settle(() => expect(compares(backend)).toHaveLength(1));
    expect(compares(backend)[0]).toEqual({ project: PROJECT.id, snapshot: 'g_0000000001', a: 3, b: 0 });
    // b is merged into main: nothing only in b.
    await settle(() => expect(side('b').textContent).toContain(TEXT.log.compareEverything('b', 'main')));
    expect(field(TEXT.log.compareBranch).value).toBe('b');
    expect(field(TEXT.log.compareAgainst).value).toBe('main');
    // The current branch's own row offers none; origin/main's offers itself.
    menu = await openMenu(table, 0);
    expect(compareItems(menu)).toEqual([]);
    menu = await openMenu(table, 1);
    expect(compareItems(menu)).toEqual([TEXT.log.compareBranchWith('origin/main', 'main')]);
  });

  it('defaults: by the button, git.refs.main = origin/main — «Branch» main, «Against» origin/main', async () => {
    const { backend, control } = setUp();
    control.main = 'origin/main';
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing(null, null);
    expect(field(TEXT.log.compareBranch).value).toBe('main');
    expect(field(TEXT.log.compareAgainst).value).toBe('origin/main');
    await settle(() =>
      expect(compares(backend)).toEqual([{ project: PROJECT.id, snapshot: 'g_0000000001', a: 0, b: 1 }]),
    );
  });

  it('without git.refs.main «Against» is empty and nothing is compared; the fields list the branches in label order', async () => {
    const { backend } = setUp();
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing(null, null);
    expect(field(TEXT.log.compareAgainst).value).toBe('');
    act(() => void fireEvent.click(field(TEXT.log.compareAgainst)));
    const list = await settle(() => screen.getByRole('listbox', { name: TEXT.log.compareAgainst }));
    expect(
      within(list)
        .getAllByRole('option')
        .map(o => o.textContent),
    ).toEqual(['main', 'origin/main', 'a', 'b', 'c', 'gh-pages', 'long', 'topic']);
    await idle();
    expect(compares(backend)).toEqual([]);
    expect(screen.getByRole('button', { name: TEXT.log.compareShowFiles }).hasAttribute('disabled')).toBe(true);
  });

  it('filtered_uses_plain: the table filtered by text c0 — git.graph.open without filters, compare on its snapshot', async () => {
    const { backend, control } = setUp();
    render(view(backend));
    const table = await grid();
    await arrived(table, 0);
    const text = screen.getByRole('searchbox', { name: TEXT.log.filterText });
    act(() => void fireEvent.change(text, { target: { value: 'c0' } }));
    act(() => void fireEvent.submit(text.closest('form')!));
    await settle(() => expect(control.opened.some(o => o.params.text === 'c0')).toBe(true));
    // Opened when the comparison is shown, not when the table is filtered.
    await comparing('a', 'b');
    const plain = await settle(() => {
      const found = control.opened.filter(o => o.params.text === undefined).at(-1);
      if (!found || control.opened.indexOf(found) === 0) throw new Error('no plain snapshot yet');
      return found;
    });
    expect(plain.params).toEqual({ project: PROJECT.id, order: 'date' });
    await settle(() => expect(compares(backend)).toHaveLength(1));
    expect(compares(backend)[0]!.snapshot).toBe(plain.snapshot);
    await settle(() => expect(sideRows('a')).toEqual(['Commit a1']));
    // A click finds the commit in the filtered table.
    const finds = backend.of('git.graph.find').length;
    act(() => void fireEvent.click(side('a').querySelector('button')!));
    await settle(() => expect(backend.of('git.graph.find')).toHaveLength(finds + 1));
    const filteredSnapshot = control.opened.find(o => o.params.text === 'c0')!.snapshot;
    expect(backend.of('git.graph.find').at(-1)!.params).toEqual({
      project: PROJECT.id,
      snapshot: filteredSnapshot,
      sha: sha(4),
    });
    // The filtered table is a table of its own: it holds c09 … c00, not a1 — nothing chosen there, and said.
    await settle(() => expect(document.querySelector('[data-log="not-in-graph"]')).not.toBeNull());
    expect(selectedRows(await grid())).toEqual([]);
  });

  it('subfolder_hidden: the snapshot without filters is filtered — no button, no menu items', async () => {
    const { backend, control } = setUp();
    control.subfolder = true;
    render(view(backend));
    const table = await grid();
    await arrived(table, 3);
    await idle();
    expect(compareButton()).toBeNull();
    expect(compareItems(await openMenu(table, 3))).toEqual([]);
  });
});

describe('the two lists', () => {
  it('a_against_b: compare {a: 4, b: 3} — only a1, only b1, they share c37', async () => {
    const { backend } = setUp();
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('a', 'b');
    await settle(() => expect(sideRows('b')).toEqual(['Commit b1']));
    expect(compares(backend)).toEqual([{ project: PROJECT.id, snapshot: 'g_0000000001', a: 4, b: 3 }]);
    expect(sideRows('a')).toEqual(['Commit a1']);
    expect(screen.getByRole('heading', { name: TEXT.log.compareTitle('a', 'b') })).toBeTruthy();
    await settle(() => expect(baseLine().textContent).toBe(TEXT.log.compareBase(DATED.row(5).short, 'Commit c37')));
    expect(within(side('a')).getByText(TEXT.log.compareCount(1))).toBeTruthy();
    expect(side('a').querySelector('[data-compare-listed]')).toBeNull();
  });

  it('fully_merged: main against topic — 41 commits, «Everything in topic is in main.»', async () => {
    const { backend } = setUp();
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('main', 'topic');
    await settle(() => expect(side('topic').textContent).toContain(TEXT.log.compareEverything('topic', 'main')));
    expect(compares(backend)).toEqual([{ project: PROJECT.id, snapshot: 'g_0000000001', a: 0, b: 40 }]);
    expect(TEXT.log.compareEverything('topic', 'main')).toBe('Everything in topic is in main.');
    expect(within(side('main')).getByText('41 commits')).toBeTruthy();
    await settle(() => expect(baseLine().textContent).toBe(TEXT.log.compareBase(DATED.row(40).short, 'Commit f2')));
  });

  it('unrelated: main against gh-pages — «No common commit.», gh-pages has its 2 commits', async () => {
    const { backend } = setUp();
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('main', 'gh-pages');
    await settle(() => expect(sideRows('gh-pages')).toEqual(['Commit p2', 'Commit p1']));
    expect(baseLine().textContent).toBe('No common commit.');
    expect(within(side('gh-pages')).getByText('2 commits')).toBeTruthy();
  });

  it('more than the companion lists: the first 1000 and «Only the first 1,000 are listed.»', async () => {
    const { backend, control } = setUp(chained(1200));
    control.answer = () => ({
      onlyA: Array.from({ length: 1000 }, (_, i) => i),
      onlyB: [],
      totalA: 1199,
      totalB: 0,
      base: 1199,
    });
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('main', 'old');
    await settle(() =>
      expect(side('main').querySelector('[data-compare-listed]')?.textContent).toBe(TEXT.log.compareListed(1000)),
    );
    expect(within(side('main')).getByText(TEXT.log.compareCount(1199))).toBeTruthy();
  });

  it('click_selects_in_table: a click on Commit a1 chooses row 4 in the table, the comparison stays; Enter shows it', async () => {
    const { backend } = setUp();
    render(view(backend));
    const table = await grid();
    await arrived(table, 0);
    await comparing('a', 'b');
    await settle(() => expect(sideRows('a')).toEqual(['Commit a1']));
    const row = side('a').querySelector<HTMLButtonElement>('button')!;
    act(() => void fireEvent.click(row));
    await settle(() => expect(selectedRows(table)).toEqual([4]));
    expect(document.querySelector('[data-branches="a..b"]')).not.toBeNull();
    expect(document.querySelector('[data-commit]')).toBeNull();
    expect(row.getAttribute('aria-current')).toBe('true');
    act(() => void fireEvent.keyDown(row, { key: 'Enter' }));
    await settle(() => expect(document.querySelector(`[data-commit="${sha(4)}"]`)).not.toBeNull());
    expect(document.querySelector('[data-branches]')).toBeNull();
  });

  it('a click far down the table puts the row in the middle; a double click shows the commit', async () => {
    const { backend } = setUp();
    render(view(backend));
    const table = await grid();
    await arrived(table, 0);
    await comparing('main', 'topic');
    await settle(() => expect(side('main').querySelector('li[data-row="29"][data-sha]')).not.toBeNull());
    // Row 32 is the list's 33rd: drawn once the list is scrolled.
    expect(side('main').querySelector('li[data-row="32"]')).toBeNull();
    const list = listScroller('main');
    list.scrollTop = 240;
    act(() => void fireEvent.scroll(list));
    await settle(() => expect(side('main').querySelector('li[data-row="32"][data-sha]')).not.toBeNull());
    const c09 = side('main').querySelector<HTMLElement>('li[data-row="32"] button')!;
    act(() => void fireEvent.click(c09));
    await settle(() => expect(selectedRows(table)).toEqual([32]));
    const scroller = table.querySelector<HTMLElement>('.kit-projects-log-graph-scroll')!;
    expect(scroller.scrollTop).toBe(32 * 24 - (480 - 24) / 2);
    act(() => void fireEvent.doubleClick(c09));
    await settle(() => expect(document.querySelector(`[data-commit="${sha(32)}"]`)).not.toBeNull());
  });

  it('show_files: «Show changed files» — git.changes {from: b1, to: a1, mergeBase: true}', async () => {
    const { backend } = setUp();
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('a', 'b');
    await settle(() => expect(sideRows('a')).toEqual(['Commit a1']));
    act(() => void fireEvent.click(screen.getByRole('button', { name: TEXT.log.compareShowFiles })));
    await settle(() => expect(backend.of('git.changes')).toHaveLength(1));
    expect(backend.of('git.changes')[0]!.params).toEqual({
      project: PROJECT.id,
      from: sha(3),
      to: sha(4),
      mergeBase: true,
    });
    expect(screen.getByRole('heading', { name: 'Changes from where a left b' })).toBeTruthy();
  });

  it('same_branch_disabled: a against a — «Show changed files» inactive, nothing compared', async () => {
    const { backend } = setUp();
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('a', 'a');
    await idle();
    expect(field(TEXT.log.compareBranch).value).toBe('a');
    expect(field(TEXT.log.compareAgainst).value).toBe('a');
    expect(screen.getByRole('button', { name: TEXT.log.compareShowFiles }).hasAttribute('disabled')).toBe(true);
    expect(compares(backend)).toEqual([]);
  });

  it('late_answer_dropped: b changed before the answer — the last choice’s answer is shown', async () => {
    const { backend, control } = setUp();
    control.hold = true;
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('a', 'b');
    await settle(() => expect(compares(backend)).toHaveLength(1));
    await choose(TEXT.log.compareAgainst, 'c');
    await settle(() => expect(compares(backend)).toHaveLength(2));
    await act(async () => control.release(1));
    await settle(() => expect(sideRows('c')).toEqual(['Commit c1']));
    await act(async () => control.release(0));
    await idle();
    expect(sideRows('c')).toEqual(['Commit c1']);
    expect(screen.queryByRole('region', { name: TEXT.log.compareOnly('b') })).toBeNull();
    expect(compares(backend).map(c => c.b)).toEqual([3, 2]);
  });

  it('a new snapshot (the other order) asks again on its rows: a1 is row 5, b1 row 4 grouped', async () => {
    const { backend } = setUp();
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('a', 'b');
    await settle(() => expect(sideRows('a')).toEqual(['Commit a1']));
    act(() => void fireEvent.click(screen.getByRole('radio', { name: TEXT.log.orderGrouped })));
    await settle(() => expect(compares(backend)).toHaveLength(2));
    expect(compares(backend)[1]).toEqual({ project: PROJECT.id, snapshot: 'g_0000000002', a: 5, b: 4 });
    await settle(() => expect(side('a').querySelector('li[data-row="5"][data-sha]')).not.toBeNull());
    expect(sideRows('a')).toEqual(['Commit a1']);
  });

  it('stale-snapshot: the snapshot opened again and the pair asked once more; stale again — said', async () => {
    const { backend, control } = setUp();
    control.failNext('stale-snapshot', { reason: 'changed' });
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('a', 'b');
    await settle(() => expect(sideRows('a')).toEqual(['Commit a1']));
    expect(compares(backend).map(c => c.snapshot)).toEqual(['g_0000000001', 'g_0000000002']);
    // Twice in a row for one pair: the second is said.
    control.failNext('stale-snapshot', { reason: 'changed' });
    control.failNext('stale-snapshot', { reason: 'changed' });
    await choose(TEXT.log.compareAgainst, 'c');
    await settle(() => expect(compares(backend)).toHaveLength(4));
    await settle(() => expect(document.querySelector('.kit-projects-log-compare [role="alert"]')).not.toBeNull());
    expect(compares(backend).map(c => c.b)).toEqual([3, 3, 2, 2]);
  });
});

describe('cost, counted', () => {
  it('one_compare_per_choice: each new pair — exactly one git.graph.compare', async () => {
    const { backend } = setUp();
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('a', 'b');
    await settle(() => expect(sideRows('a')).toEqual(['Commit a1']));
    expect(compares(backend)).toHaveLength(1);
    await choose(TEXT.log.compareAgainst, 'c');
    await settle(() => expect(sideRows('c')).toEqual(['Commit c1']));
    expect(compares(backend)).toHaveLength(2);
    await choose(TEXT.log.compareBranch, 'main');
    await settle(() => expect(side('c').textContent).toContain(TEXT.log.compareEverything('c', 'main')));
    await idle();
    expect(compares(backend)).toHaveLength(3);
  });

  it('only_visible_rows: two lists of 1000 rows, not scrolled — one git.graph.rows each, the 20 seen and 10 more', async () => {
    const { backend, control } = setUp(chained(3000));
    control.answer = () => ({
      onlyA: Array.from({ length: 1000 }, (_, i) => 1000 + i),
      onlyB: Array.from({ length: 1000 }, (_, i) => 2000 + i),
      totalA: 1000,
      totalB: 1000,
      base: null,
    });
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('main', 'old');
    await settle(() => expect(side('old').querySelector('li[data-row="2029"][data-sha]')).not.toBeNull());
    await settle(() => expect(side('main').querySelector('li[data-row="1029"][data-sha]')).not.toBeNull());
    await idle();
    expect(listCalls(backend)).toEqual([range(1000, 1030), range(2000, 2030)]);
  });

  it('rows_batched: 1000 rows, every second one, scrolled to the end — each call ≤ 200 rows and ≤ 16 runs, ≤ 63 calls', async () => {
    const { backend, control } = setUp(chained(3000));
    const only = Array.from({ length: 1000 }, (_, i) => 1000 + 2 * i);
    control.answer = () => ({ onlyA: only, onlyB: [], totalA: 1000, totalB: 0, base: null });
    render(view(backend));
    await arrived(await grid(), 0);
    await comparing('main', 'old');
    await settle(() => expect(side('main').querySelector(`li[data-row="${only[29]}"][data-sha]`)).not.toBeNull());
    const scroller = listScroller('main');
    for (let top = 480; top <= 1000 * 24 - 480; top += 480) {
      scroller.scrollTop = top;
      act(() => void fireEvent.scroll(scroller));
      const last = only[Math.min(999, Math.floor((top + 479) / 24))]!;
      await settle(() => expect(side('main').querySelector(`li[data-row="${last}"][data-sha]`)).not.toBeNull());
    }
    await idle();
    const calls = listCalls(backend);
    expect(new Set(calls.flat())).toEqual(new Set(only));
    for (const list of calls) {
      expect(list.length).toBeLessThanOrEqual(200);
      expect(runsOf(list)).toBeLessThanOrEqual(MAX_LIST_RUNS);
    }
    expect(calls.length).toBeLessThanOrEqual(Math.ceil(1000 / 16));
  });
});

describe('the rules', () => {
  const ref = (name: string, kind: GraphRef['kind'] = 'local', current = false): GraphRef => ({ name, kind, current });
  const branches = ['main', 'origin/main', 'a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name, row) => ({
    name,
    kind: name.includes('/') ? ('remote' as const) : ('local' as const),
    row,
    current: name === 'main',
  }));

  it('a row offers at most five of its branches, never the current one, in label order', () => {
    const refs = [
      ref('HEAD', 'head'),
      ref('main', 'local', true),
      ...'gfedcba'.split('').map(n => ref(n)),
      ref('v1', 'tag'),
    ];
    expect(menuBranches(refs, branches, 'main')).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(MAX_COMPARE_MENU_ITEMS).toBe(5);
    expect(menuBranches([ref('a')], branches, null)).toEqual([]);
  });

  it('the fields start with the current branch and main; main when current, or unknown, is left empty', () => {
    expect(defaultPair(branches, 'main', 'origin/main')).toEqual({ a: 'main', b: 'origin/main' });
    expect(defaultPair(branches, 'main', 'main')).toEqual({ a: 'main', b: '' });
    expect(defaultPair(branches, null, 'nowhere')).toEqual({ a: '', b: '' });
  });

  it('the shared commit’s subject: 60 characters at most', () => {
    expect(shortSubject('x'.repeat(60))).toBe('x'.repeat(60));
    expect(shortSubject('x'.repeat(61))).toBe(`${'x'.repeat(59)}…`);
    expect([...shortSubject('я'.repeat(100))]).toHaveLength(BASE_SUMMARY_CHARS);
  });

  it('rows to ask: consecutive rows exactly as drawn; scattered rows fill the call; held rows are left out', () => {
    const consecutive = range(100, 1100);
    expect(rowsToAsk(consecutive, 0, 29, () => false)).toEqual(range(100, 130));
    const scattered = range(0, 100).map(i => 3 * i);
    expect(rowsToAsk(scattered, 0, 9, () => false)).toEqual(range(0, 16).map(i => 3 * i));
    expect(rowsToAsk(scattered, 0, 9, r => r < 15)).toEqual(range(5, 21).map(i => 3 * i));
    expect(rowsToAsk(scattered, 0, 9, () => true)).toEqual([]);
    expect(rowsToAsk(scattered, 0, 9, () => false, [1000])).toEqual([...range(0, 15).map(i => 3 * i), 1000]);
  });
});
