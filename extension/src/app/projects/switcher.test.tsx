/**
 * Switching between projects (docs: specs/project-switching.md): the switcher's rows (the current project, the recent
 * ones, the others by name; a query by name or folder), and — with the scripted companion and the page's memory — a
 * project left and opened again comes back as it was: its open file, its open folders, the recent projects first. Each
 * row carries its project's mark.
 */
import { DemoNotice } from './DemoNotice';
import { DOCS, OTHER, REPO, docsEntity, entityPage, repoEntity, summary as entitySummary } from './fakeEntityPage';
import { ProjectSwitcher, switcherPlace, switcherRows } from './ProjectSwitcher';
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectMarkIconPath, projectMarkOf } from '@src/projects/projectMark';
import { pageProjectMemory } from '@src/projects/projectMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { memoryRecentProjects } from '@src/projects/recentProjects';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ProjectSwitcherProps, SwitcherProject } from './ProjectSwitcher';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ReactElement } from 'react';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

/** A project of the switcher with one folder the companion shows. */
const summary = (id: string, name: string, displayPath: string, cls: 'mine' | 'view' = 'mine'): SwitcherProject => ({
  id,
  name,
  paths: [displayPath],
  folders: 1,
  readOnly: cls !== 'mine',
});

describe('the switcher’s rows', () => {
  const projects = [
    summary('p_c', 'charlie', '~/work/charlie'),
    summary('p_a', 'alpha', '~/work/alpha', 'view'),
    summary('p_b', 'Bravo', '~/oss/bravo'),
    summary('p_d', 'delta', '~/oss/delta'),
  ];

  it('the current project first, the recent ones in their order, the others by name', () => {
    const rows = switcherRows(
      'p_d',
      projects,
      [
        { id: 'p_d', name: 'delta' },
        { id: 'p_c', name: 'charlie' },
      ],
      '',
    );
    expect(rows.map(r => [r.id, r.recent])).toEqual([
      ['p_d', true],
      ['p_c', true],
      ['p_a', false],
      ['p_b', false],
    ]);
    expect(rows.find(r => r.id === 'p_a')!.readOnly).toBe(true);
  });

  it('a query keeps the projects whose name or folder holds each word', () => {
    expect(switcherRows('p_d', projects, [], 'oss').map(r => r.id)).toEqual(['p_d', 'p_b']);
    expect(switcherRows('p_d', projects, [], 'work ALP').map(r => r.id)).toEqual(['p_a']);
  });

  it('a recent project that is no project now is left out; the recent ones of the projects first', () => {
    const recent = [
      { id: 'p_gone', name: 'gone' },
      { id: 'p_a', name: 'alpha' },
    ];
    expect(switcherRows('p_d', projects, recent, '').map(r => r.id)).toEqual(['p_d', 'p_a', 'p_b', 'p_c']);
  });

  it('rows are the registry’s: recent first, a project without a folder says so and opens without the companion; two projects with one folder are two rows; several folders show the first path and +n', async () => {
    // The rules: a row a project, its place by its parts, a query through every folder's path.
    const rows: SwitcherProject[] = [
      { id: REPO, name: 'repo', paths: ['~/work/repo'], folders: 1, readOnly: false },
      { id: DOCS, name: 'Docs', paths: ['~/work/repo', '~/work/other'], folders: 2, readOnly: false },
      { id: 'e_nofolder01', name: 'Notes', paths: [], folders: 0, readOnly: false },
      { id: 'e_offline001', name: 'Away', paths: [], folders: 1, readOnly: false },
    ];
    expect(switcherRows(REPO, rows, [{ id: 'e_nofolder01', name: 'Notes' }], '').map(r => r.id)).toEqual([
      REPO,
      'e_nofolder01',
      'e_offline001',
      DOCS,
    ]);
    expect(rows.map(switcherPlace)).toEqual([
      '~/work/repo',
      `~/work/repo ${TEXT.projectEntity.moreFolders(1)}`,
      TEXT.projectEntity.noFolder,
      TEXT.projectEntity.folderOffline,
    ]);
    expect(switcherRows(REPO, rows, [], 'other').map(r => r.id)).toEqual([DOCS]);

    // On the page, without the companion: every project of the registry, any of them chosen.
    const shared: ProjectEntity = { ...docsEntity, folders: [{ id: REPO }, { id: OTHER }] };
    await entityPage({
      connected: false,
      hash: `#/projects/${REPO}`,
      entities: [repoEntity, shared, { ...docsEntity, id: 'e_nofolder01', name: 'Notes' }],
    });
    fireEvent.click(
      await settle(() => document.querySelector<HTMLElement>('[data-project-switcher]') ?? fail('no switcher')),
    );
    const popup = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
    expect(popup.querySelector('[data-not-connected]')?.textContent).toBe(TEXT.switcher.notConnectedParts);
    const place = (id: string) =>
      popup.querySelector(`[data-project="${id}"] .kit-projects-switcher-path`)?.textContent;
    await settle(() => expect(popup.querySelectorAll('[role="option"]')).toHaveLength(3));
    expect(place(REPO)).toBe(TEXT.projectEntity.folderOffline);
    expect(place(DOCS)).toBe(TEXT.projectEntity.folderOffline);
    expect(place('e_nofolder01')).toBe(TEXT.projectEntity.noFolder);
    fireEvent.click(popup.querySelector<HTMLElement>('[data-project="e_nofolder01"]')!);
    await settle(() => expect(window.location.hash).toBe('#/projects/e_nofolder01'));
    await settle(() => document.querySelector('[data-project-parts="e_nofolder01"]') ?? fail('no page'));
    cleanup();
    window.location.hash = '';

    // With the companion: the paths, the shared folder in both rows.
    await entityPage({
      connected: true,
      hash: `#/projects/${REPO}`,
      entities: [repoEntity, shared],
      folders: [entitySummary(REPO, 'repo'), entitySummary(OTHER, 'other')],
    });
    fireEvent.click(
      await settle(() => document.querySelector<HTMLElement>('[data-project-switcher]') ?? fail('no switcher')),
    );
    const listed = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
    await settle(() =>
      expect(listed.querySelector(`[data-project="${DOCS}"] .kit-projects-switcher-path`)?.textContent).toBe(
        `~/work/repo ${TEXT.projectEntity.moreFolders(1)}`,
      ),
    );
    expect(listed.querySelector(`[data-project="${REPO}"] .kit-projects-switcher-path`)?.textContent).toBe(
      '~/work/repo',
    );
    cleanup();
    window.location.hash = '';
  });

  it('New project… is in the footer and leads to the new project page; Add a folder… is the former Add project…', async () => {
    render(
      <ProjectSwitcher
        current={{ id: REPO, name: 'repo' }}
        projects={[summary(REPO, 'repo', '~/work/repo')]}
        recent={[]}
        connected={false}
        unsaved={new Set()}
      />,
    );
    fireEvent.click(document.querySelector<HTMLElement>('[data-project-switcher]')!);
    const popup = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
    const made = popup.querySelector<HTMLAnchorElement>('[data-new-project]')!;
    expect(made.textContent).toBe(TEXT.projectEntity.newProjectMenu);
    expect(made.getAttribute('href')).toBe('#/projects/new');
    const add = popup.querySelector<HTMLButtonElement>('[data-add-project]')!;
    expect(add.textContent).toBe(TEXT.switcher.addProject);
    expect(TEXT.switcher.addProject).toBe('Add a folder…');
    // Without the companion a folder cannot be added; a project can be made.
    expect(add.disabled).toBe(true);
    cleanup();
    // Where the edition makes none: not offered.
    render(
      <ProjectSwitcher
        current={{ id: REPO, name: 'repo' }}
        projects={[summary(REPO, 'repo', '~/work/repo')]}
        recent={[]}
        connected
        unsaved={new Set()}
        newProject={false}
      />,
    );
    fireEvent.click(document.querySelector<HTMLElement>('[data-project-switcher]')!);
    const plain = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
    expect(plain.querySelector('[data-new-project]')).toBeNull();
    cleanup();
  });
});

describe('a project left and opened again', () => {
  let backend: ProjectBackend;
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  const open = () => {
    const fake = fakeCompanion({ hostile: true });
    backend = chosenBackend(
      createConnection({
        permission: {
          contains: () => Promise.resolve(true),
          request: () => Promise.resolve(true),
          usable: () => true,
          onAdded: () => () => undefined,
          onRemoved: () => () => undefined,
        },
        openLink: fake.openLink,
        extension: '1',
        reload: vi.fn(),
      }),
      demoBackend({ wait: () => Promise.resolve() }),
    );
    const recent = memoryRecentProjects();
    const memory = pageProjectMemory();
    const behaviors: ProjectsBehaviors = {
      backend: Object.assign(() => backend, { id: 'test' }),
      notice: DemoNotice,
      autosaveDelayMs: 20,
      layout: SidePanels,
      layoutMemory: memoryLayout(),
      scratches: onlyScratches(memoryScratches()),
      scratchSaver: recordingSaver(),
      fileSaver: projectSaver,
      memory,
      recent,
    };
    const Routed = (): ReactElement => <ProjectsPage route={useRoute()} behaviors={behaviors} />;
    render(<Routed />);
    return { recent, memory };
  };
  const goTo = async (hash: string) => {
    await act(async () => {
      window.location.hash = hash;
      await Promise.resolve();
    });
  };
  const tree = () => settle(() => screen.getByRole('tree', { name: 'Files' }));

  it('its file and its open folders come back; it is first among the recent projects; the switcher lists both', async () => {
    window.location.hash = '#/projects/p_abcdefgh23';
    const { recent, memory } = open();
    const files = await tree();
    const src = await settle(() => files.querySelector<HTMLElement>('[data-path="src"]') ?? fail('no src'));
    fireEvent.click(src);
    const app = await settle(() => files.querySelector<HTMLElement>('[data-path="src/app.txt"]') ?? fail('no file'));
    fireEvent.click(app);
    await settle(() => expect(window.location.hash).toBe('#/projects/p_abcdefgh23/src%2Fapp.txt'));

    // The page's memory has the file once the section shows it.
    await settle(() => expect(memory.get('p_abcdefgh23').file).toEqual({ path: 'src/app.txt', view: 'file' }));
    expect(memory.get('p_abcdefgh23').recent?.[0]?.path).toBe('src/app.txt');
    await goTo('#/projects/p_hostile001');
    await settle(() => expect(recent.kept.map(p => p.id)).toEqual(['p_hostile001', 'p_abcdefgh23']));
    await tree();

    // Back without a file in the address: the remembered file opens, the folder is open again.
    await goTo('#/projects/p_abcdefgh23');
    await settle(() => expect(window.location.hash).toBe('#/projects/p_abcdefgh23/src%2Fapp.txt'));
    const again = await tree();
    await settle(() =>
      expect(again.querySelector('[data-path="src"]')?.closest('li')?.getAttribute('aria-expanded')).toBe('true'),
    );

    fireEvent.click(document.querySelector<HTMLElement>('[data-project-switcher]')!);
    const popup = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
    const rows = await settle(() => {
      const found = [...popup.querySelectorAll<HTMLElement>('[role="option"]')];
      expect(found.length).toBe(2);
      return found;
    });
    expect(rows[0]!.textContent).toContain('repo');
  });
});

describe('the switcher’s marks and its new window', () => {
  const current = { id: 'p_abcdefgh23', name: 'repo' };
  // Listed: the current project, then charlie (the row chosen as the list opens), then other.
  const listed = [
    summary('p_abcdefgh23', 'repo', '~/work/repo'),
    summary('p_hostile001', 'other', '~/work/other'),
    summary('p_c', 'charlie', '~/oss/c'),
  ];
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '';
  });
  const openSwitcher = (props: Partial<ProjectSwitcherProps> = {}): Promise<HTMLElement> => {
    cleanup();
    render(
      <ProjectSwitcher current={current} projects={listed} recent={[]} connected unsaved={new Set()} {...props} />,
    );
    fireEvent.click(document.querySelector<HTMLElement>('[data-project-switcher]')!);
    return settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
  };
  const row = (popup: HTMLElement, id: string) => popup.querySelector<HTMLElement>(`[data-project="${id}"]`)!;
  const field = (popup: HTMLElement) => popup.querySelector<HTMLInputElement>('[role="combobox"]')!;
  const hint = (popup: HTMLElement) => popup.querySelector('.kit-palette-hint')?.textContent ?? '';

  it('each row has its project’s mark in the folder icon’s place', async () => {
    const popup = await openSwitcher({ projectMarkOf });
    const rows = [...popup.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(rows.map(r => r.dataset.project)).toEqual(['p_abcdefgh23', 'p_c', 'p_hostile001']);
    for (const r of rows) {
      const chip = r.querySelector('img.kit-projects-project-mark');
      const project = listed.find(p => p.id === r.dataset.project)!;
      expect(chip?.getAttribute('src')).toBe(projectMarkIconPath(projectMarkOf(project)));
      expect(chip?.getAttribute('data-size')).toBe('row');
      expect(r.querySelector('svg.kit-command-result-icon')).toBeNull();
    }
    expect(row(popup, 'p_abcdefgh23').querySelector('img')?.getAttribute('src')).toBe('/project-marks/blue/0052.svg');
    // Without marks: the folder icon, as before.
    const plain = await openSwitcher();
    expect(plain.querySelector('img.kit-projects-project-mark')).toBeNull();
    expect(plain.querySelectorAll('svg.kit-command-result-icon')).toHaveLength(3);
  });

  it('Shift+Enter and a shift-click open the project in a new window; ⌘ or Ctrl still open a new tab', async () => {
    const openWindow = vi.fn();
    const tab = vi.spyOn(window, 'open').mockReturnValue(null);
    let popup = await openSwitcher({ openWindow });
    expect(hint(popup)).toMatch(/\. (⇧Enter|Shift\+Enter) in a new window\.$/);
    // The second row is the one chosen as the list opens.
    fireEvent.keyDown(field(popup), { key: 'Enter', shiftKey: true });
    expect(openWindow).toHaveBeenLastCalledWith('p_c');
    popup = await openSwitcher({ openWindow });
    fireEvent.click(row(popup, 'p_hostile001'), { shiftKey: true });
    expect(openWindow).toHaveBeenLastCalledWith('p_hostile001');
    // The current project too: it opens in the new window and stays in this tab.
    popup = await openSwitcher({ openWindow });
    fireEvent.click(row(popup, 'p_abcdefgh23'), { shiftKey: true });
    expect(openWindow).toHaveBeenLastCalledWith('p_abcdefgh23');
    expect(tab).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('');
    // ⌘ or Ctrl, with Shift or without: a new tab, as before.
    popup = await openSwitcher({ openWindow });
    fireEvent.keyDown(field(popup), { key: 'Enter', shiftKey: true, ctrlKey: true });
    popup = await openSwitcher({ openWindow });
    fireEvent.click(row(popup, 'p_hostile001'), { shiftKey: true, metaKey: true });
    expect(tab.mock.calls.map(call => String(call[0]).split('#')[1])).toEqual([
      '/projects/p_c',
      '/projects/p_hostile001',
    ]);
    // No key: this tab, as before.
    popup = await openSwitcher({ openWindow });
    fireEvent.click(row(popup, 'p_c'));
    expect(window.location.hash).toBe('#/projects/p_c');
    expect(openWindow).toHaveBeenCalledTimes(3);
  });

  // project-settings §12.2, 36
  it('a plain choice goes through openProjectWhere', async () => {
    const openWhere = vi.fn();
    const openWindow = vi.fn();
    let popup = await openSwitcher({ openWhere, openWindow });
    fireEvent.keyDown(field(popup), { key: 'Enter' });
    expect(openWhere).toHaveBeenLastCalledWith('p_c', 'here');
    popup = await openSwitcher({ openWhere, openWindow });
    fireEvent.click(row(popup, 'p_hostile001'), { metaKey: true });
    expect(openWhere).toHaveBeenLastCalledWith('p_hostile001', 'tab');
    popup = await openSwitcher({ openWhere, openWindow });
    fireEvent.click(row(popup, 'p_hostile001'), { shiftKey: true });
    expect(openWhere).toHaveBeenLastCalledWith('p_hostile001', 'window');
    // The current project chosen plainly: nothing, as before.
    popup = await openSwitcher({ openWhere, openWindow });
    fireEvent.click(row(popup, 'p_abcdefgh23'));
    expect(openWhere).toHaveBeenCalledTimes(3);
    expect(openWindow).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('');
  });

  it('⌥Enter or Alt+Enter and the footer’s «Reopen {project}» reopen the chosen project; the hint says so', async () => {
    const reopen = vi.fn();
    let popup = await openSwitcher({ reopen });
    expect(hint(popup)).toMatch(/\. (⌥Enter|Alt\+Enter) to reopen with its links\.$/);
    // The second row is the one chosen as the list opens.
    const button = () => popup.querySelector<HTMLButtonElement>('[data-project-reopen]')!;
    expect(button().textContent).toBe('Reopen charlie');
    fireEvent.keyDown(field(popup), { key: 'Enter', altKey: true });
    expect(reopen).toHaveBeenLastCalledWith('p_c');
    popup = await openSwitcher({ reopen });
    fireEvent.mouseMove(row(popup, 'p_abcdefgh23'));
    await settle(() => expect(button().textContent).toBe('Reopen repo'));
    fireEvent.click(button());
    expect(reopen).toHaveBeenLastCalledWith('p_abcdefgh23');
    // A click with Alt is a click: this tab, as before (window managers take Alt-clicks).
    popup = await openSwitcher({ reopen });
    fireEvent.click(row(popup, 'p_c'), { altKey: true });
    expect(window.location.hash).toBe('#/projects/p_c');
    // Alt with another key is not Reopen.
    const tab = vi.spyOn(window, 'open').mockReturnValue(null);
    popup = await openSwitcher({ reopen });
    fireEvent.keyDown(field(popup), { key: 'Enter', altKey: true, ctrlKey: true });
    expect(tab).toHaveBeenCalledTimes(1);
    expect(reopen).toHaveBeenCalledTimes(2);
    // Without the prop: no button, no third phrase, and ⌥Enter opens as Enter.
    popup = await openSwitcher();
    expect(popup.querySelector('[data-project-reopen]')).toBeNull();
    expect(hint(popup)).not.toContain('reopen');
    fireEvent.keyDown(field(popup), { key: 'Enter', altKey: true });
    expect(window.location.hash).toBe('#/projects/p_c');
  });

  it('without the companion «Reopen» works for any project: its page shows what needs none', async () => {
    const reopen = vi.fn();
    cleanup();
    render(
      <ProjectSwitcher
        current={current}
        projects={listed}
        recent={[
          { id: 'p_abcdefgh23', name: 'repo' },
          { id: 'p_c', name: 'charlie' },
        ]}
        connected={false}
        unsaved={new Set()}
        reopen={reopen}
      />,
    );
    fireEvent.click(document.querySelector<HTMLElement>('[data-project-switcher]')!);
    let popup = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
    const button = () => popup.querySelector<HTMLButtonElement>('[data-project-reopen]')!;
    expect(button().disabled).toBe(false);
    fireEvent.keyDown(field(popup), { key: 'Enter', altKey: true });
    expect(reopen).toHaveBeenLastCalledWith('p_c');
    // Reopened, the list closed: opened again for the current project's row.
    await settle(() => expect(document.querySelector('[data-switcher-popup]')).toBeNull());
    fireEvent.click(document.querySelector<HTMLElement>('[data-project-switcher]')!);
    popup = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
    fireEvent.mouseMove(row(popup, 'p_abcdefgh23'));
    await settle(() => expect(button().textContent).toBe('Reopen repo'));
    fireEvent.click(button());
    expect(reopen).toHaveBeenLastCalledWith('p_abcdefgh23');
  });

  it('without a way to open a window Shift changes nothing and the hint does not offer it', async () => {
    const tab = vi.spyOn(window, 'open').mockReturnValue(null);
    let popup = await openSwitcher();
    expect(hint(popup)).not.toContain('window');
    fireEvent.keyDown(field(popup), { key: 'Enter', shiftKey: true });
    expect(window.location.hash).toBe('#/projects/p_c');
    popup = await openSwitcher();
    fireEvent.click(row(popup, 'p_hostile001'), { shiftKey: true });
    expect(window.location.hash).toBe('#/projects/p_hostile001');
    expect(tab).not.toHaveBeenCalled();
  });
});

const fail = (why: string): never => {
  throw new Error(why);
};
