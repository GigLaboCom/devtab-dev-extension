/**
 * The page's side of the register of our tabs (./tabPresence.ts, D63): where the page is, said at once and on each
 * change; the worker's order to show an address; a port that closes (the worker asleep) attached again, a little later
 * each time after a short one. The port, the window, the document and the clock are the test's.
 */
import { PROJECT_TAB_GROUP_TAB_KEY, TAB_ATTACH_AGAIN_MS, tellWhereThisTabIs } from './tabPresence';
import { describe, expect, it } from 'vitest';
import type { TabPort } from '@src/shared/tabWire';

const setup = (
  options: {
    focused?: boolean;
    failConnect?: boolean;
    session?: Pick<Storage, 'getItem' | 'setItem'>;
    onboarding?: { current(): string | null; subscribe(listener: () => void): () => void };
  } = {},
) => {
  const clock = { now: 10_000 };
  const timers = new Map<number, { run: () => void; ms: number }>();
  let next = 1;
  const win = Object.assign(new EventTarget(), { location: { hash: '#/start' } });
  const doc = Object.assign(new EventTarget(), {
    visibilityState: 'visible' as DocumentVisibilityState,
    hasFocus: () => options.focused ?? true,
  });
  const ports: { said: unknown[]; order(m: unknown): void; close(): void; closedByPage: boolean }[] = [];
  const connect = (): TabPort => {
    if (options.failConnect) throw new Error('Extension context invalidated.');
    const message = new Set<(m: unknown) => void>();
    const gone = new Set<() => void>();
    const made = {
      said: [] as unknown[],
      closedByPage: false,
      order: (m: unknown) => message.forEach(l => l(m)),
      close: () => gone.forEach(l => l()),
    };
    ports.push(made);
    return {
      postMessage: m => void made.said.push(m),
      disconnect: () => void (made.closedByPage = true),
      onMessage: { addListener: l => void message.add(l) },
      onDisconnect: { addListener: l => void gone.add(l) },
    };
  };
  const stop = tellWhereThisTabIs({
    connect,
    win: win as never,
    doc: doc as never,
    now: () => clock.now,
    timers: {
      set: (run, ms) => (timers.set(next, { run, ms }), next++),
      clear: t => void timers.delete(t as number),
    },
    ...(options.session && { session: options.session }),
    ...(options.onboarding && { onboarding: options.onboarding }),
  });
  const fire = (): number | undefined => {
    const [id, timer] = [...timers][0] ?? [];
    if (!timer) return undefined;
    timers.delete(id!);
    timer.run();
    return timer.ms;
  };
  return { clock, win, doc, ports, stop, fire, timers };
};

describe('a tab tells the worker where it is', () => {
  it('at once: its address, seen, focused now; and on each change of the address, the visibility and the focus', () => {
    const { clock, win, doc, ports } = setup();
    expect(ports).toHaveLength(1);
    expect(ports[0]!.said).toEqual([{ t: 'where', hash: '#/start', visible: true, focusedAt: 10_000 }]);
    win.location.hash = '#/tools/json';
    win.dispatchEvent(new Event('hashchange'));
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    clock.now = 12_000;
    doc.visibilityState = 'visible';
    win.dispatchEvent(new Event('focus'));
    expect(ports[0]!.said.slice(1)).toEqual([
      { t: 'where', hash: '#/tools/json', visible: true, focusedAt: 10_000 },
      { t: 'where', hash: '#/tools/json', visible: false, focusedAt: 10_000 },
      { t: 'where', hash: '#/tools/json', visible: true, focusedAt: 12_000 },
    ]);
  });

  it('a page opened in the background says it was never focused', () => {
    const { ports } = setup({ focused: false });
    expect(ports[0]!.said[0]).toMatchObject({ focusedAt: 0 });
  });

  it('the worker’s order: a Projects address is shown; anything else is not', () => {
    const { win, ports } = setup();
    ports[0]!.order({ t: 'go', hash: '#/settings/general' });
    ports[0]!.order({ t: 'go', hash: 'https://example.invalid/' });
    ports[0]!.order('go');
    expect(win.location.hash).toBe('#/start');
    ports[0]!.order({ t: 'go', hash: '#/projects/open/0123456789abcdef0123456789abcdef' });
    expect(win.location.hash).toBe('#/projects/open/0123456789abcdef0123456789abcdef');
  });

  it('the worker went to sleep: attached again at once; ports that keep closing at once wait a little longer each time', () => {
    const { clock, ports, fire } = setup();
    clock.now += 5_000;
    ports[0]!.close();
    expect(fire()).toBe(0);
    expect(ports).toHaveLength(2);
    expect(ports[1]!.said).toHaveLength(1);
    const waits: (number | undefined)[] = [];
    for (let i = 0; i < 5; i++) {
      ports.at(-1)!.close();
      waits.push(fire());
    }
    expect(waits).toEqual([...TAB_ATTACH_AGAIN_MS.slice(1), TAB_ATTACH_AGAIN_MS.at(-1)]);
  });

  it('the undo closes the port and listens no more; no worker at all: nothing, no error', () => {
    const made = setup();
    made.stop();
    expect(made.ports[0]!.closedByPage).toBe(true);
    made.win.dispatchEvent(new Event('hashchange'));
    expect(made.ports[0]!.said).toHaveLength(1);
    made.ports[0]!.close();
    expect(made.fire()).toBeUndefined();
    const none = setup({ failConnect: true });
    expect(none.ports).toHaveLength(0);
    expect(none.timers.size).toBe(0);
  });

  it('an e_ id is a project’s id here too', () => {
    // The tab of a project made in the extension (project-entity) keeps its group's record as any project's tab.
    const kept = new Map<string, string>();
    const session = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    };
    const { win, ports } = setup({ session });
    ports[0]!.order({ t: 'projectTabGroup', project: 'e_k3m9qa2x7d' });
    expect(kept.get(PROJECT_TAB_GROUP_TAB_KEY)).toBe('e_k3m9qa2x7d');
    win.location.hash = '#/projects/e_k3m9qa2x7d';
    win.dispatchEvent(new Event('hashchange'));
    expect(ports[0]!.said.at(-1)).toMatchObject({ t: 'where', projectTabGroup: 'e_k3m9qa2x7d' });
  });

  it('the tab’s record goes with every «where»; an order keeps it in the session storage; a bad id is ignored; a throwing storage is no record', () => {
    const kept = new Map<string, string>();
    const session = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    };
    const { win, ports } = setup({ session });
    expect(ports[0]!.said[0]).not.toHaveProperty('projectTabGroup');
    ports[0]!.order({ t: 'projectTabGroup', project: 'p_abcdefgh23' });
    expect(kept.get(PROJECT_TAB_GROUP_TAB_KEY)).toBe('p_abcdefgh23');
    ports[0]!.order({ t: 'projectTabGroup', project: '<img src=x>' });
    ports[0]!.order({ t: 'projectTabGroup' });
    expect(kept.get(PROJECT_TAB_GROUP_TAB_KEY)).toBe('p_abcdefgh23');
    win.location.hash = '#/projects/p_abcdefgh23/a.txt';
    win.dispatchEvent(new Event('hashchange'));
    expect(ports[0]!.said.at(-1)).toMatchObject({ t: 'where', projectTabGroup: 'p_abcdefgh23' });
    kept.set(PROJECT_TAB_GROUP_TAB_KEY, 'not a project');
    win.dispatchEvent(new Event('hashchange'));
    expect(ports[0]!.said.at(-1)).not.toHaveProperty('projectTabGroup');
    const throwing = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const broken = setup({ session: throwing });
    expect(broken.ports[0]!.said[0]).not.toHaveProperty('projectTabGroup');
    expect(() => broken.ports[0]!.order({ t: 'projectTabGroup', project: 'p_abcdefgh23' })).not.toThrow();
  });

  it('the companion’s onboarding open on the page goes with «where», said again when it opens and closes; the undo stops listening', () => {
    let open: string | null = null;
    const listeners = new Set<() => void>();
    const onboarding = {
      current: () => open,
      subscribe: (listener: () => void) => (listeners.add(listener), () => void listeners.delete(listener)),
    };
    const { ports, stop } = setup({ onboarding });
    expect(ports[0]!.said[0]).not.toHaveProperty('onboarding');
    open = 'settings';
    listeners.forEach(l => l());
    expect(ports[0]!.said.at(-1)).toMatchObject({ t: 'where', onboarding: 'settings' });
    open = null;
    listeners.forEach(l => l());
    expect(ports[0]!.said.at(-1)).not.toHaveProperty('onboarding');
    stop();
    expect(listeners.size).toBe(0);
  });
});
