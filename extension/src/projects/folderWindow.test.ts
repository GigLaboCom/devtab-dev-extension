/**
 * «Choose a folder…» as the page asks for it (./folderWindow.ts), over the real connection and the scripted companion
 * (scripts/e2e-projects/folderWindow.mjs, made from the contract): whether it is offered, the answer and the event that
 * ends it, each way it can end, and a connection lost while the window is open — nothing waits for ever.
 */
import { chosenBackend } from './behaviors';
import { VECTORS, fakeCompanion } from './companion/fakeLink';
import { memoryCompanionInstall } from './companionInstall';
import { createConnection } from './connection';
import { demoBackend } from './demo/backend';
import { createFolderWindow, folderChosenOf, offersToChooseFolder, windowAvailable } from './folderWindow';
import { memoryProfileName } from './profileName';
import { idle, settle } from '@src/test/settle';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PermissionGate } from './permission';

const gate: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => vi.useRealTimers());

/** A page connected to a companion as asked; `clock` — the companion's own. */
const page = (options: Parameters<typeof fakeCompanion>[0] = { folderWindow: true }) => {
  const clock = { now: 1_000_000 };
  const fake = fakeCompanion({ now: () => clock.now, ...options });
  const backend = chosenBackend(
    createConnection({
      permission: gate,
      openLink: fake.openLink,
      extension: '1',
      install: memoryCompanionInstall(),
      profileName: memoryProfileName(),
    }),
    demoBackend({ wait: () => Promise.resolve() }),
  );
  const onAdded = vi.fn();
  const onRefused = vi.fn();
  // Made while the page still shows the demo, as the section is.
  const window = createFolderWindow(backend, { onAdded, onRefused });
  const calls = (method: string): unknown[] =>
    fake.ports
      .flatMap(p => p.sent as { method?: string; params?: unknown }[])
      .filter(f => f.method === method)
      .map(f => f.params);
  const connected = async () => {
    void backend.connect();
    await settle(() => expect(backend.status().state).toBe('ready'));
  };
  /** Connected, the window asked for and open. */
  const opened = async () => {
    await connected();
    await settleRead(window.read());
    window.choose();
    await settle(() => expect(fake.companion.folderWindow!.isOpen()).toBe(true));
    await idle(5);
  };
  return { fake, clock, backend, window, onAdded, onRefused, calls, connected, opened };
};
const settleRead = async (reading: Promise<boolean>): Promise<boolean> => {
  let answer: boolean | undefined;
  void reading.then(a => (answer = a));
  await settle(() => expect(answer).toBeDefined());
  return answer!;
};

describe('whether it is offered', () => {
  it('the method in the welcome and a window that can be shown', async () => {
    const { window, connected, backend } = page();
    expect(offersToChooseFolder(backend)).toBe(false);
    await connected();
    expect(offersToChooseFolder(backend)).toBe(true);
    expect(window.state().available).toBe(false);
    expect(await settleRead(window.read())).toBe(true);
    expect(window.state().available).toBe(true);
  });

  it('a companion before it: not offered, nothing asked', async () => {
    const { window, connected, calls, backend } = page({ folderWindow: false });
    await connected();
    expect(offersToChooseFolder(backend)).toBe(false);
    expect(await settleRead(window.read())).toBe(false);
    expect(calls('project.chooseFolder')).toEqual([]);
    expect(windowAvailable(undefined)).toBe(false);
  });

  it('no menu bar yet, then it starts and closes: the event says so', async () => {
    const { fake, window, connected } = page({ folderWindow: { available: false } });
    await connected();
    expect(await settleRead(window.read())).toBe(false);
    fake.companion.folderWindow!.setAvailable(true);
    await settle(() => expect(window.state().available).toBe(true));
    fake.companion.folderWindow!.setAvailable(false);
    await settle(() => expect(window.state().available).toBe(false));
  });
});

describe('how the window ends', () => {
  it('a folder chosen: the call names no path, the page waits for the event and gets the folder', async () => {
    const { fake, window, onAdded, onRefused, calls, opened } = page();
    await opened();
    expect(calls('project.chooseFolder')).toEqual([{}]);
    expect(window.state()).toEqual({ available: true, open: true, said: null });
    // Asked again while it is open: nothing more is sent.
    window.choose();
    fake.companion.folderWindow!.choose({ folder: 'site' });
    await settle(() => expect(onAdded).toHaveBeenCalledTimes(1));
    expect(onAdded.mock.calls[0]![0]).toEqual({ id: expect.stringMatching(/^p_/), class: 'view' });
    expect(window.state()).toEqual({ available: true, open: false, said: null });
    expect(calls('project.chooseFolder')).toHaveLength(1);
    expect(onRefused).not.toHaveBeenCalled();
  });

  it('closed without a choice: nothing is said, and it opens again at once; closed too often — how long to wait', async () => {
    // How often and how long is the companion's to choose: this one's numbers are not the usual.
    const { fake, clock, window, onRefused, opened } = page({ folderWindow: { closes: 2, withinMs: 7_500 } });
    await opened();
    fake.companion.folderWindow!.choose({ outcome: 'cancelled' });
    await settle(() => expect(window.state().open).toBe(false));
    expect(window.state().said).toBeNull();
    expect(onRefused).not.toHaveBeenCalled();
    clock.now += 3_000;
    window.choose();
    await settle(() => expect(fake.companion.folderWindow!.isOpen()).toBe(true));
    await idle(5);
    fake.companion.folderWindow!.choose({ outcome: 'cancelled' });
    await settle(() => expect(window.state().open).toBe(false));
    expect(window.state().said).toBeNull();
    window.choose();
    await settle(() => expect(window.state().open).toBe(false));
    expect(window.state().said).toMatchObject({
      kind: 'error',
      error: { code: 'rate-limited', data: { retryAfterMs: 4_500 } },
    });
    window.clear();
    expect(window.state().said).toBeNull();
  });

  it('a folder that cannot be added, and a window that went: why, and the person is told', async () => {
    const { fake, window, onRefused, opened } = page();
    await opened();
    fake.companion.folderWindow!.choose({ outcome: 'refused', reason: 'network-volume' });
    await settle(() => expect(onRefused).toHaveBeenCalledTimes(1));
    expect(window.state().said).toEqual({
      kind: 'outcome',
      outcome: { kind: 'refused', reason: 'network-volume' },
    });
    window.choose();
    await settle(() => expect(fake.companion.folderWindow!.isOpen()).toBe(true));
    await idle(5);
    fake.companion.folderWindow!.setAvailable(false);
    await settle(() => expect(onRefused).toHaveBeenCalledTimes(2));
    expect(window.state()).toEqual({
      available: false,
      open: false,
      said: { kind: 'outcome', outcome: { kind: 'unavailable', reason: 'no-window', command: 'devtab add' } },
    });
  });

  it('what this page has no word for is an end too, and an event of another request is not', async () => {
    const { fake, window, opened } = page();
    await opened();
    fake.emit('project.folderChosen', null, { request: 'w_someoneelse', outcome: 'added', id: 'p_abcdefgh23' });
    fake.emit('project.folderChosen', null, { outcome: 'added' });
    await idle();
    expect(window.state().open).toBe(true);
    fake.companion.folderWindow!.choose({ outcome: 'postponed' });
    await settle(() => expect(window.state().open).toBe(false));
    expect(window.state().said).toEqual({ kind: 'outcome', outcome: { kind: 'unknown' } });
  });

  it('the contract’s own vectors read as what they say', () => {
    const events = (name: string) => (VECTORS[name] as { event: { data: unknown } }[]).map(v => v.event.data);
    expect(events('companion.folderWindow.json').map(windowAvailable)).toEqual([true, false]);
    expect(events('project.folderChosen.json').map(folderChosenOf)).toEqual([
      { request: 'w_<ID>', outcome: { kind: 'added', id: 'p_<ID>', class: 'view' } },
      { request: 'w_<ID>', outcome: { kind: 'refused', reason: 'not-a-repository' } },
      { request: 'w_<ID>', outcome: { kind: 'unavailable', reason: 'busy', command: 'devtab add --profile b_<ID>' } },
      { request: 'w_<ID>', outcome: { kind: 'cancelled' } },
    ]);
  });

  it('read as they come', () => {
    expect(folderChosenOf({ request: 'w_1', outcome: 'added', id: 'p_1', class: 'mine' })).toEqual({
      request: 'w_1',
      outcome: { kind: 'added', id: 'p_1', class: 'mine' },
    });
    expect(folderChosenOf({ request: 'w_1', outcome: 'added' })?.outcome).toEqual({ kind: 'unknown' });
    expect(folderChosenOf({ request: 'w_1', outcome: 'refused' })?.outcome).toEqual({ kind: 'refused', reason: null });
    expect(folderChosenOf({ request: 'w_1', outcome: 'unavailable', reason: 'busy' })?.outcome).toEqual({
      kind: 'unavailable',
      reason: 'busy',
      command: null,
    });
    expect(folderChosenOf(null)).toBeNull();
  });
});

describe('no request, and no event to wait for', () => {
  it('a window is open already (a page loaded again): said, not waited for', async () => {
    const { fake, window, opened, backend } = page();
    await opened();
    const again = createFolderWindow(backend, { onAdded: vi.fn() });
    again.choose();
    await settle(() => expect(again.state().open).toBe(false));
    expect(again.state().said).toMatchObject({ kind: 'error', error: { code: 'confirmation-busy' } });
    // The one that asked still has it.
    expect(window.state().open).toBe(true);
    expect(fake.companion.folderWindow!.isOpen()).toBe(true);
  });

  it('the connection lost with the window open: the page stops waiting; back again, it can be asked for', async () => {
    const { fake, window, onAdded, onRefused, opened, backend } = page();
    await opened();
    const states: unknown[] = [];
    window.subscribe(() => states.push(window.state()));
    fake.ports.at(-1)!.lose();
    await settle(() => expect(window.state()).toMatchObject({ open: false, said: { kind: 'lost' } }));
    // Offered no more until the next connection says it can be shown.
    expect(states[0]).toEqual({ available: false, open: false, said: { kind: 'lost' } });
    // The event goes to the connection that asked, which is gone.
    fake.companion.folderWindow!.choose({ folder: 'site' });
    await settle(() => expect(backend.status().state).toBe('ready'), 200);
    await settle(() => expect(window.state().available).toBe(true));
    await idle();
    expect(onAdded).not.toHaveBeenCalled();
    expect(onRefused).not.toHaveBeenCalled();
    expect(window.state().open).toBe(false);
  });

  it('only the server started again, the connection stood: the event that comes still counts', async () => {
    const { fake, window, onAdded, opened, backend } = page();
    await opened();
    fake.emit('server.restarted', null, {});
    await settle(() => expect(window.state().open).toBe(false));
    await settle(() => expect(backend.status().state).toBe('ready'));
    fake.companion.folderWindow!.choose({ folder: 'site' });
    await settle(() => expect(onAdded).toHaveBeenCalledTimes(1));
    expect(window.state().said).toBeNull();
  });

  it('cut off before the answer: whether a window is shown is not known', async () => {
    const { fake, window, connected } = page();
    await connected();
    fake.companion.failNext('project.chooseFolder', 'not-running', { interrupted: true });
    window.choose();
    await settle(() => expect(window.state().open).toBe(false));
    expect(window.state().said).toEqual({ kind: 'lost' });
  });
});
