/**
 * «Reopen project» in the Projects section (project-tab-group §4.16; ./useProjectReopen.ts, ./ProjectReopenDialog.tsx)
 * with the scripted companion, task 2's links over a fake chrome.storage.local and its one opener over a fake browser,
 * the service worker's memory of the groups in memory: the questions it asks first, and an ask another page wrote.
 */
import { DemoNotice } from './DemoNotice';
import { SidePanels } from './SidePanels';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { createProjectLinkOpener } from '@src/projects/projectLinks/open';
import { placeBesideProject } from '@src/projects/projectLinks/placement';
import { memoryProjectLinks, storedProjectLinks } from '@src/projects/projectLinks/storage';
import { PROJECT_LINKS_PREFIX } from '@src/projects/projectLinks/store';
import { memoryProjectLinkTabs } from '@src/projects/projectLinks/tabs';
import { memoryProjectMarks } from '@src/projects/projectMarks';
import { createProjectReopen, PROJECT_REOPEN_KEY, storedProjectReopenAsk } from '@src/projects/projectReopen';
import { projectSaver } from '@src/projects/projectSaver';
import { memoryProjectTabGroupMemory } from '@src/projects/projectTabGroup/memory';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { COMMANDS, COMMAND_DEFAULTS } from '@src/shortcuts/actions';
import { letterIcons } from '@src/start/siteIcons';
import { fakeStorage } from '@src/test/fakes';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { SectionKeys } from '../shell/sectionKeys';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectLinkBrowser } from '@src/projects/projectLinks/open';
import type { ProjectTabGroupHow } from '@src/projects/projectTabGroup/memory';
import type { ReactElement } from 'react';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const PROJECT = 'p_abcdefgh23';
const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const PAGE_TAB = { id: 1, windowId: 7, index: 4 };
const GROUP = 500;

const fail = (why: string): never => {
  throw new Error(why);
};

const linksOf = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `l_${'abcdefghij'.slice(0, 9)}${'abcdefghijklmnopqrstuvwxyz'[i % 26]}`,
    name: `Link ${i + 1}`,
    url: `https://site${i + 1}.example.com/`,
  }));

type Listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => void;

/** The section's chrome.storage.session for the ask, with its change event. */
const sessionArea = () => {
  const rows = new Map<string, unknown>();
  const listeners = new Set<Listener>();
  const tell = (changes: Record<string, chrome.storage.StorageChange>) => {
    for (const l of listeners) l(changes, 'session');
  };
  const area = {
    get: (key: string) => Promise.resolve(rows.has(key) ? { [key]: rows.get(key) } : {}),
    set: (items: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(items)) rows.set(k, v);
      tell(Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { newValue: v }])));
      return Promise.resolve();
    },
    remove: (key: string) => {
      rows.delete(key);
      tell({ [key]: {} });
      return Promise.resolve();
    },
  } as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'>;
  const events = {
    addListener: (l: Listener) => void listeners.add(l),
    removeListener: (l: Listener) => void listeners.delete(l),
  } as unknown as Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
  return {
    rows,
    ask: storedProjectReopenAsk(
      () => area,
      () => events,
    ),
  };
};

interface SetUp {
  links?: number;
  /** How the project's group of the page's window became one; null: no group. */
  how?: ProjectTabGroupHow | null;
  /** Other sites' tabs in that group. */
  foreign?: number;
  keys?: SectionKeys;
  session?: ReturnType<typeof sessionArea>;
}

const setUpReopen = async ({ links = 3, how = 'made', foreign = 0, keys, session = sessionArea() }: SetUp = {}) => {
  const fake = fakeCompanion({ hostile: true });
  const backend = chosenBackend(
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
  const storage = fakeStorage();
  if (links > 0) await storage.area.set({ [PROJECT_LINKS_PREFIX + PROJECT]: { version: 1, links: linksOf(links) } });
  const store = storedProjectLinks(() => ({ area: storage.area, onChanged: storage.onChanged, own: OWN }));
  const tabs = memoryProjectLinkTabs();
  const created: string[] = [];
  const open = new Set<number>();
  let next = 100;
  const browser: ProjectLinkBrowser = {
    current: () => Promise.resolve(PAGE_TAB),
    create(tab) {
      created.push(tab.url);
      const id = next++;
      open.add(id);
      return Promise.resolve({ id, windowId: PAGE_TAB.windowId });
    },
    find: id => Promise.resolve(open.has(id) ? { id, windowId: PAGE_TAB.windowId } : null),
    focus: () => Promise.resolve(),
    onRemoved: () => () => undefined,
  };
  const opener = createProjectLinkOpener({ browser, tabs, placement: placeBesideProject, own: () => OWN });
  const window7 = [
    { id: PAGE_TAB.id, index: PAGE_TAB.index, groupId: how === null ? -1 : GROUP },
    ...Array.from({ length: foreign }, (_, i) => ({ id: 50 + i, index: PAGE_TAB.index + 1 + i, groupId: GROUP })),
  ];
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => backend, { id: 'test' }),
    notice: DemoNotice,
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: onlyScratches(memoryScratches()),
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
    projectMarks: memoryProjectMarks(),
    projectLinks: { store, demo: memoryProjectLinks({}, () => OWN), tabs, opener, icons: letterIcons },
    projectReopen: given =>
      createProjectReopen({
        current: () => Promise.resolve(PAGE_TAB),
        ownTabs: () =>
          Promise.resolve([{ tabId: PAGE_TAB.id, windowId: 7, url: `${OWN}src/app/index.html#/projects/${PROJECT}` }]),
        tabsIn: () =>
          Promise.resolve([...window7, ...[...open].map((id, i) => ({ id, index: 20 + i, groupId: GROUP }))]),
        memory: memoryProjectTabGroupMemory({
          version: 1,
          groups: how === null ? {} : { [GROUP]: { project: PROJECT, how, title: 'repo', colour: 'blue' } },
          forward: {},
        }),
        groupsOn: () => Promise.resolve(true),
        ...(given && { links: given }),
        open: () => Promise.resolve({ id: 900 }),
        focus: () => Promise.resolve(),
        ask: session.ask,
        pageAt: hash => `${OWN}src/app/index.html${hash}`,
        now: () => Date.now(),
      }),
  };
  window.location.hash = `#/projects/${PROJECT}`;
  const Routed = (): ReactElement => <ProjectsPage route={useRoute()} behaviors={behaviors} keys={keys} />;
  render(<Routed />);
  await settle(() => document.querySelector('[data-project-switcher]') ?? fail('no bar'));
  return { created, session };
};

/** The switcher's «Reopen repo»: the open project's own row. */
const reopenFromSwitcher = async () => {
  fireEvent.click(document.querySelector<HTMLElement>('[data-project-switcher]')!);
  const popup = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? fail('no list'));
  fireEvent.mouseMove(popup.querySelector<HTMLElement>(`[data-project="${PROJECT}"]`)!);
  const button = await settle(() => {
    const found = popup.querySelector<HTMLButtonElement>('[data-project-reopen]');
    return found?.textContent === 'Reopen repo' ? found : fail('no Reopen repo');
  });
  fireEvent.click(button);
};

const dialog = (kind: 'restored' | 'many') =>
  document.querySelector<HTMLElement>(`[data-project-reopen-dialog="${kind}"]`);

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('«Reopen project» in the section', { timeout: 30_000 }, () => {
  it('«Reopen project» is offered while a project is open and has no default key', async () => {
    const offered = new Map<string, () => void>();
    const keys: SectionKeys = {
      offer(handlers) {
        for (const [id, run] of Object.entries(handlers)) offered.set(id, run);
        return () => {
          for (const id of Object.keys(handlers)) offered.delete(id);
        };
      },
      keyOf: () => undefined,
      mac: false,
    };
    const { created } = await setUpReopen({ keys });
    const command = COMMANDS.find(c => c.id === 'projects:reopen')!;
    expect([command.title, command.group]).toEqual([
      'Reopen project',
      COMMANDS.find(c => c.id === 'projects:switch')!.group,
    ]);
    expect(COMMAND_DEFAULTS['projects:reopen']).toBeUndefined();
    await settle(() => expect(offered.has('projects:reopen')).toBe(true));
    act(() => offered.get('projects:reopen')!());
    await settle(() => expect(created).toHaveLength(3));
    // Given again: everything is open already — nothing opens twice.
    act(() => offered.get('projects:reopen')!());
    await idle();
    expect(created).toHaveLength(3);
    // Left for the list of projects: offered no more.
    await act(async () => {
      window.location.hash = '#/projects';
      await Promise.resolve();
    });
    await settle(() => expect(offered.has('projects:reopen')).toBe(false));
  });

  it('after a restart with unknown tabs in the group it asks first; «Only the project» opens nothing', async () => {
    const { created } = await setUpReopen({ how: 'anchor', foreign: 2 });
    await reopenFromSwitcher();
    const asked = await settle(() => dialog('restored') ?? fail('no question'));
    expect(asked.textContent).toContain('Open the links of repo too?');
    expect(asked.textContent).toContain(
      'Its tab group already has 2 tabs of other sites that the browser brought back.',
    );
    const skip = asked.querySelector<HTMLButtonElement>('[data-project-reopen-skip]')!;
    expect(skip.textContent).toBe('Only the project');
    expect(document.activeElement).toBe(skip);
    expect(asked.querySelector('[data-project-reopen-run]')!.textContent).toBe('Open 3 links');
    fireEvent.click(skip);
    await settle(() => expect(dialog('restored')).toBeNull());
    await idle();
    expect(created).toEqual([]);
    // Asked again: «Open 3 links» opens them.
    await reopenFromSwitcher();
    fireEvent.click(
      await settle(
        () => dialog('restored')?.querySelector<HTMLElement>('[data-project-reopen-run]') ?? fail('no question'),
      ),
    );
    await settle(() => expect(created).toHaveLength(3));
  });

  it('fifteen tabs or more ask first; Cancel opens nothing', async () => {
    const { created } = await setUpReopen({ links: 15 });
    await reopenFromSwitcher();
    const asked = await settle(() => dialog('many') ?? fail('no question'));
    expect(asked.textContent).toContain('Reopen repo: open 15 tabs?');
    const cancel = asked.querySelector<HTMLButtonElement>('[data-project-reopen-skip]')!;
    expect(cancel.textContent).toBe('Cancel');
    expect(asked.querySelector('[data-project-reopen-run]')!.textContent).toBe('Open 15 tabs');
    fireEvent.click(cancel);
    await settle(() => expect(dialog('many')).toBeNull());
    await idle();
    expect(created).toEqual([]);
  });

  it('an ask for this tab and project, written by another page, is carried out once', async () => {
    const session = sessionArea();
    await session.ask.write({ version: 1, project: PROJECT, tab: PAGE_TAB.id, at: Date.now() });
    const { created } = await setUpReopen({ session });
    await settle(() => expect(created).toHaveLength(3));
    expect(session.rows.has(PROJECT_REOPEN_KEY)).toBe(false);
    // Another tab's ask is not this page's: left for it.
    await act(() => session.ask.write({ version: 1, project: PROJECT, tab: 2, at: Date.now() }));
    await idle();
    expect(session.rows.has(PROJECT_REOPEN_KEY)).toBe(true);
    // This tab's again: everything is open already — nothing opens twice.
    await act(() => session.ask.write({ version: 1, project: PROJECT, tab: PAGE_TAB.id, at: Date.now() }));
    await settle(() => expect(session.rows.has(PROJECT_REOPEN_KEY)).toBe(false));
    await idle();
    expect(created).toHaveLength(3);
  });
});
