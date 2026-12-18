/**
 * All of a project's folders in one tree (project-folders-tree, view (B)): the roots and their laziness, the current
 * folder (the open file's) and the address, the quick switch to and from one folder at a time kept for the project,
 * Find in files across the folders, Commit by repository, the terminal's folder — over the demo's folders played as a
 * connected companion (./fakePartsPage.tsx), every call noted with the folder it names.
 */
import { DOCS, LEDGER, SETTL, TIDES, entityOf, notYet, partsPage } from './fakePartsPage';
import { memoryFolderViewSettings } from '@src/projects/folderViewSetting';
import { memoryProjectSettings } from '@src/projects/projectSettings/store';
import { projectRevealHash } from '@src/shared/projectReveal';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const MONO = entityOf(DOCS, 'Mono', [LEDGER, SETTL, TIDES]);

const root = (folder: string): HTMLElement =>
  document.querySelector<HTMLElement>(`[data-root="${folder}"]`) ?? notYet();
const rootButton = (folder: string): HTMLElement =>
  document.querySelector<HTMLElement>(`[data-root-button="${folder}"]`) ?? notYet();
const treePage = (options: Partial<Parameters<typeof partsPage>[0]> = {}) => {
  const folderViews = memoryFolderViewSettings();
  return partsPage({ hash: `#/projects/${DOCS}~${LEDGER}`, entities: [MONO], folderViews, ...options }).then(page => ({
    ...page,
    folderViews: (options.folderViews as typeof folderViews | undefined) ?? folderViews,
  }));
};

// project-folders-tree §12.1, 2
it('a project with one folder shows no root and no switch, in either view', async () => {
  for (const section of ['tree', 'one'] as const) {
    await partsPage({
      hash: `#/projects/${LEDGER}`,
      entities: [entityOf(LEDGER, 'ledger-api', [LEDGER])],
      folderViews: memoryFolderViewSettings({ section }),
    });
    await settle(() => document.querySelector('[role="tree"] [data-path]') ?? notYet());
    expect(document.querySelector('[data-root]')).toBeNull();
    expect(document.querySelector('[data-folder-view-switch]')).toBeNull();
    expect(document.querySelector('[data-project-folder-button]')).toBeNull();
    cleanup();
  }
});

// project-folders-tree §12.1, 4, 5, 6
describe('the roots', () => {
  it('a new project in the tree view opens with the current folder’s root expanded and the others collapsed; the switch says the tree', async () => {
    await treePage();
    await settle(() => expect(root(LEDGER).getAttribute('aria-expanded')).toBe('true'));
    expect([...document.querySelectorAll('[data-root]')].map(r => r.getAttribute('data-root'))).toEqual([
      LEDGER,
      SETTL,
      TIDES,
    ]);
    expect(root(SETTL).getAttribute('aria-expanded')).toBe('false');
    expect(root(TIDES).getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelectorAll('[role="tree"]')).toHaveLength(1);
    expect(document.querySelector('[data-folder-view="tree"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-project-folder-button]')).toBeNull();
    // The expanded root says its branch and its changes; a collapsed one its name only.
    await settle(() => expect(root(LEDGER).querySelector('[data-root-branch]')?.textContent).toBe('main'));
    expect(root(SETTL).querySelector('[data-root-branch]')).toBeNull();
  });

  it('a collapsed root holds no subscription, no listing and no git status; expanding subscribes; collapsing unsubscribes', async () => {
    const { named } = await treePage();
    await settle(() => expect(named).toContain(`events.subscribe:${LEDGER}`));
    await settle(() => expect(named).toContain(`tree.list:${LEDGER}`));
    for (const folder of [SETTL, TIDES])
      expect(named.filter(n => n.endsWith(`:${folder}`) && n !== `subscribe:${folder}`)).toEqual([]);
    fireEvent.click(rootButton(SETTL));
    await settle(() => expect(named).toContain(`events.subscribe:${SETTL}`));
    await settle(() => expect(named).toContain(`tree.list:${SETTL}`));
    expect(named).toContain(`git.status:${SETTL}`);
    fireEvent.click(rootButton(SETTL));
    await settle(() => expect(named).toContain(`events.unsubscribe:${SETTL}`));
    expect(named.filter(n => n.endsWith(`:${TIDES}`))).toEqual([]);
    // The current folder's root collapsed: it holds the open file's folder, so its subscription stays.
    fireEvent.click(rootButton(LEDGER));
    await settle(() => expect(root(LEDGER).getAttribute('aria-expanded')).toBe('false'));
    expect(named).not.toContain(`events.unsubscribe:${LEDGER}`);
  });

  it('roots collapse and expand with a click, Enter and the arrows; collapsed roots are kept per project', async () => {
    const { storage } = await treePage();
    await settle(() => expect(root(LEDGER).getAttribute('aria-expanded')).toBe('true'));
    fireEvent.keyDown(rootButton(TIDES), { key: 'ArrowRight' });
    await settle(() => expect(root(TIDES).getAttribute('aria-expanded')).toBe('true'));
    fireEvent.keyDown(rootButton(LEDGER), { key: 'ArrowLeft' });
    await settle(() => expect(root(LEDGER).getAttribute('aria-expanded')).toBe('false'));
    await settle(() =>
      expect(storage.rows.get(`projects.treeRoots.${DOCS}`)).toEqual({ version: 1, collapsed: [SETTL, LEDGER] }),
    );
    // Opened again: as it was left.
    cleanup();
    await partsPage({
      hash: `#/projects/${DOCS}~${LEDGER}`,
      entities: [MONO],
      folderViews: memoryFolderViewSettings(),
      rows: { [`projects.treeRoots.${DOCS}`]: { version: 1, collapsed: [SETTL, LEDGER] } },
    });
    await settle(() => expect(root(TIDES).getAttribute('aria-expanded')).toBe('true'));
    expect(root(LEDGER).getAttribute('aria-expanded')).toBe('false');
    expect(root(SETTL).getAttribute('aria-expanded')).toBe('false');
  });
});

// project-folders-tree §12.1, 7
it('the open file’s folder is the current folder: the bar’s branch and Commit’s open group follow it; the address is project~folder/path', async () => {
  await treePage();
  fireEvent.click(await settle(() => rootButton(SETTL)));
  const readme = await settle(() => root(SETTL).querySelector<HTMLElement>('[data-path="README.md"]') ?? notYet());
  fireEvent.click(readme);
  await settle(() => expect(decodeURIComponent(window.location.hash)).toBe(`#/projects/${DOCS}~${SETTL}/README.md`));
  await settle(() => expect(root(SETTL).hasAttribute('data-current')).toBe(true));
  await settle(() =>
    expect(document.querySelector('[data-branch-menu]')?.textContent).toContain('settlement-worker · main'),
  );
  // The roots stayed: the page did not open again.
  expect(root(LEDGER).getAttribute('aria-expanded')).toBe('true');
  // Commit: a group per repository, the current folder's open; another group's header opens it.
  fireEvent.click(document.getElementById('projects-switch-commit')!);
  await settle(() => expect(document.querySelectorAll('[data-commit-group]')).toHaveLength(3));
  expect(document.querySelector(`[data-commit-group="${SETTL}"]`)?.hasAttribute('data-open')).toBe(true);
  fireEvent.click(document.querySelector<HTMLElement>(`[data-commit-group="${TIDES}"] button`)!);
  await settle(() =>
    expect(document.querySelector(`[data-commit-group="${TIDES}"]`)?.hasAttribute('data-open')).toBe(true),
  );
  expect(document.querySelector(`[data-commit-group="${SETTL}"]`)?.hasAttribute('data-open')).toBe(false);
});

// project-folders-tree §12.1, 10
it('Commit reads a collapsed root’s number once, as it opens, and again on Refresh', async () => {
  const { named } = await treePage();
  await settle(() => expect(named).toContain(`git.status:${LEDGER}`));
  expect(named).not.toContain(`git.status:${TIDES}`);
  fireEvent.click(document.getElementById('projects-switch-commit')!);
  await settle(() => expect(named.filter(n => n === `git.status:${TIDES}`)).toHaveLength(1));
  // Its number, read once: a conflicted file in the demo's tide-tracker.
  await settle(() =>
    expect(document.querySelector(`[data-commit-group="${TIDES}"] [data-group-changes]`)).not.toBeNull(),
  );
  fireEvent.click(document.querySelector<HTMLElement>('[data-commit-groups-refresh]')!);
  await settle(() => expect(named.filter(n => n === `git.status:${TIDES}`)).toHaveLength(2));
});

// project-folders-tree §12.1, 3, 13
describe('the switch', () => {
  it('writes the project’s own folder view, changes the page at once, and keeps the current folder and its file', async () => {
    const { folderViews } = await treePage({ hash: `#/projects/${DOCS}~${SETTL}/README.md` });
    await settle(() => expect(root(SETTL).hasAttribute('data-current')).toBe(true));
    fireEvent.click(document.querySelector<HTMLElement>('[data-folder-view="one"]')!);
    const button = await settle(() => document.querySelector<HTMLElement>('[data-project-folder-button]') ?? notYet());
    expect(button.getAttribute('data-folder')).toBe(SETTL);
    expect(folderViews.own.get(DOCS)).toBe('one');
    expect(decodeURIComponent(window.location.hash)).toBe(`#/projects/${DOCS}~${SETTL}/README.md`);
    expect(document.querySelector('[data-root]')).toBeNull();
    expect(document.querySelector('[data-folder-view="one"]')?.getAttribute('aria-pressed')).toBe('true');
    // Back with the folder button's row: the tree again.
    fireEvent.click(button);
    const row = await settle(() => document.querySelector<HTMLElement>('[data-item="show-tree"]') ?? notYet());
    fireEvent.click(row);
    await settle(() => expect(root(SETTL).hasAttribute('data-current')).toBe(true));
    expect(folderViews.own.get(DOCS)).toBe('tree');
  });

  it('the section’s default decides for a project with no value of its own; the project’s own wins', async () => {
    await partsPage({
      hash: `#/projects/${DOCS}~${LEDGER}`,
      entities: [MONO],
      folderViews: memoryFolderViewSettings({ section: 'one' }),
    });
    await settle(() => document.querySelector('[data-project-folder-button]') ?? notYet());
    cleanup();
    await partsPage({
      hash: `#/projects/${DOCS}~${LEDGER}`,
      entities: [MONO],
      folderViews: memoryFolderViewSettings({ section: 'one', own: { [DOCS]: 'tree' } }),
    });
    await settle(() => root(LEDGER));
  });

  // project-folders-tree §12.1, 17
  it('a failed write of the view keeps the view this time and says so', async () => {
    const folderViews = memoryFolderViewSettings();
    folderViews.refuse = true;
    await partsPage({ hash: `#/projects/${DOCS}~${LEDGER}`, entities: [MONO], folderViews });
    await settle(() => root(LEDGER));
    fireEvent.click(document.querySelector<HTMLElement>('[data-folder-view="one"]')!);
    await settle(() => document.querySelector('[data-project-folder-button]') ?? notYet());
    await settle(() => document.querySelector('[data-folder-view-not-saved]') ?? notYet());
    expect(folderViews.own.has(DOCS)).toBe(false);
  });

  // project-folders-tree §12.1, 16
  it('with projectFolderTree off the tree view is not offered and a project set to tree shows one folder at a time', async () => {
    await partsPage({
      hash: `#/projects/${DOCS}~${LEDGER}`,
      entities: [MONO],
      folderViews: memoryFolderViewSettings({ own: { [DOCS]: 'tree' } }),
      projectFolderTree: false,
    });
    await settle(() => document.querySelector('[data-project-folder-button]') ?? notYet());
    expect(document.querySelector('[data-root]')).toBeNull();
    expect(document.querySelector('[data-folder-view-switch]')).toBeNull();
  });
});

// project-folders-tree §12.1, 8
it('Find in files searches every folder one after another, the current one first, under folder headings; Only {folder} searches one', async () => {
  const { named } = await treePage({ hash: `#/projects/${DOCS}~${SETTL}` });
  await settle(() => root(SETTL));
  fireEvent.click(document.getElementById('projects-switch-find')!);
  const field = await settle(
    () =>
      document.querySelector<HTMLInputElement>('[data-search-across] input[aria-label="Find in files"]') ?? notYet(),
  );
  fireEvent.change(field, { target: { value: 'README' } });
  fireEvent.submit(field.closest('form')!);
  await settle(() => expect(document.querySelector('[data-search-run]')?.getAttribute('data-search-run')).toBe('done'));
  expect(named.filter(n => n.startsWith('search.start:'))).toEqual([
    `search.start:${SETTL}`,
    `search.start:${LEDGER}`,
    `search.start:${TIDES}`,
  ]);
  // «Search only this folder» of a root's menu: one folder.
  const before = named.length;
  await act(async () => {
    fireEvent.click(document.querySelector<HTMLElement>(`[data-root-menu="${TIDES}"]`)!);
  });
  fireEvent.click(await settle(() => document.querySelector<HTMLElement>('[data-item="search-only"]') ?? notYet()));
  await settle(() =>
    expect(document.querySelector('[data-folder-pick="search"]')?.getAttribute('data-folder')).toBe(TIDES),
  );
  fireEvent.submit(field.closest('form')!);
  await settle(() => expect(document.querySelector('[data-search-run]')?.getAttribute('data-search-run')).toBe('done'));
  expect(named.slice(before).filter(n => n.startsWith('search.start:'))).toEqual([`search.start:${TIDES}`]);
});

// project-folders-tree §12.1, 12
it('the terminal panel shows one folder; + opens in the open file’s folder, switching first; the panel never follows file clicks by itself', async () => {
  const { terminal } = await treePage({ terminal: true });
  await settle(() => expect(terminal.mounted).toEqual([`${LEDGER}@${DOCS}`]));
  fireEvent.click(await settle(() => rootButton(SETTL)));
  fireEvent.click(await settle(() => root(SETTL).querySelector<HTMLElement>('[data-path="README.md"]') ?? notYet()));
  await settle(() => expect(decodeURIComponent(window.location.hash)).toBe(`#/projects/${DOCS}~${SETTL}/README.md`));
  expect(terminal.mounted).toEqual([`${LEDGER}@${DOCS}`]);
  expect(document.querySelector('[data-folder-pick="terminal"]')?.getAttribute('data-folder')).toBe(LEDGER);
  await settle(() => expect(root(SETTL).hasAttribute('data-current')).toBe(true));
  fireEvent.click(document.querySelector<HTMLElement>('[data-terminal-new]')!);
  await settle(() => expect(terminal.mounted).toEqual([`${LEDGER}@${DOCS}`, `${SETTL}@${DOCS}`]));
  expect(terminal.unmounted).toEqual([LEDGER]);
});

// project-folders-tree §12.1, 14
it('removing the current folder makes the first current; one folder left shows the page as for one folder', async () => {
  const { entities } = await treePage({ hash: `#/projects/${DOCS}~${SETTL}` });
  await settle(() => expect(root(SETTL).hasAttribute('data-current')).toBe(true));
  await act(async () => {
    await entities.removeFolder(DOCS, SETTL);
  });
  await settle(() => expect(document.querySelector(`[data-root="${SETTL}"]`)).toBeNull());
  await act(async () => {
    await entities.removeFolder(DOCS, TIDES);
  });
  await settle(() => expect(document.querySelector('[data-root]')).toBeNull());
  await settle(() => document.querySelector('[role="tree"] [data-path]') ?? notYet());
  expect(document.querySelector('[data-folder-view-switch]')).toBeNull();
});

// project-folders-tree §12.1, 17а; project-settings §4.11 (integration)
it('each root’s memory, the panel’s terminal layout and the History’s last visit take their keys from the resolver, with the folder’s «Folder memory»', () => {
  const read = (path: string): string => readFileSync(resolve(__dirname, path), 'utf8');
  // Each root's memory: one key per folder host, its own copy made the first time (project-settings' hook).
  expect(read('./useFolderSubscriptions.tsx')).toMatch(
    /useFolderMemoryKey\(props\.behaviors, props\.entity\.id, props\.folder\.id\)/,
  );
  // The History's last visit and the terminal's layout: by the resolver, with the folder's memory as the project keeps it.
  expect(read('./FolderTreeWorkspace.tsx')).toMatch(
    /folderMemoryKeyOf\(entity\.id, folder, folderMemoryFor\(settingsNow\.own, settingsNow\.section, folder\)\)/,
  );
  expect(read('./FolderTreeWorkspace.tsx')).toMatch(/useLastVisit\(behaviors\.lastSeen, memoryKeyOf\(historyFolder\)/);
  // The terminal's layout: the folder's page (`?project=<folder>`, `&memory=<key>`), never one put together here.
  expect(read('./FolderTreeWorkspace.tsx')).not.toMatch(/terminalLayouts\./);
  expect(read('./FolderTreeWorkspace.tsx')).toMatch(/project=\{terminalNow\}/);
  expect(read('./FolderTreeWorkspace.tsx')).toMatch(/memory=\{memoryKeyOf\(terminalNow\)\}/);
});

// project-settings §4.11 in the one-tree view (integration of project-settings and project-folders-tree)
it('a folder set to the project’s own memory keeps it under <project>~<folder> in the tree too; the shared folder keeps its own id', async () => {
  const projectSettings = memoryProjectSettings({ projects: { [DOCS]: { folderMemoryOf: { [SETTL]: 'own' } } } });
  const { puts, terminal } = await treePage({ projectSettings, terminal: true });
  await settle(() => expect(root(LEDGER).getAttribute('aria-expanded')).toBe('true'));
  // The shared folder's terminal: its layouts under the folder's id.
  await settle(() => expect(terminal.mounted).toEqual([`${LEDGER}@${DOCS}`]));
  expect(document.querySelector(`[data-fake-terminal="${LEDGER}"]`)?.getAttribute('data-memory')).toBe(LEDGER);
  // The own folder: a file opened in it is kept in the project's own copy, never in the shared memory.
  fireEvent.click(await settle(() => rootButton(SETTL)));
  fireEvent.click(await settle(() => root(SETTL).querySelector<HTMLElement>('[data-path="README.md"]') ?? notYet()));
  await settle(() => expect(puts.some(p => p.startsWith(`${DOCS}~${SETTL} {"file":{"path":"README.md"`))).toBe(true));
  expect(puts.filter(p => p.startsWith(`${SETTL} `))).toEqual([]);
  // Its terminal, asked for by «+»: the panel's layouts under the own key.
  fireEvent.click(document.querySelector<HTMLElement>('[data-terminal-new]')!);
  await settle(() => expect(terminal.mounted).toEqual([`${LEDGER}@${DOCS}`, `${SETTL}@${DOCS}`]));
  expect(document.querySelector(`[data-fake-terminal="${SETTL}"]`)?.getAttribute('data-memory')).toBe(
    `${DOCS}~${SETTL}`,
  );
});

// D102 «Show in Projects» in the one-tree view (integration of terminal-show-in-projects and project-folders-tree)
describe('«Show in Projects» in the one-tree view', () => {
  const revealed = (): (string | undefined)[] =>
    [...document.querySelectorAll<HTMLElement>('.kit-projects-row[data-revealed]')].map(r => r.dataset.path);

  it('from the address: the folder’s collapsed root expands, its tree opens the path, marks and focuses the row', async () => {
    await treePage({
      hash: projectRevealHash(SETTL, 'worker/queue.go', DOCS),
      rows: { [`projects.treeRoots.${DOCS}`]: { version: 1, collapsed: [LEDGER, SETTL, TIDES] } },
    });
    await settle(() => expect(revealed()).toEqual(['worker/queue.go']));
    // The address loses `reveal`: the project of the panel that asked, on the path's folder.
    expect(window.location.hash).toBe(`#/projects/${DOCS}~${SETTL}`);
    expect(root(SETTL).getAttribute('aria-expanded')).toBe('true');
    expect(root(LEDGER).getAttribute('aria-expanded')).toBe('false');
    expect((document.activeElement as HTMLElement | null)?.dataset.path).toBe('worker/queue.go');
    expect(root(SETTL).contains(document.activeElement)).toBe(true);
  });

  it('from the panel’s terminal: its folder’s root expands and shows the path; the current folder and the address stay', async () => {
    const { terminal } = await treePage({ hash: `#/projects/${DOCS}~${SETTL}`, terminal: true });
    await settle(() => expect(terminal.mounted).toEqual([`${SETTL}@${DOCS}`]));
    // The open file moves to another folder; the panel's terminal stays on its own.
    fireEvent.click(await settle(() => rootButton(LEDGER)));
    fireEvent.click(await settle(() => root(LEDGER).querySelector<HTMLElement>('[data-path="README.md"]') ?? notYet()));
    await settle(() => expect(root(LEDGER).hasAttribute('data-current')).toBe(true));
    fireEvent.click(rootButton(SETTL));
    await settle(() => expect(root(SETTL).getAttribute('aria-expanded')).toBe('false'));
    const address = window.location.hash;
    act(() => terminal.reveal!('worker/queue.go'));
    await settle(() => expect(revealed()).toEqual(['worker/queue.go']));
    expect(root(SETTL).getAttribute('aria-expanded')).toBe('true');
    expect(root(SETTL).contains(document.activeElement)).toBe(true);
    expect(root(LEDGER).hasAttribute('data-current')).toBe(true);
    expect(window.location.hash).toBe(address);
    expect(terminal.mounted).toEqual([`${SETTL}@${DOCS}`]);
    // Collapsed and expanded again, the root does not show the path once more.
    fireEvent.click(rootButton(SETTL));
    await settle(() => expect(root(SETTL).getAttribute('aria-expanded')).toBe('false'));
    fireEvent.click(rootButton(SETTL));
    await settle(() => root(SETTL).querySelector('[data-path="README.md"]') ?? notYet());
    expect(revealed()).toEqual([]);
  });
});
