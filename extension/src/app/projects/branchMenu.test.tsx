/**
 * The branches menu on the page (D73), on the demo backend: the popup from the branch's name in the project's bar — the
 * groups, the branch the person came from chosen, the marks, the search —, the keys, a branch's actions beside it, a
 * switch to a remote's branch, changes on disk in the way asked about (D78: Smart, Force, Don't Checkout), a new branch with its name checked, a delete asked first
 * and restored, «Compare with Current» in the Git log, Fetch, a read-only project and a companion without the methods.
 */
import { DemoNotice } from './DemoNotice';
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { ProjectsPage } from '../sections/ProjectsPage';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { CompanionError } from '@src/projects/types';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Route } from '../route';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { DemoBackend } from '@src/projects/demo/backend';
import type { Method } from '@src/projects/types';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const LEDGER = 'p_demo0ledgr';
const WORKER = 'p_demo0settl';
const GARDEN = 'p_demo0garden';
const NOTES = 'p_demo0notes';
const T = TEXT.branches;

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

let backend: DemoBackend;
const behaviors = (): ProjectsBehaviors => ({
  backend: Object.assign(() => backend, { id: 'demo' }),
  notice: DemoNotice,
  autosaveDelayMs: 20,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(memoryScratches()),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
});
const show = (route: Route) => render(<ProjectsPage route={route} behaviors={behaviors()} />);

const trigger = () => settle(() => document.querySelector<HTMLElement>('[data-branch-menu]') ?? fail('no trigger'));
const fail = (why: string): never => {
  throw new Error(why);
};
const popup = () => settle(() => document.querySelector<HTMLElement>('[data-branch-popup]') ?? fail('no popup'));
const search = () => screen.getByRole('combobox', { name: T.search });
/** Opens the menu and waits for its branches. */
const openMenu = async (): Promise<HTMLElement> => {
  fireEvent.click(await trigger());
  const menu = await popup();
  await settle(() => menu.querySelector('[role="listbox"]') ?? fail('no branches yet'));
  return menu;
};
const groupOf = (menu: HTMLElement, group: string): string[] =>
  [...menu.querySelectorAll<HTMLElement>(`[data-group="${group}"] [data-branch]`)].map(r => r.dataset.branch!);
const activeRow = (): HTMLElement | null => {
  const id = search().getAttribute('aria-activedescendant');
  return id ? document.getElementById(id) : null;
};
const row = (menu: HTMLElement, name: string, group = '') =>
  menu.querySelector<HTMLElement>(`${group ? `[data-group="${group}"] ` : ''}[data-branch="${name}"]`) ??
  fail(`no row ${name}`);
const actions = () => settle(() => screen.getByRole('menu'));
const items = (menu: HTMLElement): string[] =>
  [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].map(i => i.dataset.item!);
/** Opens a branch's actions with a click and chooses one. */
const act_ = async (menu: HTMLElement, name: string, item: string, group = ''): Promise<void> => {
  fireEvent.click(row(menu, name, group));
  const opened = await actions();
  fireEvent.click(opened.querySelector<HTMLElement>(`[data-item="${item}"]`) ?? fail(`no item ${item}`));
  await settle(() => expect(screen.queryByRole('menu')).toBeNull());
  await idle(1);
};
const note = (kind: string) =>
  settle(() => document.querySelector<HTMLElement>(`[data-said="${kind}"]`) ?? fail(`no note ${kind}`));

beforeEach(() => {
  backend = demoBackend({ wait: () => Promise.resolve() });
  window.location.hash = '#/projects';
});
afterEach(() => cleanup());

describe('the branches popup', () => {
  it('opens from the branch’s name: Recent, Local, Remote; the branch the person came from chosen; marks and counts', async () => {
    show({ section: 'projects', project: LEDGER });
    expect((await trigger()).textContent).toContain('main');
    const menu = await openMenu();
    expect(document.activeElement).toBe(search());
    expect(groupOf(menu, 'recent')).toEqual(['main', 'feature/invoices']);
    // A branch of Recent is not repeated under Local; favourites follow the current branch.
    expect(groupOf(menu, 'local')).toEqual(['release/1.0']);
    expect(groupOf(menu, 'remote')).toEqual(['origin/main', 'origin/feature/csv-export', 'origin/release/1.0']);
    expect(activeRow()?.dataset.branch).toBe('feature/invoices');
    const main = row(menu, 'main');
    expect(main.querySelector('[data-mark="current"]')).not.toBeNull();
    expect(main.querySelector('[data-ahead]')?.textContent).toBe('2');
    expect(main.querySelector('[data-tracks]')?.textContent).toBe('origin/main');
    expect(row(menu, 'origin/main').querySelector('[data-mark="favourite"]')).not.toBeNull();
    expect(menu.querySelector('[data-action="new-branch"]')?.textContent).toBe(T.newBranch);
    expect(menu.querySelector('[data-branches-fetch]')).not.toBeNull();
  });

  it('the search narrows the branches and the actions; nothing found is said', async () => {
    show({ section: 'projects', project: LEDGER });
    const menu = await openMenu();
    fireEvent.change(search(), { target: { value: 'CSV' } });
    expect([...menu.querySelectorAll<HTMLElement>('[data-branch]')].map(r => r.dataset.branch)).toEqual([
      'origin/feature/csv-export',
    ]);
    expect(menu.querySelector('[data-action]')).toBeNull();
    expect(activeRow()?.dataset.branch).toBe('origin/feature/csv-export');
    fireEvent.change(search(), { target: { value: 'new' } });
    expect(activeRow()?.dataset.action).toBe('new-branch');
    fireEvent.change(search(), { target: { value: 'zzz' } });
    expect(within(menu).getByText(T.noMatch('zzz'))).toBeTruthy();
  });

  it('keys: ↑ ↓ move, Enter or → open a branch’s actions beside it, ← back to the search, Escape closes', async () => {
    show({ section: 'projects', project: LEDGER });
    await openMenu();
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(activeRow()?.dataset.branch).toBe('release/1.0');
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    expect(activeRow()?.dataset.branch).toBe('main');
    fireEvent.keyDown(search(), { key: 'Enter' });
    let opened = await actions();
    // The current branch: a new branch from it, and its rename.
    expect(items(opened)).toEqual(['new-from', 'rename']);
    await settle(() => expect(document.activeElement?.getAttribute('data-item')).toBe('new-from'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    await settle(() => expect(document.activeElement).toBe(search()));
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'ArrowRight' });
    opened = await actions();
    expect(items(opened)).toEqual(['checkout', 'new-from', 'compare', 'rename', 'delete', 'merge', 'rebase']);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(document.querySelector('[data-branch-popup]')).not.toBeNull();
    fireEvent.keyDown(search(), { key: 'Escape' });
    await settle(() => expect(document.querySelector('[data-branch-popup]')).toBeNull());
    await settle(() => expect(document.activeElement).toBe(document.querySelector('[data-branch-menu]')));
  });

  it('a remote’s branch: its actions; checked out as a local branch that tracks it, said under the bar', async () => {
    show({ section: 'projects', project: LEDGER });
    const menu = await openMenu();
    fireEvent.click(row(menu, 'origin/feature/csv-export'));
    expect(items(await actions())).toEqual(['checkout', 'new-from', 'compare', 'merge', 'rebase', 'delete-remote']);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    await act_(menu, 'origin/feature/csv-export', 'checkout');
    const said = await note('branch-checked-out');
    expect(said.textContent).toContain(T.checkedOutNew('feature/csv-export', 'origin/feature/csv-export'));
    expect(said.textContent).toContain(T.filesChanged(1));
    await settle(() =>
      expect(document.querySelector('[data-branch-menu]')?.textContent).toContain('feature/csv-export'),
    );
  });

  it('changes on disk in the way (D78): the question with the files; Don’t Checkout leaves everything as it was', async () => {
    const asked: unknown[] = [];
    const call = backend.call.bind(backend);
    backend.call = ((method: Method, params: never, options?: never) => {
      if (method === 'git.checkout') asked.push(params);
      return call(method, params, options);
    }) as typeof backend.call;
    show({ section: 'projects', project: LEDGER });
    const menu = await openMenu();
    await act_(menu, 'feature/invoices', 'checkout', 'recent');
    const dialog = await settle(
      () => document.querySelector<HTMLElement>('[data-checkout-overwrite]') ?? fail('no question'),
    );
    expect([...dialog.querySelectorAll('[data-overwrite-files] li')].map(li => li.textContent)).toEqual([
      'src/currency.ts',
      'src/routes/invoices.ts',
      'src/server.ts',
    ]);
    expect(dialog.querySelector('[data-force-warning]')?.textContent).toBe(
      'Your changes to 3 files will be discarded; they stay in Local History.',
    );
    for (const name of [T.smartRun, T.forceRun, T.dontRun])
      expect(within(dialog).getByRole('button', { name })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: T.dontRun }));
    await settle(() => expect(document.querySelector('[data-checkout-overwrite]')).toBeNull());
    await idle(2);
    expect(asked).toHaveLength(1);
    expect(document.querySelector('[data-said^="branch-"]')).toBeNull();
    expect(document.querySelector('[data-branch-menu]')?.textContent).toContain('main');
  });

  it('Force Checkout: switched over the changes, said with where they are kept; the copies one group of the history', async () => {
    show({ section: 'projects', project: LEDGER });
    const menu = await openMenu();
    await act_(menu, 'feature/invoices', 'checkout', 'recent');
    const dialog = await settle(
      () => document.querySelector<HTMLElement>('[data-checkout-overwrite]') ?? fail('no question'),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: T.forceRun }));
    const said = await note('branch-checked-out');
    expect(said.textContent).toContain('Checked out feature/invoices.');
    expect(said.textContent).toContain('Your changes to 3 files were discarded; they’re in Local History.');
    await settle(() => expect(document.querySelector('[data-branch-menu]')?.textContent).toContain('feature/invoices'));
    // The copies are one group of the project's history (D77): one entry of its feed, with the number of files.
    fireEvent.click(await settle(() => screen.getByRole('button', { name: /^History/, pressed: false })));
    const history = await settle(() => screen.getByRole('region', { name: 'History' }));
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    const group = await settle(
      () =>
        history.querySelector<HTMLElement>('[data-group="Before switching main → feature/invoices"]') ??
        fail('no group'),
    );
    expect(history.querySelectorAll('[data-group^="Before switching"]')).toHaveLength(1);
    expect(group.hasAttribute('data-fold')).toBe(true);
    expect(group.textContent).toContain('3 files');
    expect(history.textContent).not.toContain('Before checkout');
  });

  it('Smart Checkout with conflicts: the files and the command for afterwards; a companion before the modes says so', async () => {
    show({ section: 'projects', project: LEDGER });
    let menu = await openMenu();
    await act_(menu, 'feature/invoices', 'checkout', 'recent');
    let dialog = await settle(
      () => document.querySelector<HTMLElement>('[data-checkout-overwrite]') ?? fail('no question'),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: T.smartRun }));
    const said = await note('branch-smart-conflicts');
    expect(said.textContent).toContain('Your changes to src/currency.ts, src/server.ts came back with conflicts.');
    expect(said.querySelector('[data-command]')?.textContent).toBe('cd ~/work/ledger-api && git status');
    cleanup();

    // A companion before the modes refuses the parameter: its first refusal is said, with why there is no choice.
    backend = demoBackend({ wait: () => Promise.resolve() });
    const call = backend.call.bind(backend);
    backend.call = ((method: Method, params: Record<string, unknown>, options?: never) =>
      method === 'git.checkout' && params.mode
        ? Promise.reject(new CompanionError('invalid-params', 'unknown parameter mode', { field: 'mode' }))
        : call(method, params as never, options)) as typeof backend.call;
    show({ section: 'projects', project: LEDGER });
    menu = await openMenu();
    await act_(menu, 'feature/invoices', 'checkout', 'recent');
    dialog = await settle(
      () => document.querySelector<HTMLElement>('[data-checkout-overwrite]') ?? fail('no question'),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: T.smartRun }));
    const refused = await note('branch-refused');
    expect(refused.textContent).toContain(T.modesNotOffered);
    expect(refused.textContent).toContain('src/currency.ts');
    expect(refused.querySelector('[data-command]')?.textContent).toBe(
      'cd ~/work/ledger-api && git switch feature/invoices',
    );
  });

  it('merge and a remote’s delete say the command for a terminal', async () => {
    show({ section: 'projects', project: LEDGER });
    let menu = await openMenu();
    await act_(menu, 'release/1.0', 'merge');
    expect((await note('branch-merge')).querySelector('[data-command]')?.textContent).toBe(
      'cd ~/work/ledger-api && git merge release/1.0',
    );
    menu = await openMenu();
    await act_(menu, 'origin/feature/csv-export', 'delete-remote');
    expect((await note('branch-deleteRemote')).querySelector('[data-command]')?.textContent).toBe(
      'cd ~/work/ledger-api && git push origin --delete feature/csv-export',
    );
  });
});

describe('a new branch, a delete, a comparison', () => {
  it('New Branch…: the name checked as it is typed, a space made _, checked out by default', async () => {
    show({ section: 'projects', project: GARDEN });
    const menu = await openMenu();
    fireEvent.click(menu.querySelector<HTMLElement>('[data-action="new-branch"]')!);
    const dialog = await settle(() => screen.getByRole('dialog', { name: T.newTitle }));
    const field = within(dialog).getByLabelText(T.name);
    const create = within(dialog).getByRole('button', { name: T.create });
    expect(create).toHaveProperty('disabled', true);
    fireEvent.change(field, { target: { value: 'main' } });
    expect(dialog.querySelector('[data-name-problem]')?.textContent).toBe(T.nameProblem('exists', 'main'));
    fireEvent.change(field, { target: { value: 'grow.lock' } });
    expect(dialog.querySelector('[data-name-problem="lock"]')).not.toBeNull();
    fireEvent.change(field, { target: { value: 'new seeds' } });
    expect((field as HTMLInputElement).value).toBe('new_seeds');
    expect(within(dialog).getByRole('checkbox', { name: T.checkoutBranch }).getAttribute('data-state')).toBe('checked');
    fireEvent.click(create);
    expect((await note('branch-created')).textContent).toBe(T.createdFrom('new_seeds'));
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    await settle(() => expect(document.querySelector('[data-branch-menu]')?.textContent).toContain('new_seeds'));
  });

  it('a branch with commits of its own: asked first, deleted, «Restore» makes it again', async () => {
    show({ section: 'projects', project: WORKER });
    let menu = await openMenu();
    await act_(menu, 'docs/runbook', 'delete');
    const asked = await settle(() => screen.getByRole('dialog', { name: T.deleteTitle('docs/runbook') }));
    expect(asked.textContent).toContain(T.deleteBody('docs/runbook', 1, 'main'));
    fireEvent.click(within(asked).getByRole('button', { name: T.deleteRun }));
    const said = await note('branch-deleted');
    expect(said.textContent).toContain(T.deletedUnmerged('docs/runbook', 1, 'main'));
    menu = await openMenu();
    expect(menu.querySelector('[data-branch="docs/runbook"]')).toBeNull();
    fireEvent.keyDown(search(), { key: 'Escape' });
    fireEvent.click(within(await note('branch-deleted')).getByRole('button', { name: T.restore }));
    expect((await note('branch-restored')).textContent).toBe(T.restored('docs/runbook'));
    menu = await openMenu();
    await settle(() => expect(menu.querySelector('[data-branch="docs/runbook"]')).not.toBeNull());
  });

  it('«Compare with Current» shows the two branches in the Git log: what only each has, the commit they share', async () => {
    show({ section: 'projects', project: LEDGER });
    const menu = await openMenu();
    await act_(menu, 'feature/invoices', 'compare', 'recent');
    const compared = await settle(
      () =>
        document.querySelector<HTMLElement>('.kit-projects-log-compare[data-branches="feature/invoices..main"]') ??
        fail('no comparison yet'),
    );
    await settle(() =>
      expect([...compared.querySelectorAll('[data-compare-count]')].map(c => c.textContent)).toEqual([
        TEXT.log.compareCount(1),
        TEXT.log.compareCount(2),
      ]),
    );
  });

  it('«Compare with Current» without the graph: the files between the two branches’ commits', async () => {
    backend = demoBackend({ wait: () => Promise.resolve(), without: ['git.graph.compare'] });
    show({ section: 'projects', project: LEDGER });
    const menu = await openMenu();
    await act_(menu, 'feature/invoices', 'compare', 'recent');
    const compared = await settle(
      () => document.querySelector<HTMLElement>('[data-compare]') ?? fail('no comparison yet'),
    );
    await settle(() => expect(compared.textContent).toContain(TEXT.log.changesBranches('feature/invoices', 'main')));
    await settle(() => expect(compared.textContent).toContain('src/routes/invoices.ts'));
  });

  it('Fetch in the popup: what came, said there', async () => {
    show({ section: 'projects', project: WORKER });
    const menu = await openMenu();
    fireEvent.click(menu.querySelector<HTMLElement>('[data-branches-fetch]')!);
    const said = await settle(
      () => menu.querySelector<HTMLElement>('[data-said="branches-fetch"]') ?? fail('nothing fetched yet'),
    );
    expect(said.textContent).toBe(T.fetched('origin', 1));
    await settle(() => expect(row(menu, 'main').querySelector('[data-behind]')?.textContent).toBe('3'));
  });
});

describe('where branches cannot be changed', () => {
  it('a read-only project: the branches listed, only the comparison offered, no New Branch, no Fetch', async () => {
    show({ section: 'projects', project: NOTES });
    const menu = await openMenu();
    expect(menu.querySelector('[data-action]')).toBeNull();
    expect(menu.querySelector('[data-branches-fetch]')).toBeNull();
    fireEvent.click(row(menu, 'origin/main'));
    expect(items(await actions())).toEqual(['compare']);
  });

  it('a companion without the methods: the writes inactive, with why', async () => {
    const without: Method[] = ['git.checkout', 'git.createBranch', 'git.renameBranch', 'git.deleteBranch'];
    backend = demoBackend({ wait: () => Promise.resolve(), without });
    show({ section: 'projects', project: LEDGER });
    const menu = await openMenu();
    expect(menu.querySelector('[data-action="new-branch"]')?.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(row(menu, 'release/1.0'));
    const opened = await actions();
    const checkout = opened.querySelector<HTMLElement>('[data-item="checkout"]')!;
    expect(checkout.hasAttribute('data-disabled')).toBe(true);
    expect(checkout.title).toBe(T.notOffered);
    expect(opened.querySelector<HTMLElement>('[data-item="compare"]')!.hasAttribute('data-disabled')).toBe(false);
  });
});
