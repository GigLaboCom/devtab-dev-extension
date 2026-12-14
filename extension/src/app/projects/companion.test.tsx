/**
 * The section with the companion (§8.5, §8.4): the demo and «Connect the companion» without the permission, the click
 * that asks and then connects, the companion's projects once connected, its states as text, the actions it does not
 * offer inactive with why, and the repository's strings — HTML, a terminal's escape sequences — drawn as text (S17).
 */
import { DemoNotice } from './DemoNotice';
import { SidePanels } from './SidePanels';
import { HOSTILE_STRINGS } from '../../../../scripts/e2e-projects/companion.mjs';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Route } from '../route';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PermissionGate } from '@src/projects/permission';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const gate = (granted: boolean) => {
  const state = { granted, asked: 0 };
  const removed = new Set<() => void>();
  const permission: PermissionGate = {
    contains: () => Promise.resolve(state.granted),
    request: () => {
      state.asked++;
      state.granted = true;
      return Promise.resolve(true);
    },
    usable: () => state.granted,
    onAdded: () => () => undefined,
    onRemoved: l => (removed.add(l), () => removed.delete(l)),
  };
  return { permission, state, remove: () => removed.forEach(l => ((state.granted = false), l())) };
};

let backend: ProjectBackend;
const page = (route: Route) => {
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => backend, { id: 'test' }),
    notice: DemoNotice,
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: onlyScratches(memoryScratches()),
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
  };
  return render(<ProjectsPage route={route} behaviors={behaviors} />);
};
const make = (granted: boolean, options: Parameters<typeof fakeCompanion>[0] = {}) => {
  const fake = fakeCompanion(options);
  const chrome = gate(granted);
  backend = chosenBackend(
    createConnection({ permission: chrome.permission, openLink: fake.openLink, extension: '1', reload: vi.fn() }),
    demoBackend({ wait: () => Promise.resolve() }),
  );
  return { fake, chrome };
};
const connection = () => screen.getByRole('group', { name: 'Companion' });

beforeEach(() => {
  window.location.hash = '#/projects';
});
afterEach(() => cleanup());
const TEXT_NOT_OFFERED = 'This companion cannot do this yet.';

describe('the section and the companion', () => {
  it('no permission: the demo with its notice, and «Connect the companion»; the click asks and connects', async () => {
    const { chrome } = make(false, { methods: 'stage3' });
    page({ section: 'projects' });
    await settle(() => screen.getByRole('group', { name: 'Work' }));
    expect(screen.getByRole('note').textContent).toContain('invented projects');
    await settle(() => expect(connection().dataset.state).toBe('no-permission'));
    fireEvent.click(within(connection()).getByRole('button', { name: 'Connect the companion' }));
    expect(chrome.state.asked).toBe(1);
    await settle(() => expect(connection().dataset.state).toBe('ready'));
    expect(await settle(() => screen.getByText('repo'))).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
    // A companion of stage 3 lists no trusted folders: said, not failed.
    expect(screen.getByText('This companion does not list trusted folders yet.')).toBeTruthy();
  });

  it('not installed, not running, another version, no project: each said as text', async () => {
    const cases = [
      [
        'not-installed',
        () => make(true).fake,
        'The companion is not installed. It runs on macOS, Linux and Windows (preview).',
      ],
      ['not-running', () => make(true, { mode: 'not-running' }).fake, 'devtab doctor'],
      ['version-mismatch', () => make(true, { mode: 'version' }).fake, 'update the extension'],
      ['ready-empty', () => make(true, { mode: 'empty' }).fake, 'cd <project> && devtab add'],
    ] as const;
    for (const [state, setUp, text] of cases) {
      const fake = setUp();
      if (state === 'not-installed') fake.next = 'not-found';
      page({ section: 'projects' });
      await settle(() => expect(connection().dataset.state).toBe(state));
      await settle(() => expect(document.body.textContent).toContain(text));
      cleanup();
    }
  });

  it('an older companion (stage 3): the tree, every write inactive with why, nothing failing', async () => {
    make(true, { methods: 'stage3' });
    page({ section: 'projects', project: 'p_abcdefgh23' });
    const tree = await settle(() => screen.getByRole('tree', { name: 'Files' }));
    await settle(() => expect(tree.querySelector('[data-path="build"]')?.getAttribute('data-ignored')).toBe(''));
    expect(tree.querySelector('[data-path="link-out"]')?.hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /^Commit/, pressed: false }));
    const commit = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    // Nothing that would fail: the changes, and one line instead of the commit.
    expect(commit.querySelector('[data-commit]')).toBeNull();
    expect(within(commit).queryByRole('checkbox')).toBeNull();
    expect(within(commit).getByText(/cannot commit yet: the changes and diffs can be looked at/)).toBeTruthy();
    // The vectors' project is writable through its trusted folder; an older companion still cannot change it.
    const makeView = screen.getByRole('button', { name: 'Make read only' });
    expect(makeView.hasAttribute('disabled')).toBe(true);
    expect(makeView.getAttribute('title')).toBe('This companion cannot do this yet.');
    for (const name of ['New file…', 'New folder…'])
      expect(screen.getByRole('button', { name, hidden: true }).getAttribute('title')).toContain(TEXT_NOT_OFFERED);
    expect(screen.queryByText(/^Failed/)).toBeNull();
  });

  it('the repository’s strings are text: no element made from them, escape sequences shown as symbols', async () => {
    make(true, { hostile: true });
    page({ section: 'projects' });
    const link = await settle(() => screen.getByText(HOSTILE_STRINGS.name));
    expect(link.querySelector('img')).toBeNull();
    // The projects' marks are images of the package's own files, named by colour and letter only.
    expect(document.querySelector('img:not(.kit-projects-project-mark), svg[onload], script:not([src])')).toBeNull();
    const marks = [...document.querySelectorAll('img.kit-projects-project-mark')];
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks)
      expect(mark.getAttribute('src')).toMatch(/^\/project-marks\/[a-z]+\/([0-9a-f]{4}|none)\.svg$/);
    cleanup();
    make(true, { hostile: true });
    window.location.hash = '#/projects/p_hostile001';
    page({ section: 'projects', project: 'p_hostile001' });
    const tree = await settle(() => screen.getByRole('tree', { name: 'Files' }));
    await settle(() => expect(tree.textContent).toContain(HOSTILE_STRINGS.file));
    await settle(() => expect(document.body.textContent).toContain(HOSTILE_STRINGS.branch));
    expect((window as { __pwned?: number }).__pwned).toBeUndefined();
    // Find the line with escape sequences: they arrive as visible symbols.
    fireEvent.click(screen.getByRole('button', { name: 'Find in files', pressed: false }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Find in files' }), { target: { value: 'hostile' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find' }));
    await settle(() =>
      expect(document.querySelector('.kit-projects-results')?.textContent).toContain(
        'echo ␛[2J␛[31mhostile␛[0m <b>bold</b>',
      ),
    );
    expect(document.querySelector('.kit-projects-results b')).toBeNull();
    expect(document.body.textContent).not.toContain('\u001b');
  });

  it('the permission removed: back to the demo, the port closed by the page', async () => {
    const { fake, chrome } = make(true);
    page({ section: 'projects' });
    await settle(() => expect(connection().dataset.state).toBe('ready'));
    act(() => chrome.remove());
    await settle(() => expect(connection().dataset.state).toBe('no-permission'));
    expect(fake.ports[0]!.closedByPage).toBe(true);
    expect(await settle(() => screen.getByRole('note'))).toBeTruthy();
  });
});

/**
 * The page's own `projects.list` held until the test lets it go — the connection's own (which decides `ready` or
 * `ready-empty` before the state is said) goes to the companion's client directly and is not held. Each held asking
 * remembers which source it was asked of.
 */
const holdingLists = (of: ProjectBackend) => {
  const held: { demo: boolean; release(): void }[] = [];
  let holding = false;
  const wrapped: ProjectBackend = {
    get name() {
      return of.name;
    },
    connect: () => of.connect(),
    capabilities: () => of.capabilities(),
    call: (method, params, options) => {
      const answer = of.call(method, params, options);
      if (method !== 'projects.list' || !holding) return answer;
      const demo = of.capabilities().demo;
      return new Promise((resolve, reject) => {
        held.push({ demo, release: () => void answer.then(resolve, reject) });
      });
    },
    subscribe: (project, onEvent) => of.subscribe(project, onEvent),
    onState: listener => of.onState(listener),
    status: () => of.status(),
    requestPermission: () => of.requestPermission(),
    retry: () => of.retry(),
    dispose: () => of.dispose(),
  };
  return { backend: wrapped, held, hold: (on: boolean) => void (holding = on) };
};

describe('the source of the projects changes', () => {
  const section = () => document.querySelector<HTMLElement>('section.kit-projects')!;
  const text = () => section().textContent ?? '';
  const DEMO = ['ledger-api', 'settlement-worker'];

  it('between the companion’s `hello` and its answer to `projects.list`: «Loading…», no project of the demo', async () => {
    make(false);
    const lists = holdingLists(backend);
    backend = lists.backend;
    page({ section: 'projects' });
    await settle(() => expect(text()).toContain('ledger-api'));
    lists.hold(true);
    fireEvent.click(within(connection()).getByRole('button', { name: 'Connect the companion' }));
    // The companion said `hello` and the state: the page asked for its list, which has not come.
    await settle(() => expect(section().dataset.connection).toBe('ready'));
    expect(section().dataset.backend).toBe('companion');
    await settle(() => expect(lists.held.some(h => !h.demo)).toBe(true));
    for (const name of DEMO) expect(text()).not.toContain(name);
    expect(screen.queryByRole('link', { name: /^repo/ })).toBeNull();
    expect(section().querySelector('[data-loading]')?.textContent).toContain('Loading…');
    // The answer comes: the companion's projects, and «Loading…» gone.
    lists.held.splice(0).forEach(h => h.release());
    await settle(() => expect(screen.getByRole('link', { name: /^repo/ })).toBeTruthy());
    expect(section().querySelector('[data-loading]')).toBeNull();
    for (const name of DEMO) expect(text()).not.toContain(name);
  });

  it('back to the demo while the companion’s answer is on its way: the late answer is dropped, the demo’s shown', async () => {
    const { chrome } = make(true);
    const lists = holdingLists(backend);
    backend = lists.backend;
    lists.hold(true);
    page({ section: 'projects' });
    await settle(() => expect(section().dataset.connection).toBe('ready'));
    await settle(() => expect(lists.held.some(h => !h.demo)).toBe(true));
    const companions = lists.held.splice(0);
    // The permission taken back: the demo stands behind the page, and its list is asked for (held too).
    act(() => chrome.remove());
    await settle(() => expect(section().dataset.backend).toBe('demo'));
    await settle(() => expect(lists.held.some(h => h.demo)).toBe(true));
    // The companion's answer arrives after all: not shown under the demo.
    companions.forEach(h => h.release());
    for (let i = 0; i < 5; i++) await act(() => new Promise(next => setTimeout(next, 0)));
    expect(screen.queryByRole('link', { name: /^repo/ })).toBeNull();
    expect(screen.queryByText(/^Failed/)).toBeNull();
    expect(section().querySelector('[data-loading]')).not.toBeNull();
    lists.held.splice(0).forEach(h => h.release());
    await settle(() => expect(text()).toContain('ledger-api'));
    expect(screen.queryByRole('link', { name: /^repo/ })).toBeNull();
  });
});
