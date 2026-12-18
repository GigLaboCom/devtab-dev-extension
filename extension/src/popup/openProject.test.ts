// @vitest-environment node
/**
 * The toolbar menu's projects to open (./openProject.ts, popup-open-project §4.1–§4.2, D103): an open project's tab and
 * window brought forward and nothing else; a project not open opened as «Reopen project» opens it — its page where its
 * setting and the tab say, the one-shot ask written before the page comes forward; the tab the menu was opened on left
 * alone; the rows; the setting read; and Chrome's side of it over a fake Chrome.
 */
import {
  OPEN_PROJECT_ITEM,
  POPUP_OPEN_PROJECT_ROWS,
  chromeOpenProjectDeps,
  openProjectFromMenu,
  openProjectIcons,
  openProjectItems,
  projectOwnWindowOf,
} from './openProject';
import { projectMarkIconPath, projectMarkOf } from '@src/projects/projectMark';
import { memoryProjectMarks } from '@src/projects/projectMarks';
import { PROJECT_REOPEN_KEY, projectReopenAskVerdict } from '@src/projects/projectReopenAsk';
import { APP_PAGE } from '@src/shared/pages';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OpenProjectDeps, OpenProjectMade } from './openProject';
import type { FromTab } from '@src/shared/pages';

const P = 'e_proj000001';
const FROM: FromTab = { id: 31, windowId: 2, index: 4, incognito: false };
const PAGE = `chrome-extension://test/${APP_PAGE}`;

const fake = (over: Partial<OpenProjectDeps> = {}) => {
  const did: string[] = [];
  const deps: OpenProjectDeps = {
    current: vi.fn(async () => FROM),
    find: vi.fn(async () => null),
    focus: vi.fn(async place => void did.push(`focus ${place.tabId}`)),
    blank: vi.fn(async () => false),
    ownWindow: vi.fn(async () => false),
    make: vi.fn(async (hash: string, where: string): Promise<OpenProjectMade> => {
      did.push(`make ${where} ${hash}`);
      return { tabId: 99, windowId: where === 'window' ? 7 : 2 };
    }),
    show: vi.fn(async (_hash: string, where: string) => void did.push(`show ${where}`)),
    ask: { write: vi.fn(async ask => void did.push(`ask ${ask.project} ${ask.tab} ${ask.at}`)) },
    now: () => 1000,
    ...over,
  };
  return { deps, did };
};

describe('choosing a project in the menu', () => {
  it('open: its tab and window come forward — nothing is made, asked or shown, the tab the menu was on is not read', async () => {
    const { deps, did } = fake({ find: vi.fn(async () => ({ tabId: 12, windowId: 3 })) });
    expect(await openProjectFromMenu(P, deps)).toBe('forward');
    expect(deps.find).toHaveBeenCalledWith(P);
    expect(did).toEqual(['focus 12']);
    expect(deps.current).not.toHaveBeenCalled();
    expect(deps.make).not.toHaveBeenCalled();
  });

  it('not open: a new tab right of it, the ask written for that tab before it comes forward', async () => {
    const { deps, did } = fake();
    expect(await openProjectFromMenu(P, deps)).toBe('tab');
    expect(did).toEqual([`make tab #/projects/${P}`, `ask ${P} 99 1000`, 'show tab']);
    expect(deps.make).toHaveBeenCalledWith(`#/projects/${P}`, 'tab', FROM);
    expect(deps.ask.write).toHaveBeenCalledWith({ version: 1, project: P, tab: 99, at: 1000 });
  });

  it('our blank new tab hosts the page; «Own window» opens a new window, blank tab or not', async () => {
    const blank = fake({ blank: vi.fn(async () => true) });
    expect(await openProjectFromMenu(P, blank.deps)).toBe('here');
    expect(blank.did).toEqual([`make here #/projects/${P}`, `ask ${P} 99 1000`, 'show here']);
    const own = fake({ blank: vi.fn(async () => true), ownWindow: vi.fn(async () => true) });
    expect(await openProjectFromMenu(P, own.deps)).toBe('window');
    expect(own.did).toEqual([`make window #/projects/${P}`, `ask ${P} 99 1000`, 'show window']);
    expect(own.deps.ownWindow).toHaveBeenCalledWith(P);
  });

  it('what cannot be read counts as not said: not found, no own window, not blank', async () => {
    const { deps } = fake({
      find: vi.fn(() => Promise.reject(new Error('gone'))),
      ownWindow: vi.fn(() => Promise.reject(new Error('storage'))),
      blank: vi.fn(() => Promise.reject(new Error('contexts'))),
    });
    expect(await openProjectFromMenu(P, deps)).toBe('tab');
  });

  it('Chrome refusing: failed, never a rejection — no tab, nothing made; nothing made, nothing asked or shown', async () => {
    const none = fake({ current: vi.fn(async () => null) });
    expect(await openProjectFromMenu(P, none.deps)).toBe('failed');
    expect(none.deps.make).not.toHaveBeenCalled();
    const refused = fake({ make: vi.fn(async () => null) });
    expect(await openProjectFromMenu(P, refused.deps)).toBe('failed');
    expect(refused.deps.ask.write).not.toHaveBeenCalled();
    expect(refused.deps.show).not.toHaveBeenCalled();
    const throwing = fake({
      find: vi.fn(async () => ({ tabId: 12, windowId: 3 })),
      focus: vi.fn(() => Promise.reject(new Error('No tab with id: 12'))),
    });
    expect(await openProjectFromMenu(P, throwing.deps)).toBe('failed');
    const unshown = fake({ show: vi.fn(() => Promise.reject(new Error('No window'))) });
    expect(await openProjectFromMenu(P, unshown.deps)).toBe('failed');
  });
});

describe('the rows', () => {
  const projects = Array.from({ length: 7 }, (_, n) => ({ id: `e_proj00000${n + 1}`, name: `project ${n + 1}` }));

  it('the first five of the list’s order, each its mark and its name; a choice opens that project', async () => {
    const open = vi.fn(async () => undefined);
    const icons = new Map(projects.map(p => [p.id, `/project-marks/blue/${p.id}.svg`] as const));
    const rows = openProjectItems(projects, icons, open);
    expect(POPUP_OPEN_PROJECT_ROWS).toBe(5);
    expect(rows.map(r => [r.id, r.title, r.icon, r.keepsOpen, r.opens, r.disabled])).toEqual(
      projects
        .slice(0, 5)
        .map(p => [OPEN_PROJECT_ITEM + p.id, p.name, icons.get(p.id), undefined, undefined, undefined]),
    );
    await rows[2]!.open({} as never);
    expect(open).toHaveBeenCalledWith(projects[2]!.id);
    // A name with control characters is shown as symbols; a row without a picture has no icon.
    const [odd] = openProjectItems([{ id: P, name: 'tab\there' }], new Map(), open);
    expect([odd!.title, 'icon' in odd!]).toEqual(['tab␉here', false]);
    expect(openProjectItems([], new Map(), open)).toEqual([]);
  });

  it('the marks: the chosen one, else the one made from the id and the name; a store that fails — made ones', async () => {
    const marks = memoryProjectMarks([[projects[1]!.id, { colour: 'green', letter: 'Q' }]]);
    const getMany = vi.spyOn(marks, 'getMany');
    const icons = await openProjectIcons(projects, marks);
    expect(getMany).toHaveBeenCalledWith(projects.slice(0, 5).map(p => p.id));
    expect([...icons.keys()]).toEqual(projects.slice(0, 5).map(p => p.id));
    expect(icons.get(projects[0]!.id)).toBe(projectMarkIconPath(projectMarkOf(projects[0]!)));
    expect(icons.get(projects[1]!.id)).toBe(
      projectMarkIconPath(projectMarkOf(projects[1]!, { colour: 'green', letter: 'Q' })),
    );
    const failing = await openProjectIcons(projects, { getMany: () => Promise.reject(new Error('storage')) });
    expect(failing.get(projects[1]!.id)).toBe(projectMarkIconPath(projectMarkOf(projects[1]!)));
  });
});

describe('«Own window», as the project and the section say', () => {
  const area = (kept: Record<string, unknown>) => ({ get: vi.fn(async () => kept) });
  const own = `projects.settings.${P}`;

  it('the project’s word over the section’s, the section’s over the built-in (off)', async () => {
    expect(await projectOwnWindowOf(area({}), P)).toBe(false);
    expect(await projectOwnWindowOf(area({ [own]: { version: 1, ownWindow: 'on' } }), P)).toBe(true);
    expect(await projectOwnWindowOf(area({ 'projects.defaults': { version: 1, ownWindow: true } }), P)).toBe(true);
    expect(
      await projectOwnWindowOf(
        area({ [own]: { version: 1, ownWindow: 'off' }, 'projects.defaults': { version: 1, ownWindow: true } }),
        P,
      ),
    ).toBe(false);
    // Another version is nothing said.
    expect(await projectOwnWindowOf(area({ [own]: { version: 2, ownWindow: 'on' } }), P)).toBe(false);
    // Not a project's id: nothing read.
    const untouched = area({});
    expect(await projectOwnWindowOf(untouched, 'nonsense')).toBe(false);
    expect(untouched.get).not.toHaveBeenCalled();
  });
});

describe('Chrome’s side', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const chromeOf = (
    contexts: Partial<chrome.runtime.ExtensionContext>[] = [],
    tabs: Record<number, Partial<chrome.tabs.Tab>> = {},
    session: Record<string, unknown> = {},
  ) => {
    const calls: string[] = [];
    const api = {
      runtime: {
        getURL: (path: string) => `chrome-extension://test/${path.replace(/^\//, '')}`,
        getContexts: vi.fn(async () => contexts),
      },
      tabs: {
        query: vi.fn(async () => [{ id: 31, windowId: 2, index: 4, incognito: false, url: 'https://secret.example/' }]),
        get: vi.fn(async (id: number) => ({ id, lastAccessed: 0, ...tabs[id] })),
        create: vi.fn(async (props: chrome.tabs.CreateProperties) => {
          calls.push(`tabs.create ${JSON.stringify(props)}`);
          return { id: 99, windowId: props.windowId ?? 5 };
        }),
        update: vi.fn(async (id: number, props: chrome.tabs.UpdateProperties) => {
          calls.push(`tabs.update ${id} ${JSON.stringify(props)}`);
          return {};
        }),
      },
      windows: {
        get: vi.fn(async (id: number) => ({ id, type: 'normal', incognito: false })),
        create: vi.fn(async (props: chrome.windows.CreateData) => {
          calls.push(`windows.create ${JSON.stringify(props)}`);
          return { id: 7, tabs: [{ id: 98 }] };
        }),
        update: vi.fn(async (id: number, props: chrome.windows.UpdateInfo) => {
          calls.push(`windows.update ${id} ${JSON.stringify(props)}`);
          return {};
        }),
      },
      storage: {
        local: { get: vi.fn(async () => ({})) },
        session: {
          set: vi.fn(async (items: Record<string, unknown>) => {
            calls.push(`session.set ${Object.keys(items).join()}`);
            Object.assign(session, items);
          }),
          get: vi.fn(async () => session),
          remove: vi.fn(async () => undefined),
        },
        onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
      },
    };
    vi.stubGlobal('chrome', api);
    return { api, calls, session };
  };

  it('the tab the menu was on: only its id, window, place and incognito', async () => {
    chromeOf();
    expect(await chromeOpenProjectDeps().current()).toEqual(FROM);
  });

  it('an open project: our tab at its page in a normal window, the last used; its tab first, then its window', async () => {
    const { calls } = chromeOf(
      [
        { tabId: 11, windowId: 3, documentUrl: `${PAGE}#/projects/${P}`, incognito: false },
        { tabId: 12, windowId: 4, documentUrl: `${PAGE}#/projects/${P}/links`, incognito: false },
        { tabId: 13, windowId: 4, documentUrl: `${PAGE}#/projects/e_other00001`, incognito: false },
      ],
      { 11: { lastAccessed: 5 }, 12: { lastAccessed: 9 }, 13: { lastAccessed: 20 } },
    );
    const deps = chromeOpenProjectDeps();
    expect(await openProjectFromMenu(P, deps)).toBe('forward');
    expect(calls).toEqual(['tabs.update 12 {"active":true}', 'windows.update 4 {"focused":true}']);
  });

  it('a new tab: made right of the tab, not active; the ask; then it becomes active — no window brought forward', async () => {
    const { calls, session } = chromeOf();
    expect(await openProjectFromMenu(P, chromeOpenProjectDeps())).toBe('tab');
    expect(calls).toEqual([
      `tabs.create {"url":"${PAGE}#/projects/${P}","active":false,"windowId":2,"index":5}`,
      `session.set ${PROJECT_REOPEN_KEY}`,
      'tabs.update 99 {"active":true}',
    ]);
    expect(session[PROJECT_REOPEN_KEY]).toMatchObject({ version: 1, project: P, tab: 99 });
    // The project's page in that tab takes it, as it takes the switcher's.
    expect(projectReopenAskVerdict(session[PROJECT_REOPEN_KEY], 99, P, Date.now())).toBe('take');
    expect(JSON.stringify(calls)).not.toContain('secret.example');
  });

  it('from incognito: a tab in Chrome’s choice of regular window, then that window comes forward', async () => {
    const { api, calls } = chromeOf();
    api.tabs.query.mockResolvedValueOnce([
      { id: 31, windowId: 2, index: 4, incognito: true, url: 'https://x.example/' },
    ]);
    expect(await openProjectFromMenu(P, chromeOpenProjectDeps())).toBe('tab');
    expect(calls).toEqual([
      `tabs.create {"url":"${PAGE}#/projects/${P}","active":false}`,
      `session.set ${PROJECT_REOPEN_KEY}`,
      'tabs.update 99 {"active":true}',
      'windows.update 5 {"focused":true}',
    ]);
  });

  it('our blank new tab: it goes to the page itself, after the ask; nothing new opens', async () => {
    const { calls } = chromeOf([{ tabId: 31, windowId: 2, documentUrl: PAGE, incognito: false }]);
    expect(await openProjectFromMenu(P, chromeOpenProjectDeps())).toBe('here');
    expect(calls).toEqual([`session.set ${PROJECT_REOPEN_KEY}`, `tabs.update 31 {"url":"${PAGE}#/projects/${P}"}`]);
  });

  it('«Own window»: a new normal window, not focused; the ask for its tab; then the window forward', async () => {
    const { api, calls, session } = chromeOf();
    api.storage.local.get.mockResolvedValueOnce({ [`projects.settings.${P}`]: { version: 1, ownWindow: 'on' } });
    expect(await openProjectFromMenu(P, chromeOpenProjectDeps())).toBe('window');
    expect(calls).toEqual([
      `windows.create {"url":"${PAGE}#/projects/${P}","type":"normal","focused":false}`,
      `session.set ${PROJECT_REOPEN_KEY}`,
      'windows.update 7 {"focused":true}',
    ]);
    expect(session[PROJECT_REOPEN_KEY]).toMatchObject({ project: P, tab: 98 });
  });
});
