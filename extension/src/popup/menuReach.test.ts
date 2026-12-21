/**
 * Which projects the toolbar menu leaves out by the worker's word on the companion (./menuReach.ts,
 * projects-offline-hide), over the storage areas in memory: no word — none; lost — the ones with nothing but the
 * companion's folders and nothing of their own (a mark is not), never a stand-in's; connected — the ones whose folders
 * the whole list names none of; «Companion not connected» only while lost with something left out, opening Settings →
 * Projects & Companion.
 */
import { COMPANION_NOT_CONNECTED_ITEM, NO_REACH, companionNotConnectedItem, readMenuReach } from './menuReach';
import { POPUP_TEXT } from './text';
import { COMPANION_REACH_KEY, STAND_IN_FOLDERS_KEY } from '@src/projects/companionReach';
import { describe, expect, it, vi } from 'vitest';
import type { MenuApi } from './items';

const REGISTRY = 'projects.entities';

type Area = Pick<chrome.storage.StorageArea, 'get'>;

const area = (rows: Record<string, unknown>): Area =>
  ({
    get: vi.fn((keys: string | string[]) =>
      Promise.resolve(
        Object.fromEntries((Array.isArray(keys) ? keys : [keys]).flatMap(k => (k in rows ? [[k, rows[k]]] : []))),
      ),
    ),
  }) as unknown as Area;

const entity = (id: string, folders: string[], over: Record<string, unknown> = {}) => ({
  id,
  name: id,
  named: false,
  made: 'companion',
  created: 1,
  folders: folders.map(f => ({ id: f })),
  ...over,
});

const registry = {
  version: 1,
  detached: [],
  aliases: {},
  projects: [
    entity('p_abcdefgh23', ['p_abcdefgh23']),
    entity('p_hostile001', ['p_hostile001']),
    entity('p_linked0001', ['p_linked0001']),
    entity('p_settings01', ['p_settings01']),
    entity('p_named00001', ['p_named00001'], { named: true }),
    entity('e_madehere01', ['p_madehere02'], { made: 'page' }),
    entity('e_nofolder01', []),
    entity('p_demo0ledgr', ['p_demo0ledgr']),
  ],
};

const local = (extra: Record<string, unknown> = {}) =>
  area({
    [REGISTRY]: registry,
    [STAND_IN_FOLDERS_KEY]: { version: 1, folders: ['p_demo0ledgr'] },
    'projects.mark.p_hostile001': { version: 1, colour: 'green' },
    'projects.links.p_linked0001': {
      version: 1,
      links: [{ id: 'l_aaaaaaaaaa', name: 'Docs', url: 'https://docs.example.com/' }],
    },
    'projects.settings.p_settings01': { version: 1, ownWindow: 'on' },
    ...extra,
  });

const word = (reach: unknown) => area({ [COMPANION_REACH_KEY]: reach });

describe('the projects the menu leaves out', () => {
  it('no word yet, or no session area: none', async () => {
    expect(await readMenuReach({ local: local(), session: area({}) }, REGISTRY)).toEqual(NO_REACH);
    expect(await readMenuReach({ local: local() }, REGISTRY)).toEqual(NO_REACH);
    expect(await readMenuReach({ local: local(), session: word({ version: 9 }) }, REGISTRY)).toEqual(NO_REACH);
  });

  it('lost: the ones with nothing but the companion’s folders and nothing of their own; a mark is not', async () => {
    const now = await readMenuReach(
      { local: local(), session: word({ version: 1, connected: false, folders: null }) },
      REGISTRY,
    );
    expect(now.reach).toEqual({ connected: false, folders: null });
    expect([...now.hidden].sort()).toEqual(['p_abcdefgh23', 'p_hostile001']);
  });

  it('no stand-in record: every folder is the companion’s', async () => {
    const now = await readMenuReach(
      {
        local: local({ [STAND_IN_FOLDERS_KEY]: undefined }),
        session: word({ version: 1, connected: false, folders: null }),
      },
      REGISTRY,
    );
    expect([...now.hidden].sort()).toEqual(['p_abcdefgh23', 'p_demo0ledgr', 'p_hostile001']);
  });

  it('connected: the ones whose folders the whole list names none of; without the whole list none', async () => {
    const listed = await readMenuReach(
      { local: local(), session: word({ version: 1, connected: true, folders: ['p_abcdefgh23'] }) },
      REGISTRY,
    );
    expect([...listed.hidden]).toEqual(['p_hostile001']);
    const unknown = await readMenuReach(
      { local: local(), session: word({ version: 1, connected: true, folders: null }) },
      REGISTRY,
    );
    expect([...unknown.hidden]).toEqual([]);
  });

  it('a registry it cannot read, a storage that refuses: nothing left out', async () => {
    const lost = word({ version: 1, connected: false, folders: null });
    expect(
      (await readMenuReach({ local: area({ [REGISTRY]: { version: 7, projects: [] } }), session: lost }, REGISTRY))
        .hidden.size,
    ).toBe(0);
    const refusing = { get: () => Promise.reject(new Error('no')) } as unknown as Area;
    expect(await readMenuReach({ local: refusing, session: refusing }, REGISTRY)).toEqual(NO_REACH);
  });
});

describe('«Companion not connected»', () => {
  const lost = { connected: false, folders: null };

  it('only while lost with something left out; it opens Settings → Projects & Companion', async () => {
    expect(companionNotConnectedItem(NO_REACH)).toBeNull();
    expect(companionNotConnectedItem({ reach: lost, hidden: new Set() })).toBeNull();
    expect(companionNotConnectedItem({ reach: { connected: true, folders: [] }, hidden: new Set(['x']) })).toBeNull();
    const item = companionNotConnectedItem({ reach: lost, hidden: new Set(['p_abcdefgh23']) })!;
    expect(item.id).toBe(COMPANION_NOT_CONNECTED_ITEM);
    expect(item.title).toBe(POPUP_TEXT.companionNotConnected);
    expect(item.opens).toEqual({ route: '#/settings/projects' });
    const opener = { open: vi.fn(() => Promise.resolve()) };
    const api = {
      tabs: { query: vi.fn(() => Promise.resolve([{ id: 3, index: 1, windowId: 2, incognito: false }])) },
      opener,
    } as unknown as MenuApi;
    await item.open(api);
    expect(opener.open).toHaveBeenCalledWith(api, '#/settings/projects', expect.objectContaining({ id: 3 }));
  });
});
