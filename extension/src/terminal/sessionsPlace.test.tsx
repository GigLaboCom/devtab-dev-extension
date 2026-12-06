/**
 * The sessions' place (./sessionsPlace.tsx over ./section.tsx, step 23), with the fake terminal of seam
 * `TerminalBackend` (the scripted companion's terminal: its sessions without a view, their time limit, the lease's
 * drop) and a recording module (./fakeModule.ts), on fake timers and counted turns: what each row says and offers, by
 * position and by edition; «Attach», «End» and «End all without a view»; the place opened by the action, the address
 * and the limit's line, and a page opened on it starting its workspace only when the person leaves it; a stream the
 * worker's lease dropped attached again.
 */
import { fakeTerminal } from './backend/fake';
import { fakeModule } from './fakeModule';
import { closedStack } from './reopen';
import { LOST_AFTER_SETTING, PLACE_REFRESH_MS, startSection } from './section';
import { DEFAULT_TERMINAL_SETTINGS } from './settings';
import { shortcutActions } from '../shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings } from '../shortcuts/bindings';
import { settle } from '../test/settle';
import { act, cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus } from '../projects/backend';
import type { KeyChord } from '../shared/keys';
import type { FromTerminal, ToTerminal } from '../shared/terminalProtocol';
import type { FakeTerminalOptions } from './backend/fake';
import type { TerminalEdition, TerminalSection } from './section';

const READY: ConnectionStatus = { state: 'ready', connecting: false, companion: '0.9.0' };
const EDITIONS: Record<'pro' | 'free', TerminalEdition> = {
  pro: {
    terminalLayoutPresets: true,
    terminalKeepOnClose: true,
    terminalRestoreAfterClose: true,
    terminalAttention: true,
  },
  free: {
    terminalLayoutPresets: false,
    terminalKeepOnClose: false,
    terminalRestoreAfterClose: false,
    terminalAttention: false,
  },
};
const resolved = resolveBindings(shortcutActions([]), DEFAULT_SHORTCUTS, false);
const terminalOnly = (map: ReadonlyMap<string, KeyChord>) =>
  new Map([...map].filter(([id]) => id.startsWith('terminal:')));
const KEYS = { direct: terminalOnly(resolved.bindings), after: terminalOnly(resolved.after) };
const HOUR = 3_600_000;

let started: TerminalSection[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 6, 14, 0));
  // jsdom has no window to focus: the page gives the keyboard back to the terminal as the place closes.
  vi.spyOn(window, 'focus').mockImplementation(() => undefined);
});
afterEach(() => {
  for (const section of started) act(() => section.dispose());
  started = [];
  cleanup();
  document.body.innerHTML = '';
  sessionStorage.clear();
  vi.useRealTimers();
});

interface Setup extends FakeTerminalOptions {
  edition?: 'pro' | 'free';
  initialPlace?: 'sessions';
  /** The line about the sessions' lifetime is still to be shown (step 16). */
  lifetime?: boolean;
}

const setup = async ({ edition = 'pro', initialPlace, lifetime = false, ...options }: Setup = {}) => {
  const backend = fakeTerminal({ now: () => Date.now(), ...options });
  const module = fakeModule();
  const root = document.createElement('div');
  root.id = 'section';
  document.body.append(root);
  const posted: FromTerminal[] = [];
  let loads = 0;
  const closedData = new Map<string, string>();
  const section = startSection({
    backend,
    start: () => Promise.resolve(READY),
    switchInPage: { current: () => edition === 'pro', subscribe: () => () => undefined },
    edition: { current: () => EDITIONS[edition] },
    startModule: () => {
      loads++;
      return Promise.resolve(module);
    },
    post: message => void posted.push(message),
    keep: () => undefined,
    write: () => Promise.resolve(),
    root,
    win: window,
    // The section's messages come from the page's parent: here, the window itself.
    parent: window,
    hidePlaceholder: () => undefined,
    mac: false,
    settings: {
      current: () => DEFAULT_TERMINAL_SETTINGS,
      subscribe: () => () => undefined,
      save: () => Promise.resolve(),
    },
    keys: { current: () => KEYS },
    closed: closedStack({ getItem: k => closedData.get(k) ?? null, setItem: (k, v) => void closedData.set(k, v) }),
    clock: () => Date.now(),
    now: () => module.clock.now,
    schedule: task => queueMicrotask(task),
    timers: { setTimeout: (run, ms) => setTimeout(run, ms), clearTimeout: t => clearTimeout(t as number) },
    ...(initialPlace && { initialPlace }),
    ...(lifetime && {
      toldLifetime: { current: () => false, subscribe: () => () => undefined, dismiss: () => undefined },
    }),
  });
  module.onEvent = event => section.onModuleEvent(event);
  started.push(section);
  if (!initialPlace) await settle(() => expect(section.sessions()).not.toBeNull());
  const calls = (method: string) =>
    backend.calls.filter(c => c.method === method).map(c => c.params as Record<string, unknown>);
  /** The pane measured, its shell open and bound, its prompt fed. */
  const opened = async (pane = 1) => {
    if (!module.bound.get(pane)) module.measure(pane);
    await settle(() => expect(module.text(pane)).toContain('$ '));
    return module.bound.get(pane)!.session;
  };
  /** The action `terminal:sessions`: the prefix (Ctrl+Shift+Space), then `s`. */
  const sessionsAction = () => {
    fireEvent.keyDown(window, { key: ' ', code: 'Space', ctrlKey: true, shiftKey: true });
    fireEvent.keyDown(window, { key: 's', code: 'KeyS' });
  };
  /** A message of the section (the main page) to the page. */
  const told = (data: ToTerminal) =>
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data, source: window, origin: window.location.origin }));
    });
  /** The first element the selector finds, once there is one. */
  const found = (selector: string) =>
    settle(() => {
      const element = root.querySelector<HTMLElement>(selector);
      expect(element).not.toBeNull();
      return element!;
    });
  const place = () => found('[data-terminal-place="sessions"]');
  /** The place open, with as many rows as said. */
  const placeWith = async (count: number) => {
    const shown = await place();
    await settle(() => expect(shown.querySelectorAll('[data-place-row]')).toHaveLength(count));
    return shown;
  };
  const rows = () =>
    [...root.querySelectorAll<HTMLElement>('[data-place-row]')].map(li => ({
      session: li.getAttribute('data-session'),
      row: li.getAttribute('data-place-row'),
      text: li.textContent ?? '',
      buttons: [...li.querySelectorAll('button')].map(b => `${b.textContent}${b.disabled ? ' (off)' : ''}`),
    }));
  const rowOf = (session: string) => root.querySelector<HTMLElement>(`[data-session="${session}"][data-place-row]`)!;
  const button = (scope: Element, name: string) =>
    [...scope.querySelectorAll('button')].find(b => b.textContent === name)!;
  const question = () => document.querySelector('dialog[data-terminal-question]');
  const answer = (name: 'End' | 'Cancel') =>
    fireEvent.click(within(question() as HTMLElement).getByRole('button', { name, hidden: true }));
  /** The pane closed with «keep» (Pro): its session runs on without a view. */
  const keepClosed = async (pane: number) => {
    const before = module.acts.length;
    module.act({ action: 'closePane', pane });
    await settle(() => expect(module.bound.has(pane)).toBe(false));
    return before;
  };
  return {
    backend,
    module,
    root,
    section,
    posted,
    loads: () => loads,
    calls,
    opened,
    sessionsAction,
    told,
    found,
    place,
    placeWith,
    rows,
    rowOf,
    button,
    question,
    answer,
    keepClosed,
  };
};

describe('what the place shows', () => {
  it('place_states: here, in another tab, without a view, the person’s, exited — five rows, in the order they started', async () => {
    const page = await setup();
    const here = await page.opened(1);
    vi.advanceTimersByTime(60_000);
    const elsewhere = (await page.backend.open(80, 24, { kind: 'home' })).session;
    // Another tab of ours shows it: a stream the page did not open.
    page.backend.attach(elsewhere, null, () => undefined).done.catch(() => undefined);
    vi.advanceTimersByTime(60_000);
    const lost = (await page.backend.open(80, 24, { kind: 'home' })).session;
    vi.advanceTimersByTime(60_000);
    const person = page.backend.personSession('htop', 'top');
    vi.advanceTimersByTime(60_000);
    const exited = (await page.backend.open(80, 24, { kind: 'home' })).session;
    page.backend.exit(exited, 3);
    page.sessionsAction();
    await page.placeWith(5);
    const rows = page.rows();
    expect(rows.map(r => [r.session, r.row])).toEqual([
      [here, 'here'],
      [elsewhere, 'elsewhere'],
      [lost, 'without-view'],
      [person, 'person'],
      [exited, 'exited'],
    ]);
    expect(rows[0]!.text).toContain('Shown here');
    expect(rows[0]!.buttons).toEqual(['Show', 'End']);
    expect(rows[1]!.text).toContain('Shown in another tab');
    expect(rows[1]!.buttons).toEqual(['Attach', 'End']);
    expect(rows[2]!.text).toMatch(/No view since 2:02\sPM/);
    expect(rows[2]!.text).toContain('ends in 24 hours');
    expect(rows[2]!.buttons).toEqual(['Attach', 'End']);
    expect(rows[3]!.text).toContain('Started by you for watching');
    expect(rows[3]!.buttons).toEqual(['Attach']);
    expect(rows[4]!.text).toContain('Exited with code 3');
    expect(rows[4]!.text).toContain('exited (3)');
    expect(rows[4]!.buttons).toEqual(['Attach']);
    // The time limit over the list, with the way to change it; «End all» ends the one without a view.
    const line = page.root.querySelector('[data-place-lost-after]')!;
    expect(line.textContent).toBe('Sessions without a view end after 24 hours. Change it');
    fireEvent.click(page.button(line, 'Change it'));
    expect(page.posted.at(-1)).toEqual({ type: 'terminal/navigate', hash: LOST_AFTER_SETTING });
    expect(page.root.querySelector('[data-place-end-all]')?.getAttribute('data-place-end-all')).toBe('1');
  });

  it('place_running_lost: a program runs in a session without a view, three hours left — the warning with the time', async () => {
    const page = await setup({ lostAfterMs: 3 * HOUR });
    await page.opened(1);
    page.module.act({ action: 'split', direction: 'right' });
    const busy = await page.opened(2);
    // A program in pane 2, then the pane closed with «keep»: the session has no view now.
    for (const ch of 'busy') fireEvent.keyDown(window, { key: ch, code: `Key${ch.toUpperCase()}` });
    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    await settle(async () =>
      expect((await page.backend.state()).sessions.find(s => s.session === busy)?.busy).toBe(true),
    );
    await page.keepClosed(2);
    page.sessionsAction();
    await page.placeWith(2);
    const row = page.rowOf(busy);
    expect(row.getAttribute('data-place-row')).toBe('without-view');
    const title = row.querySelector('.terminal-session-title')!.textContent;
    expect(row.querySelector('[data-running-ends]')?.textContent).toBe(`${title} is still running · ends in 3 hours`);
    // An hour on, the minute's reading moves it on.
    await act(async () => void (await vi.advanceTimersByTimeAsync(HOUR)));
    await settle(() =>
      expect(page.rowOf(busy).querySelector('[data-running-ends]')?.textContent).toBe(
        `${title} is still running · ends in 2 hours`,
      ),
    );
    expect(PLACE_REFRESH_MS).toBe(60_000);
  });

  it('a time limit of «never»: the line says so, and a session without a view is kept until it is ended', async () => {
    const page = await setup({ lostAfterMs: null });
    await page.opened(1);
    const lost = (await page.backend.open(80, 24, { kind: 'home' })).session;
    page.sessionsAction();
    await page.placeWith(2);
    expect(page.root.querySelector('[data-place-lost-after]')?.textContent).toBe(
      'Sessions without a view are kept until you end them. Change it',
    );
    expect(page.rowOf(lost).textContent).toContain('kept until you end it');
  });

  it('place_positions: watching — no «End», the line about allowing it; allowed — «End» there', async () => {
    const watching = await setup({ position: 'watch' });
    watching.backend.personSession('htop', 'top');
    watching.sessionsAction();
    await watching.placeWith(1);
    expect(watching.rows()[0]!.buttons).toEqual(['Attach']);
    expect(watching.root.querySelector('[data-place-end-all]')).toBeNull();
    expect(watching.root.querySelector('[data-place-watch-only]')?.textContent).toBe(
      'Ending sessions needs the terminal allowed on this computer (devtab terminal allow).',
    );
    act(() => started.splice(0).forEach(section => section.dispose()));
    cleanup();
    document.body.innerHTML = '';

    const allowed = await setup();
    await allowed.opened(1);
    await allowed.backend.open(80, 24, { kind: 'home' });
    allowed.sessionsAction();
    await allowed.placeWith(2);
    expect(allowed.rows().map(r => r.buttons)).toEqual([
      ['Show', 'End'],
      ['Attach', 'End'],
    ]);
    expect(allowed.root.querySelector('[data-place-watch-only]')).toBeNull();
  });
});

describe('what the place does', () => {
  it('place_attach: «Attach» — a new tab of the workspace on it, attached without an open; back to the terminals', async () => {
    const page = await setup();
    await page.opened(1);
    const lost = (await page.backend.open(80, 24, { kind: 'home' })).session;
    page.sessionsAction();
    await page.placeWith(2);
    expect(page.posted.at(-1)).toEqual({ type: 'terminal/route', tab: 1, place: 'sessions' });
    const opens = page.calls('terminal.open').length;
    fireEvent.click(page.button(page.rowOf(lost), 'Attach'));
    await settle(() => expect(page.module.acts.filter(a => a.action === 'newTab')).toHaveLength(1));
    await settle(() => expect(page.calls('terminal.attach').at(-1)).toEqual({ session: lost }));
    expect(page.calls('terminal.open')).toHaveLength(opens);
    expect(page.root.querySelector('[data-terminal-place]')).toBeNull();
    // The address leaves the place: the workspace's tab, no place.
    const routes = page.posted.filter(m => m.type === 'terminal/route');
    expect(routes.at(-1)).not.toHaveProperty('place');
  });

  it('«Show» — the pane of this workspace, focused; the place closes', async () => {
    const page = await setup();
    const first = await page.opened(1);
    page.module.act({ action: 'split', direction: 'right' });
    await page.opened(2);
    page.sessionsAction();
    await page.placeWith(2);
    fireEvent.click(page.button(page.rowOf(first), 'Show'));
    expect(page.module.acts.at(-1)).toEqual({ action: 'focusPane', pane: 1 });
    expect(page.root.querySelector('[data-terminal-place]')).toBeNull();
  });

  it('end_all_asks: two without a view, a program in one — one question with the count; Cancel ends nothing, End ends both', async () => {
    const page = await setup();
    await page.opened(1);
    page.module.act({ action: 'split', direction: 'right' });
    const busy = await page.opened(2);
    for (const ch of 'busy') fireEvent.keyDown(window, { key: ch, code: `Key${ch.toUpperCase()}` });
    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    await settle(async () =>
      expect((await page.backend.state()).sessions.find(s => s.session === busy)?.busy).toBe(true),
    );
    await page.keepClosed(2);
    const idle = (await page.backend.open(80, 24, { kind: 'home' })).session;
    page.sessionsAction();
    await page.placeWith(3);
    fireEvent.click(page.root.querySelector<HTMLElement>('[data-place-end-all="2"]')!);
    await settle(() =>
      expect(page.question()?.textContent).toContain(
        'End 2 sessions without a view? Programs are still running in 1 of them.',
      ),
    );
    page.answer('Cancel');
    await settle(() => expect(page.question()).toBeNull());
    expect(page.calls('terminal.end')).toEqual([]);
    fireEvent.click(page.root.querySelector<HTMLElement>('[data-place-end-all="2"]')!);
    await settle(() => expect(page.question()).not.toBeNull());
    page.answer('End');
    await settle(() =>
      expect(
        page
          .calls('terminal.end')
          .map(c => c['session'])
          .sort(),
      ).toEqual([busy, idle].sort()),
    );
    await page.placeWith(1);
  });

  it('place_free: a page’s session without a view cannot be attached (the quiet Pro line); «End» can; the person’s attaches', async () => {
    const page = await setup({ edition: 'free' });
    await page.opened(1);
    const lost = (await page.backend.open(80, 24, { kind: 'home' })).session;
    const person = page.backend.personSession('htop', 'top');
    page.sessionsAction();
    await page.placeWith(3);
    expect(page.rows().find(r => r.session === lost)!.buttons).toEqual(['Attach (off)', 'End']);
    expect(page.root.querySelector('[data-pro-line="terminalRestoreAfterClose"]')?.textContent).toBe(
      'Bringing terminals back after closing the tab is part of Pro.',
    );
    const attaches = page.calls('terminal.attach').length;
    fireEvent.click(page.button(page.rowOf(person), 'Attach'));
    await settle(() => expect(page.calls('terminal.attach')).toHaveLength(attaches + 1));
    expect(page.calls('terminal.attach').at(-1)).toEqual({ session: person });
  });

  it('too_many_with_lost: the limit with sessions without a view — the line leads to the place', async () => {
    const page = await setup({ limits: { maxSessions: 2 } });
    await page.opened(1);
    await page.backend.open(80, 24, { kind: 'home' });
    page.module.act({ action: 'split', direction: 'right' });
    const line = await page.found('[data-too-many-without-view="1"]');
    expect(line.textContent).toBe(
      'As many terminal sessions as the companion allows are open (2), 1 of them without a view. End the ones you don’t need in Sessions.',
    );
    fireEvent.click(page.button(line, 'Sessions'));
    await page.placeWith(2);
  });

  it('a stream the worker’s lease dropped is attached again, from where it was fed', async () => {
    const page = await setup();
    const session = await page.opened(1);
    fireEvent.keyDown(window, { key: 'x', code: 'KeyX' });
    await settle(() => expect(page.calls('terminal.input')).toHaveLength(1));
    const attachment = String(page.calls('terminal.input')[0]!['attachment']);
    await settle(() => expect(page.module.text(1)).toBe('$ x'));
    page.backend.dropView(attachment);
    await settle(() => expect(page.calls('terminal.attach')).toHaveLength(2));
    expect(page.calls('terminal.attach')[1]).toEqual({ session, from: 3 });
    // The pane goes on with the same screen, and typing reaches the session through the new attachment.
    fireEvent.keyDown(window, { key: 'y', code: 'KeyY' });
    await settle(() => expect(page.module.text(1)).toBe('$ xy'));
    expect(page.calls('terminal.input').at(-1)!['attachment']).not.toBe(attachment);
  });
});

describe('the way to the place', () => {
  it('a page opened on the place: the sessions a closed tab left show without a view; the workspace starts on «Back»', async () => {
    const page = await setup({ initialPlace: 'sessions' });
    const lost = (await page.backend.open(80, 24, { kind: 'home' })).session;
    await page.placeWith(1);
    expect(page.rowOf(lost).getAttribute('data-place-row')).toBe('without-view');
    expect(page.loads()).toBe(0);
    expect(page.calls('terminal.attach')).toEqual([]);
    fireEvent.click(page.root.querySelector<HTMLElement>('[data-place-back]')!);
    await settle(() => expect(page.section.sessions()).not.toBeNull());
    expect(page.loads()).toBe(1);
    expect(page.root.querySelector('[data-terminal-place]')).toBeNull();
    expect(page.posted.filter(m => m.type === 'terminal/route').at(-1)).toEqual({ type: 'terminal/route', tab: null });
  });

  it('a page opened on the place: «Attach» starts the workspace and attaches the session in a tab of its own', async () => {
    const page = await setup({ initialPlace: 'sessions' });
    const lost = (await page.backend.open(80, 24, { kind: 'home' })).session;
    await page.placeWith(1);
    fireEvent.click(page.button(page.rowOf(lost), 'Attach'));
    await settle(() => expect(page.calls('terminal.attach')).toContainEqual({ session: lost }));
    expect(page.module.acts.filter(a => a.action === 'newTab')).toHaveLength(1);
  });

  it('the address: `terminal/route` with the place opens it, without it goes back; the keys are not the terminal’s meanwhile', async () => {
    const page = await setup();
    await page.opened(1);
    page.told({ type: 'terminal/route', tab: null, place: 'sessions' });
    await page.placeWith(1);
    // Opened by the address: it is not told back.
    expect(page.posted.some(m => m.type === 'terminal/route' && m.place === 'sessions')).toBe(false);
    fireEvent.keyDown(window, { key: 'x', code: 'KeyX' });
    page.told({ type: 'terminal/route', tab: 1 });
    await settle(() => expect(page.root.querySelector('[data-terminal-place]')).toBeNull());
    expect(page.calls('terminal.input')).toEqual([]);
    fireEvent.keyDown(window, { key: 'y', code: 'KeyY' });
    await settle(() => expect(page.calls('terminal.input')).toHaveLength(1));
  });

  it('Esc in the place goes back to the terminals and tells the address', async () => {
    const page = await setup();
    await page.opened(1);
    page.sessionsAction();
    const shown = await page.placeWith(1);
    fireEvent.keyDown(shown, { key: 'Escape', code: 'Escape' });
    await settle(() => expect(page.root.querySelector('[data-terminal-place]')).toBeNull());
    expect(page.posted.filter(m => m.type === 'terminal/route').at(-1)).toEqual({ type: 'terminal/route', tab: 1 });
  });

  it('the strip: programs still running in sessions without a view are counted; «All sessions» opens the place', async () => {
    const page = await setup();
    await page.opened(1);
    page.module.act({ action: 'split', direction: 'right' });
    const busy = await page.opened(2);
    for (const ch of 'busy') fireEvent.keyDown(window, { key: ch, code: `Key${ch.toUpperCase()}` });
    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    await settle(async () =>
      expect((await page.backend.state()).sessions.find(s => s.session === busy)?.busy).toBe(true),
    );
    await page.keepClosed(2);
    await page.backend.open(80, 24, { kind: 'home' });
    await act(async () => void (await page.section.sessions()!.refresh()));
    const strip = await page.found('[data-terminal-without-view="2"] button');
    expect(strip.textContent).toBe('2 sessions without a view, 1 still running');
    fireEvent.click(strip);
    fireEvent.click(await page.found('[data-all-sessions]'));
    await page.placeWith(3);
    expect(page.posted.at(-1)).toEqual({ type: 'terminal/route', tab: 1, place: 'sessions' });
  });
});

describe('the line about the sessions’ lifetime (step 16’s key `layout.lifetimeLost`)', () => {
  it('Pro: it also says the companion’s time limit; «never» and the free edition say nothing of it', async () => {
    const pro = await setup({ lifetime: true, lostAfterMs: 8 * HOUR });
    await pro.opened(1);
    const line = await pro.found('[data-terminal-line="lifetime"] p');
    await settle(() =>
      expect(line.textContent).toBe(
        'Sessions run in the companion: they keep running when you close this tab and end when the companion stops. … or after 8 hours without a view.',
      ),
    );
    act(() => started.splice(0).forEach(section => section.dispose()));
    cleanup();
    document.body.innerHTML = '';

    const never = await setup({ lifetime: true, lostAfterMs: null });
    await never.opened(1);
    expect((await never.found('[data-terminal-line="lifetime"] p')).textContent).not.toContain('without a view');
    act(() => started.splice(0).forEach(section => section.dispose()));
    cleanup();
    document.body.innerHTML = '';

    const free = await setup({ lifetime: true, edition: 'free' });
    await free.opened(1);
    expect((await free.found('[data-terminal-line="lifetime"] p')).textContent).toContain(
      'Reloading this tab brings them back',
    );
  });
});
