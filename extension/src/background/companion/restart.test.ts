/**
 * The extension started again for the companion's port (./restart.ts): what is written before the restart, what the
 * next start opens again and where, and that a restart that did not help is never repeated.
 */
import { REOPEN_WITHIN_MS, RESTART_FAILED_KEY, RESTART_KEY, createExtensionRestart, withOnboarding } from './restart';
import { describe, expect, it, vi } from 'vitest';
import type { KnownTab } from '../tabs/registry';
import type { ExtensionRestartDeps, RestartRecord } from './restart';

const ORIGIN = 'chrome-extension://abc/';
const APP = `${ORIGIN}src/app/index.html`;

const memoryArea = (initial: Record<string, unknown> = {}) => {
  const items: Record<string, unknown> = { ...initial };
  return {
    items,
    get: async (key: string) => (key in items ? { [key]: items[key] } : {}),
    set: async (more: Record<string, unknown>) => void Object.assign(items, JSON.parse(JSON.stringify(more))),
    remove: async (key: string) => void delete items[key],
  };
};

const known = (tab: Partial<KnownTab> & { tabId: number }): KnownTab => ({
  windowId: 1,
  hash: '',
  visible: false,
  activeAt: 0,
  attachedAt: 0,
  projectTabGroup: null,
  ...tab,
});

const setup = (
  options: {
    tabs?: Awaited<ReturnType<ExtensionRestartDeps['tabs']['query']>>;
    registry?: KnownTab[];
    last?: number;
    local?: Record<string, unknown>;
    session?: Record<string, unknown>;
    usable?: boolean;
    held?: boolean;
    alive?: number[];
    windows?: number[];
  } = {},
) => {
  const local = memoryArea(options.local);
  const session = memoryArea(options.session);
  const alive = new Set(options.alive ?? []);
  const windows = new Set(options.windows ?? [1, 2]);
  let nextId = 100;
  const calls: string[] = [];
  const deps: ExtensionRestartDeps = {
    runtime: { reload: vi.fn(() => void calls.push('reload')), getURL: path => `${ORIGIN}${path}` },
    tabs: {
      query: async () => options.tabs ?? [],
      create: async ({ url, windowId, index, pinned }) => {
        if (windowId === undefined || !windows.has(windowId)) throw new Error('No window with id');
        calls.push(`create ${url} in ${windowId} at ${index}${pinned ? ' pinned' : ''}`);
        return { id: nextId++, windowId };
      },
      update: async (tabId, { url, active }) => {
        if (!alive.has(tabId) && url !== undefined) throw new Error('No tab with id');
        calls.push(url !== undefined ? `update ${tabId} to ${url}` : `activate ${tabId}${active ? '' : '?'}`);
        return {};
      },
    },
    windows: {
      create: async ({ url }) => {
        const id = nextId++;
        windows.add(id);
        calls.push(`window ${id} with ${url}`);
        return { id, tabs: [{ id: nextId++ }] };
      },
      update: async windowId => void calls.push(`focus window ${windowId}`),
    },
    local,
    session,
    registry: {
      tabs: () => options.registry ?? [],
      lastActive: () => (options.last === undefined ? null : known({ tabId: options.last })),
    },
    usable: () => options.usable ?? true,
    held: async () => options.held ?? true,
    now: () => 1_000_000,
    sleep: vi.fn(async () => undefined),
  };
  return { deps, local, session, calls, restart: createExtensionRestart(deps) };
};

describe('the restart for the companion’s port', () => {
  it('writes the pages of ours down — a New Tab page by the register, the onboarding’s page with its flag, the one used last — after the pause, then reloads', async () => {
    const { restart, local, calls, deps } = setup({
      tabs: [
        { id: 7, url: `${APP}?options#/settings/projects`, windowId: 1, index: 2, pinned: false, active: true },
        { id: 8, url: undefined, windowId: 1, index: 3, pinned: false, active: false },
        { id: 9, url: 'https://example.com/', windowId: 2, index: 0, pinned: true, active: true },
        { id: 10, url: `${ORIGIN}src/viewer/index.html#x`, windowId: 2, index: 1, pinned: true, active: false },
        { id: 11, url: undefined, windowId: 2, index: 2, pinned: false, active: false },
      ],
      registry: [
        known({ tabId: 7, hash: '#/settings/projects', onboarding: 'settings' }),
        known({ tabId: 8, hash: '#/projects/p_abcdefgh23' }),
      ],
      last: 8,
    });
    expect(await restart.restart()).toBe(true);
    expect(deps.sleep).toHaveBeenCalledWith(1_200);
    expect(calls).toEqual(['reload']);
    expect(local.items[RESTART_KEY]).toEqual({
      at: 1_000_000,
      focus: 8,
      tabs: [
        {
          tabId: 7,
          url: `${APP}?options&companion-onboarding=settings#/settings/projects`,
          windowId: 1,
          index: 2,
          pinned: false,
        },
        { tabId: 8, url: `${APP}#/projects/p_abcdefgh23`, windowId: 1, index: 3, pinned: false },
        { tabId: 10, url: `${ORIGIN}src/viewer/index.html#x`, windowId: 2, index: 1, pinned: true },
      ],
    } satisfies RestartRecord);
  });

  it('the next start sends a tab still there back, opens the others where they were (a new window for a window gone), the used one in front, and forgets the record', async () => {
    const record: RestartRecord = {
      at: 1_000_000 - 3_000,
      focus: 7,
      tabs: [
        { tabId: 10, url: `${ORIGIN}src/viewer/index.html#x`, windowId: 2, index: 1, pinned: true },
        { tabId: 8, url: `${APP}#/projects`, windowId: 1, index: 3, pinned: false },
        { tabId: 7, url: `${APP}#/settings/projects`, windowId: 1, index: 2, pinned: false },
        { tabId: 12, url: `${APP}#/terminal`, windowId: 5, index: 0, pinned: false },
        { tabId: 13, url: `${APP}#/start`, windowId: 5, index: 1, pinned: false },
      ],
    };
    const { restart, local, calls } = setup({ local: { [RESTART_KEY]: record }, alive: [8], windows: [1, 2] });
    await restart.reopen();
    expect(calls).toEqual([
      `create ${APP}#/settings/projects in 1 at 2`,
      `update 8 to ${APP}#/projects`,
      `create ${ORIGIN}src/viewer/index.html#x in 2 at 1 pinned`,
      `window 102 with ${APP}#/terminal`,
      `create ${APP}#/start in 102 at 1`,
      'activate 100',
      'focus window 1',
    ]);
    expect(local.items[RESTART_KEY]).toBeUndefined();
  });

  it('a start after a restart still without the port’s function (Chrome holds the permission): noted, and no second restart — «restart Chrome»', async () => {
    const record: RestartRecord = { at: 1_000_000 - 2_000, focus: null, tabs: [] };
    const { restart, session, calls } = setup({ local: { [RESTART_KEY]: record }, usable: false, held: true });
    await restart.reopen();
    expect(session.items[RESTART_FAILED_KEY]).toBe(1_000_000);
    expect(await restart.restart()).toBe(false);
    expect(calls).not.toContain('reload');
  });

  it('noted in this browser session before (the worker slept since): no restart', async () => {
    const { restart, calls } = setup({ session: { [RESTART_FAILED_KEY]: 5 } });
    expect(await restart.restart()).toBe(false);
    expect(calls).toEqual([]);
  });

  it('a start after a restart that helped notes nothing; a later grant may restart again', async () => {
    const record: RestartRecord = { at: 1_000_000 - 2_000, focus: null, tabs: [] };
    const { restart, session } = setup({ local: { [RESTART_KEY]: record }, usable: true });
    await restart.reopen();
    expect(session.items[RESTART_FAILED_KEY]).toBeUndefined();
    expect(await restart.restart()).toBe(true);
  });

  it('a record too old, from the future or of another origin opens nothing and goes', async () => {
    for (const record of [
      { at: 1_000_000 - REOPEN_WITHIN_MS - 1, focus: null, tabs: [{ tabId: 1, url: APP, windowId: 1, index: 0 }] },
      { at: 1_000_000 + 10, focus: null, tabs: [{ tabId: 1, url: APP, windowId: 1, index: 0 }] },
      { at: 1_000_000, focus: 1, tabs: [{ tabId: 1, url: 'https://example.com/', windowId: 1, index: 0 }] },
      'nonsense',
    ]) {
      const { restart, local, calls } = setup({ local: { [RESTART_KEY]: record } });
      await restart.reopen();
      expect(calls).toEqual([]);
      expect(local.items[RESTART_KEY]).toBeUndefined();
    }
  });

  it('a record that cannot be written: no restart', async () => {
    const { restart, deps } = setup();
    deps.local.set = () => Promise.reject(new Error('quota'));
    expect(await restart.restart()).toBe(false);
    expect(deps.runtime.reload).not.toHaveBeenCalled();
  });
});

describe('the onboarding’s flag in a reopened address', () => {
  it('goes before the hash, beside the query there is', () => {
    expect(withOnboarding(`${APP}#/projects`, 'projects')).toBe(`${APP}?companion-onboarding=projects#/projects`);
    expect(withOnboarding(`${APP}?bare`, 'settings')).toBe(`${APP}?bare&companion-onboarding=settings`);
  });
});
