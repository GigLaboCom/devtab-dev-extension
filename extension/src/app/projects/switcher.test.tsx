/**
 * Switching between projects (docs: specs/project-switching.md): the switcher's rows (the current project, the recent
 * ones, the others by name; a query by name or folder), and — with the scripted companion and the page's memory — a
 * project left and opened again comes back as it was: its open file, its open folders, the recent projects first. Each
 * row carries its project's mark.
 */
import { DemoNotice } from './DemoNotice';
import { ProjectSwitcher, switcherRows } from './ProjectSwitcher';
import { SidePanels } from './SidePanels';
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
import type { ProjectSwitcherProps } from './ProjectSwitcher';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectSummary } from '@src/projects/types';
import type { ReactElement } from 'react';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const summary = (id: string, name: string, displayPath: string, cls: ProjectSummary['class'] = 'mine') =>
  ({ id, name, displayPath, class: cls }) as ProjectSummary;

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

  it('a recent project the companion no longer lists is left out; without the companion the recent list alone', () => {
    const recent = [
      { id: 'p_gone', name: 'gone' },
      { id: 'p_a', name: 'alpha' },
    ];
    expect(switcherRows('p_d', projects, recent, '').map(r => r.id)).not.toContain('p_gone');
    expect(switcherRows('p_x', null, recent, '').map(r => r.id)).toEqual(['p_gone', 'p_a']);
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
  const current = summary('p_abcdefgh23', 'repo', '~/work/repo');
  // Listed: the current project, then charlie (the row chosen as the list opens), then other.
  const listed = [current, summary('p_hostile001', 'other', '~/work/other'), summary('p_c', 'charlie', '~/oss/c')];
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

  it('without the companion «Reopen» of another project is disabled; of the current one it works', async () => {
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
    const popup = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
    const button = () => popup.querySelector<HTMLButtonElement>('[data-project-reopen]')!;
    expect(button().disabled).toBe(true);
    fireEvent.keyDown(field(popup), { key: 'Enter', altKey: true });
    expect(reopen).not.toHaveBeenCalled();
    fireEvent.mouseMove(row(popup, 'p_abcdefgh23'));
    await settle(() => expect(button().disabled).toBe(false));
    fireEvent.click(button());
    expect(reopen).toHaveBeenCalledWith('p_abcdefgh23');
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
