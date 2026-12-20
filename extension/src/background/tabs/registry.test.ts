/**
 * The register of our tabs (./registry.ts, D63): a page's port with its tab and window, what the page says, Chrome's
 * events with no permission — which tab is the last active one, and a tab sent to an address. The ports are in memory,
 * the clock the test's.
 */
import { createTabRegistry } from './registry';
import { describe, expect, it } from 'vitest';
import type { TabPort } from '@src/shared/tabWire';

/** The worker's end of a tab's port, as Chrome hands it over: the page's messages in, its orders out. */
const portOf = (tab?: { id?: number; windowId?: number }) => {
  const message = new Set<(m: unknown) => void>();
  const gone = new Set<() => void>();
  const orders: unknown[] = [];
  let open = true;
  const port: TabPort = {
    postMessage(m) {
      if (!open) throw new Error('Attempting to use a disconnected port object');
      orders.push(m);
    },
    disconnect: () => void (open = false),
    onMessage: { addListener: l => void message.add(l) },
    onDisconnect: { addListener: l => void gone.add(l) },
    ...(tab && { sender: { tab } }),
  };
  return {
    port,
    orders,
    say: (m: unknown) => message.forEach(l => l(m)),
    close() {
      open = false;
      gone.forEach(l => l());
    },
  };
};

const where = (hash: string, visible: boolean, focusedAt: number) => ({ t: 'where', hash, visible, focusedAt });

const setup = () => {
  const clock = { now: 1_000 };
  const registry = createTabRegistry({ now: () => clock.now });
  const tab = (id: number, windowId: number) => {
    const made = portOf({ id, windowId });
    registry.attach(made.port);
    return made;
  };
  return { clock, registry, tab };
};

describe('the register of our tabs', () => {
  it('a page attaches with its tab and window, and says where it is', () => {
    const { registry, tab } = setup();
    tab(7, 1).say(where('#/projects', true, 900));
    expect(registry.tabs()).toEqual([
      {
        tabId: 7,
        windowId: 1,
        hash: '#/projects',
        visible: true,
        activeAt: 900,
        attachedAt: 1_000,
        projectTabGroup: null,
      },
    ]);
  });

  it('a port from no tab (the menu) and nonsense from a page are not kept', () => {
    const { registry, tab } = setup();
    registry.attach(portOf().port);
    registry.attach(portOf({ windowId: 1 }).port);
    expect(registry.tabs()).toEqual([]);
    const t = tab(3, 1);
    t.say('where');
    t.say({ t: 'elsewhere', hash: '#/x' });
    t.say(where('#/start', false, Number.NaN));
    expect(registry.tabs()[0]).toMatchObject({ hash: '#/start', activeAt: 0 });
  });

  it('the last active: the page’s own focus, or Chrome’s activation of the tab — whichever is later', () => {
    const { clock, registry, tab } = setup();
    tab(1, 1).say(where('#/start', false, 500));
    tab(2, 1).say(where('#/projects', true, 800));
    expect(registry.lastActive()?.tabId).toBe(2);
    clock.now = 2_000;
    registry.activated(1, 1);
    expect(registry.lastActive()).toMatchObject({ tabId: 1, activeAt: 2_000 });
    // Another site's tab active in the window: nothing of ours is used.
    clock.now = 3_000;
    registry.activated(99, 1);
    expect(registry.lastActive()).toMatchObject({ tabId: 1, activeAt: 2_000 });
  });

  it('a window that comes to the front makes its active tab of ours the last active; none when another tab is active there', () => {
    const { clock, registry, tab } = setup();
    tab(1, 1).say(where('#/start', true, 100));
    tab(2, 2).say(where('#/tools', true, 200));
    registry.activated(1, 1);
    registry.activated(50, 2);
    clock.now = 5_000;
    registry.focused(2);
    expect(registry.lastActive()?.tabId).toBe(1);
    registry.focused(1);
    expect(registry.lastActive()).toMatchObject({ tabId: 1, activeAt: 5_000 });
    // Chrome lost the focus (or a Linux window manager says so before a switch): nothing changes.
    clock.now = 6_000;
    registry.focused(-1);
    expect(registry.lastActive()).toMatchObject({ tabId: 1, activeAt: 5_000 });
  });

  it('a window brought forward before Chrome said which tab is active there (the worker just started): the tab that is seen', () => {
    const { clock, registry, tab } = setup();
    tab(1, 1).say(where('#/start', false, 0));
    tab(2, 1).say(where('#/projects', true, 0));
    tab(3, 2).say(where('#/tools', true, 300));
    clock.now = 4_000;
    registry.focused(1);
    expect(registry.lastActive()).toMatchObject({ tabId: 2, activeAt: 4_000 });
  });

  it('a tab moved to another window follows it; a tab activated before its page attached is active at once', () => {
    const { clock, registry, tab } = setup();
    tab(1, 1).say(where('#/start', true, 100));
    registry.moved(1, 9);
    expect(registry.tabs()[0]!.windowId).toBe(9);
    clock.now = 2_000;
    registry.activated(4, 9);
    tab(4, 9).say(where('', true, 0));
    expect(registry.lastActive()).toMatchObject({ tabId: 4, activeAt: 2_000 });
  });

  it('ties: a tab that is seen, then the one attached last; none open: null', () => {
    const { clock, registry, tab } = setup();
    expect(registry.lastActive()).toBeNull();
    tab(1, 1).say(where('#/start', false, 0));
    clock.now = 1_500;
    tab(2, 2).say(where('#/start', false, 0));
    expect(registry.lastActive()?.tabId).toBe(2);
    tab(3, 3).say(where('#/start', true, 0));
    clock.now = 1_800;
    tab(4, 4).say(where('#/start', false, 0));
    expect(registry.lastActive()?.tabId).toBe(3);
  });

  it('a page never says a focus later than the worker’s clock', () => {
    const { registry, tab } = setup();
    tab(1, 1).say(where('#/start', true, 99_999_999));
    expect(registry.lastActive()?.activeAt).toBe(1_000);
  });

  it('a closed port forgets the tab; the same tab attached again is a new page', () => {
    const { registry, tab } = setup();
    const first = tab(5, 1);
    first.say(where('#/projects', true, 700));
    const again = tab(5, 1);
    first.close();
    expect(registry.tabs()).toHaveLength(1);
    again.close();
    expect(registry.tabs()).toEqual([]);
    expect(registry.lastActive()).toBeNull();
  });

  it('a tab is sent to a Projects address only; not one of ours, or a closed port: false', () => {
    const { registry, tab } = setup();
    const t = tab(5, 1);
    expect(registry.show(5, '#/projects/open/0123456789abcdef0123456789abcdef')).toBe(true);
    expect(registry.show(5, '#/projects/scratches/s_abcdefgh23')).toBe(true);
    expect(t.orders).toEqual([
      { t: 'go', hash: '#/projects/open/0123456789abcdef0123456789abcdef' },
      { t: 'go', hash: '#/projects/scratches/s_abcdefgh23' },
    ]);
    expect(registry.show(5, 'javascript:alert(1)')).toBe(false);
    expect(registry.show(5, '#/settings/general')).toBe(false);
    expect(registry.show(6, '#/projects')).toBe(false);
    t.port.disconnect();
    expect(registry.show(5, '#/projects')).toBe(false);
  });

  it('a tab’s record of its project’s group is kept from its «where»; a bad id is none', () => {
    const { registry, tab } = setup();
    const t = tab(4, 1);
    t.say({ ...where('#/projects/p_abcdefgh23', true, 0), projectTabGroup: 'p_abcdefgh23' });
    expect(registry.tabs()[0]!.projectTabGroup).toBe('p_abcdefgh23');
    t.say({ ...where('#/projects/p_abcdefgh23', true, 0), projectTabGroup: '<b>p_x</b>' });
    expect(registry.tabs()[0]!.projectTabGroup).toBeNull();
    t.say({ ...where('#/projects/p_abcdefgh23', true, 0), projectTabGroup: 'p_hostile001' });
    t.say(where('#/projects/p_abcdefgh23', true, 0));
    expect(registry.tabs()[0]!.projectTabGroup).toBeNull();
  });

  it('the companion’s onboarding open on a page is kept from its «where» (for a restart for the port); gone, or nonsense, is none', () => {
    const { registry, tab } = setup();
    const t = tab(4, 1);
    t.say({ ...where('#/settings/projects', true, 0), onboarding: 'settings' });
    expect(registry.tabs()[0]!.onboarding).toBe('settings');
    t.say({ ...where('#/settings/projects', true, 0), onboarding: '<b>x</b>' });
    expect(registry.tabs()[0]).not.toHaveProperty('onboarding');
    t.say({ ...where('#/settings/projects', true, 0), onboarding: 'projects' });
    t.say(where('#/settings/projects', true, 0));
    expect(registry.tabs()[0]).not.toHaveProperty('onboarding');
  });

  it('a watcher hears each «where» with what was before; the first one with nothing', () => {
    const { registry, tab } = setup();
    const heard: [string, string | null][] = [];
    const undo = registry.watch((now, before) => heard.push([now.hash, before?.hash ?? null]));
    const t = tab(4, 1);
    t.say(where('#/projects/p_abcdefgh23', true, 0));
    t.say(where('#/projects/p_abcdefgh23/a.txt', true, 0));
    // The same tab's page attached again (the worker slept): its first «where» again.
    const again = tab(4, 1);
    again.say(where('#/projects/p_abcdefgh23/a.txt', true, 0));
    undo();
    again.say(where('#/projects', true, 0));
    expect(heard).toEqual([
      ['#/projects/p_abcdefgh23', null],
      ['#/projects/p_abcdefgh23/a.txt', '#/projects/p_abcdefgh23'],
      ['#/projects/p_abcdefgh23/a.txt', null],
    ]);
  });

  it('the tab is told it was given its group, and the register knows it at once; a closed port says no', () => {
    const { registry, tab } = setup();
    const t = tab(4, 1);
    t.say(where('#/projects/p_abcdefgh23', true, 0));
    expect(registry.tellProjectTabGroup(4, 'p_abcdefgh23')).toBe(true);
    expect(t.orders).toEqual([{ t: 'projectTabGroup', project: 'p_abcdefgh23' }]);
    expect(registry.tabs()[0]!.projectTabGroup).toBe('p_abcdefgh23');
    expect(registry.tellProjectTabGroup(4, 'not a project')).toBe(false);
    expect(registry.tellProjectTabGroup(9, 'p_abcdefgh23')).toBe(false);
    t.port.disconnect();
    expect(registry.tellProjectTabGroup(4, 'p_hostile001')).toBe(false);
    expect(registry.tabs()[0]!.projectTabGroup).toBe('p_abcdefgh23');
  });
});
