/**
 * The snapshot without a filter (./usePlainSnapshot.ts) shared by «which branches hold this commit» (./containing.ts)
 * and comparing branches (./useBranchCompare.ts) in the Git log view (../CommitsPanel.tsx), over the fake backend
 * (./fakeGraph.ts with ./compareFake.ts). G-REAL by date; `text: "c0"` filters it to c09 … c00 (c06 is row 3 there and
 * row 36 without the filter). Opened only when one of the two needs it, once per snapshot of the table, whichever asks
 * first; never for a project that is a folder inside its repository when the page can tell. Pauses run on fake timers;
 * waits count turns; cost is counted in calls.
 */
import { withCompare } from './compareFake';
import { G_REAL, PROJECT, fakeGraphBackend, namedModel } from './fakeGraph';
import { CommitsPanel } from '../CommitsPanel';
import { NO_GIT_ACTIVITY } from '../gitActivity';
import { TEXT } from '../text';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workspace } from '../useWorkspace';
import type { CompareControl } from './compareFake';
import type { FakeGraphBackend } from './fakeGraph';
import type { ProjectBackend } from '@src/projects/backend';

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
  vi.useFakeTimers();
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

const DATED = namedModel(G_REAL);
const setUp = (): { backend: FakeGraphBackend; control: CompareControl } => {
  const backend = fakeGraphBackend({ model: DATED });
  const control = withCompare(backend);
  render(<CommitsPanel workspace={workspaceOf(backend)} />);
  return { backend, control };
};
const grid = () => settle(() => screen.getByRole('grid', { name: TEXT.log.listLabel }));
const arrived = (table: HTMLElement, row: number) =>
  settle(() => {
    const found = table.querySelector<HTMLElement>(`[role="row"][data-row="${row}"][data-sha]`);
    if (!found) throw new Error(`row ${row} has not come`);
    return found;
  });
const opens = (backend: FakeGraphBackend) => backend.of('git.graph.open').map(c => c.params);
const snapshotsOf = (backend: FakeGraphBackend, method: 'git.graph.containing' | 'git.graph.compare') =>
  backend.of(method).map(c => c.params.snapshot);
const compareButton = () => screen.queryByRole('button', { name: TEXT.log.compareBranches });
const field = (name: string) => screen.getByRole<HTMLInputElement>('combobox', { name });
const branchesLine = () => document.querySelector<HTMLElement>('[data-log-branches]');

/** Filters the table by `text` at once (Enter) and waits for its snapshot. */
const filterBy = async (backend: FakeGraphBackend, text: string) => {
  const input = screen.getByRole('searchbox', { name: TEXT.log.filterText });
  act(() => void fireEvent.change(input, { target: { value: text } }));
  act(() => void fireEvent.submit(input.closest('form')!));
  await settle(() => expect(opens(backend).some(p => p.text === text)).toBe(true));
  const table = await grid();
  await arrived(table, 0);
  return table;
};
/** «Compare branches…», then `a` against `b` from the fields' lists. */
const comparing = async (a: string, b: string) => {
  act(() => void fireEvent.click(compareButton()!));
  for (const [name, branch] of [
    [TEXT.log.compareBranch, a],
    [TEXT.log.compareAgainst, b],
  ] as const) {
    await settle(() => field(name));
    act(() => void fireEvent.click(field(name)));
    const list = await settle(() => screen.getByRole('listbox', { name }));
    act(() => void fireEvent.click(within(list).getByRole('option', { name: branch })));
  }
};
/** Chooses the table's row and waits for «In branches» to be asked. */
const inBranches = async (backend: FakeGraphBackend, table: HTMLElement, row: number) => {
  const asked = backend.of('git.graph.containing').length;
  fireEvent.click(await arrived(table, row));
  await settle(() => expect(backend.of('git.graph.containing')).toHaveLength(asked + 1));
};

describe('the snapshot without a filter, opened once and shared', () => {
  it('filter_alone_one_open: a filter change opens the filtered snapshot and nothing else', async () => {
    const { backend } = setUp();
    await arrived(await grid(), 0);
    expect(opens(backend)).toHaveLength(1);
    await filterBy(backend, 'c0');
    await idle(50);
    expect(opens(backend)).toEqual([
      { project: PROJECT.id, order: 'date' },
      { project: PROJECT.id, order: 'date', text: 'c0' },
    ]);
    // The comparison is offered all the same; nothing is opened for it until it is shown.
    expect(compareButton()).not.toBeNull();
  });

  it('filter_with_details_one_open: c37 shown with «In branches» said, then a filter — 1 open, the line not asked again', async () => {
    const { backend } = setUp();
    const table = await grid();
    await inBranches(backend, table, 5);
    await settle(() => expect(branchesLine()?.dataset.logBranches).toBe('some'));
    const said = branchesLine()!.textContent;
    await filterBy(backend, 'c0');
    await idle(50);
    expect(opens(backend)).toHaveLength(2);
    expect(backend.of('git.graph.containing')).toHaveLength(1);
    // The one find: c37 looked for in the filtered snapshot by the filter itself (not there).
    expect(backend.of('git.graph.find').map(c => c.params.snapshot)).toEqual(['g_0000000002']);
    expect(branchesLine()!.textContent).toBe(said);
  });

  it('filter_within_the_pause: c37 chosen, a filter before the pause ends — asked on the table it was chosen in, 1 open', async () => {
    const { backend } = setUp();
    const table = await grid();
    fireEvent.click(await arrived(table, 5));
    await filterBy(backend, 'c0');
    expect(backend.of('git.graph.containing')).toEqual([]);
    await settle(() => expect(backend.of('git.graph.containing')).toHaveLength(1));
    expect(backend.of('git.graph.containing')[0]!.params).toEqual({
      project: PROJECT.id,
      snapshot: 'g_0000000001',
      row: 5,
    });
    await idle(50);
    expect(opens(backend)).toHaveLength(2);
    expect(backend.of('git.graph.find').map(c => c.params.snapshot)).toEqual(['g_0000000002']);
  });

  it('in_branches_then_compare: «In branches», then the comparison on the same filtered table — 1 open more in all', async () => {
    const { backend } = setUp();
    await arrived(await grid(), 0);
    const table = await filterBy(backend, 'c0');
    await idle(50);
    expect(opens(backend)).toHaveLength(2);
    await inBranches(backend, table, 3);
    expect(opens(backend)).toHaveLength(3);
    expect(opens(backend)[2]).toEqual({ project: PROJECT.id, order: 'date' });
    const plain = 'g_0000000003';
    expect(snapshotsOf(backend, 'git.graph.containing')).toEqual([plain]);
    await comparing('a', 'b');
    await settle(() => expect(backend.of('git.graph.compare')).toHaveLength(1));
    expect(snapshotsOf(backend, 'git.graph.compare')).toEqual([plain]);
    await idle(50);
    expect(opens(backend)).toHaveLength(3);
  });

  it('compare_then_in_branches: the comparison, then «In branches» on the same filtered table — 1 open more in all', async () => {
    const { backend } = setUp();
    await arrived(await grid(), 0);
    const table = await filterBy(backend, 'c0');
    await idle(50);
    expect(opens(backend)).toHaveLength(2);
    await comparing('a', 'b');
    await settle(() => expect(backend.of('git.graph.compare')).toHaveLength(1));
    expect(opens(backend)).toHaveLength(3);
    expect(opens(backend)[2]).toEqual({ project: PROJECT.id, order: 'date' });
    const plain = 'g_0000000003';
    expect(snapshotsOf(backend, 'git.graph.compare')).toEqual([plain]);
    await inBranches(backend, table, 3);
    expect(snapshotsOf(backend, 'git.graph.containing')).toEqual([plain]);
    // c06: row 3 of the filtered table, found in the plain snapshot at 36.
    expect(backend.of('git.graph.containing')[0]!.params.row).toBe(36);
    await idle(50);
    expect(opens(backend)).toHaveLength(3);
  });

  it('a new snapshot of the filtered table (the other order), the comparison shown — opened once again, compared on it', async () => {
    const { backend } = setUp();
    await arrived(await grid(), 0);
    await filterBy(backend, 'c0');
    await comparing('a', 'b');
    await settle(() => expect(backend.of('git.graph.compare')).toHaveLength(1));
    expect(opens(backend)).toHaveLength(3);
    act(() => void fireEvent.click(screen.getByRole('radio', { name: TEXT.log.orderGrouped })));
    await settle(() => expect(backend.of('git.graph.compare')).toHaveLength(2));
    await idle(50);
    expect(opens(backend).slice(3)).toEqual([
      { project: PROJECT.id, order: 'grouped', text: 'c0' },
      { project: PROJECT.id, order: 'grouped' },
    ]);
    expect(snapshotsOf(backend, 'git.graph.compare')).toEqual(['g_0000000003', 'g_0000000005']);
  });
});

describe('a project that is a folder inside its repository', () => {
  it('subfolder_no_filter: the table filtered with no filter set — 0 opens more, no line, no comparison', async () => {
    const { backend, control } = setUp();
    control.subfolder = true;
    const table = await grid();
    fireEvent.click(await arrived(table, 3));
    await settle(() => expect(document.querySelector('[data-commit]')).not.toBeNull());
    await idle(50);
    expect(branchesLine()).toBeNull();
    expect(compareButton()).toBeNull();
    const row = await arrived(table, 3);
    act(() => void fireEvent.contextMenu(row));
    const menu = await settle(() => screen.getByRole('menu'));
    expect(menu.querySelectorAll('[data-item^="compare-branch:"]')).toHaveLength(0);
    expect(opens(backend)).toHaveLength(1);
    expect(backend.of('git.graph.containing')).toEqual([]);
  });

  it('subfolder_with_filter: offered, opened once when shown, then nothing — the button gone, not opened again', async () => {
    const { backend, control } = setUp();
    control.subfolder = true;
    await arrived(await grid(), 0);
    const table = await filterBy(backend, 'c0');
    await idle(50);
    expect(opens(backend)).toHaveLength(2);
    act(() => void fireEvent.click(compareButton()!));
    // The answer without a filter is filtered too: the right side as with nothing chosen, the button gone.
    await settle(() => expect(compareButton()).toBeNull());
    expect(opens(backend)).toHaveLength(3);
    expect(screen.queryByRole('combobox', { name: TEXT.log.compareBranch })).toBeNull();
    expect(document.querySelector('.kit-projects-log-detail')!.textContent).toContain(TEXT.log.pick);
    // «In branches» knows it already; another filter does not ask again.
    fireEvent.click(await arrived(table, 3));
    await settle(() => expect(document.querySelector('[data-commit]')).not.toBeNull());
    await idle(50);
    expect(branchesLine()).toBeNull();
    await filterBy(backend, 'c1');
    await idle(50);
    expect(compareButton()).toBeNull();
    expect(opens(backend)).toHaveLength(4);
    expect(backend.of('git.graph.compare')).toEqual([]);
    expect(backend.of('git.graph.containing')).toEqual([]);
  });
});
