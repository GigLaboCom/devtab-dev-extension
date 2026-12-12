/**
 * The panes and the companion's sessions on the terminal page (./section.tsx over ./sessions.ts), with the fake
 * terminal of seam `TerminalBackend` (the scripted companion's shell: `$ `, echo, `exit`, `fail`, `busy`) and a
 * recording module (./fakeModule.ts), on fake timers and counted turns: a pane opened gets its shell and its stream;
 * the keys go to the focused pane's session and never in `watch`; how a program's end leaves its pane; what closing
 * does in Pro (keep: detached, remembered, reopened) and in Free (end, after the question when a program runs); the
 * Chrome tab never ends a session; the sessions without a view.
 */
import { fakeTerminal } from './backend/fake';
import { fakeModule } from './fakeModule';
import { closedStack } from './reopen';
import { startSection } from './section';
import { BUSY_REFRESH_DELAY_MS } from './sessions';
import { DEFAULT_TERMINAL_SETTINGS } from './settings';
import { shortcutActions } from '../shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings } from '../shortcuts/bindings';
import { settle } from '../test/settle';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus } from '../projects/backend';
import type { KeyChord } from '../shared/keys';
import type { FakeTerminalOptions } from './backend/fake';
import type { TerminalStart, TerminalState } from './backend/types';
import type { ClosedEntry } from './reopen';
import type { TerminalEdition, TerminalSection } from './section';
import type { TerminalSettings } from './settings';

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

let started: TerminalSection[] = [];

beforeEach(() => {
  vi.useFakeTimers();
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
  stored?: Partial<TerminalSettings>;
  /** Pane 1 measured at once, before the page has started its workspace. */
  measureEarly?: boolean;
  /** Where a new shell starts (a project's terminal panel); the home folder when absent. */
  shellStart?: TerminalStart;
}

const setup = async ({ edition = 'pro', stored = {}, measureEarly = false, shellStart, ...options }: Setup = {}) => {
  const backend = fakeTerminal(options);
  // The states the page read, to know when it has seen a program run.
  const states: TerminalState[] = [];
  const readState = backend.state;
  backend.state = () => readState().then(state => (states.push(state), state));
  const module = fakeModule();
  const root = document.createElement('div');
  root.id = 'section';
  document.body.append(root);
  let settings: TerminalSettings = { ...DEFAULT_TERMINAL_SETTINGS, ...stored };
  const saved: Array<Partial<TerminalSettings>> = [];
  const closedData = new Map<string, string>();
  const closed = closedStack({ getItem: k => closedData.get(k) ?? null, setItem: (k, v) => void closedData.set(k, v) });
  const section = startSection({
    backend,
    start: () => Promise.resolve(READY),
    switchInPage: { current: () => edition === 'pro', subscribe: () => () => undefined },
    edition: { current: () => EDITIONS[edition] },
    startModule: () => Promise.resolve(module),
    post: () => undefined,
    keep: () => undefined,
    write: () => Promise.resolve(),
    root,
    win: window,
    parent: null,
    hidePlaceholder: () => undefined,
    mac: false,
    settings: {
      current: () => settings,
      subscribe: () => () => undefined,
      save: change => {
        saved.push(change);
        settings = { ...settings, ...change };
        return Promise.resolve();
      },
    },
    keys: { current: () => KEYS },
    closed,
    ...(shellStart && { shellStart }),
    now: () => module.clock.now,
    schedule: task => queueMicrotask(task),
    timers: { setTimeout: (run, ms) => setTimeout(run, ms), clearTimeout: t => clearTimeout(t as number) },
  });
  module.onEvent = event => section.onModuleEvent(event);
  if (measureEarly) module.measure(1);
  started.push(section);
  await settle(() => expect(section.sessions()).not.toBeNull());
  const calls = (method: string) =>
    backend.calls.filter(c => c.method === method).map(c => c.params as Record<string, unknown>);
  const sessionOf = (pane: number) => module.bound.get(pane)?.session ?? '';
  /** The pane measured, its shell open and bound, its prompt fed. */
  const opened = async (pane = 1) => {
    if (!module.bound.get(pane)) module.measure(pane);
    await settle(() => expect(module.text(pane)).toContain('$ '));
    return sessionOf(pane);
  };
  const key = (k: string, code: string, mods: Partial<KeyboardEventInit> = {}) =>
    fireEvent.keyDown(window, { key: k, code, ...mods });
  const typed = (text: string) => {
    for (const ch of text)
      if (ch === '\r') key('Enter', 'Enter');
      else key(ch, /[a-z]/.test(ch) ? `Key${ch.toUpperCase()}` : ch === ' ' ? 'Space' : 'Digit0');
  };
  const prefix = (after: string, code: string, shiftKey = false) => {
    key(' ', 'Space', { ctrlKey: true, shiftKey: true });
    key(after, code, { shiftKey });
  };
  /** A program runs: `busy`, and the page has read the state that says so (the refresh after Enter). */
  const busy = async (pane = 1) => {
    const session = await opened(pane);
    typed('busy\r');
    await settle(() => expect(states.at(-1)?.sessions.find(s => s.session === session)?.busy).toBe(true));
    return session;
  };
  const question = () => document.querySelector('dialog[data-terminal-question]');
  const answer = (name: 'End' | 'Cancel') => fireEvent.click(screen.getByRole('button', { name, hidden: true }));
  const stack = (): ClosedEntry[] => closed.entries();
  const closeActs = () => module.acts.filter(a => a.action === 'closePane' || a.action === 'closeTab');
  return {
    backend,
    module,
    root,
    section,
    calls,
    sessionOf,
    opened,
    key,
    typed,
    prefix,
    busy,
    question,
    answer,
    stack,
    closeActs,
    saved,
  };
};

describe('opening and attaching', () => {
  it('opens_and_attaches: pane 1 opened while allowed — open(80, 24, home), attach from the start, bound with input and the lead', async () => {
    const page = await setup();
    page.module.measure(1, { kind: 'home' }, 80, 24);
    await settle(() => expect(page.module.bound.get(1)).toMatchObject({ origin: 'page', input: true, lead: true }));
    const session = page.sessionOf(1);
    expect(page.calls('terminal.open')).toEqual([
      { columns: 80, rows: 24, start: { kind: 'home' }, background: 'light' },
    ]);
    expect(page.calls('terminal.attach')).toEqual([{ session }]);
    await settle(() => expect(page.module.text(1)).toBe('$ '));
  });

  it('a pane the module measured before the page started its workspace still gets its shell, once', async () => {
    const page = await setup({ measureEarly: true });
    await settle(() => expect(page.module.text(1)).toBe('$ '));
    expect(page.calls('terminal.open')).toHaveLength(1);
  });

  it('a project’s terminal panel opens its shells in the project’s folder; split ones where their pane is', async () => {
    const page = await setup({ shellStart: { kind: 'project', project: 'p_ledger0001' }, projects: ['p_ledger0001'] });
    const first = await page.opened(1);
    expect(page.calls('terminal.open')[0]!['start']).toEqual({ kind: 'project', project: 'p_ledger0001' });
    page.module.act({ action: 'split', direction: 'right' });
    await settle(() => expect(page.calls('terminal.open')).toHaveLength(2));
    expect(page.calls('terminal.open')[1]!['start']).toEqual({ kind: 'like', session: first });
  });

  it('a project whose folder is gone: the shell starts in the home folder, and the page says why', async () => {
    const page = await setup({ shellStart: { kind: 'project', project: 'p_gone000001' } });
    await page.opened(1);
    expect(page.calls('terminal.open').map(c => c['start'])).toEqual([
      { kind: 'project', project: 'p_gone000001' },
      { kind: 'home' },
    ]);
    expect(page.module.notices.join(' ')).toContain('the shell started in the home folder');
  });

  it('a session ended in another view (End there, `devtab terminal end`): its pane closes here too, with a line', async () => {
    const page = await setup();
    const session = await page.opened(1);
    // Ended by someone else: the page's stream ends with `ended`.
    await page.backend.end(session);
    await settle(() => expect(page.module.state().tabs).toHaveLength(0));
    expect(page.module.notices.join(' ')).toContain('was ended in another view');
    // Not ended again by the page, nor kept to reopen.
    expect(page.calls('terminal.end')).toHaveLength(1);
  });

  it('a session ended while the companion stops (its state cannot be read): the pane keeps the line', async () => {
    const page = await setup();
    const session = await page.opened(1);
    page.backend.state = () => Promise.reject(new Error('not running'));
    await page.backend.end(session);
    await settle(() => expect(page.module.ended.get(1)).toEqual({ kind: 'ended' }));
    expect(page.module.state().tabs).toHaveLength(1);
  });

  it('split_uses_like: the pane split from pane 1 opens where pane 1’s session is', async () => {
    const page = await setup();
    const first = await page.opened(1);
    page.module.act({ action: 'split', direction: 'right' });
    await settle(() => expect(page.calls('terminal.open')).toHaveLength(2));
    expect(page.calls('terminal.open')[1]!['start']).toEqual({ kind: 'like', session: first });
    await page.opened(2);
  });

  it('replies_only_from_lead: the terminal’s answers go to the program only while this view leads', async () => {
    const page = await setup();
    const session = await page.opened(1);
    // Another view of the session types: it leads now.
    let other = '';
    page.backend.attach(session, null, part => {
      if (part.kind === 'start') other = part.attachment;
    });
    await settle(() => expect(other).not.toBe(''));
    await page.backend.input(other, new Uint8Array([13]));
    await settle(() => expect(page.module.bound.get(1)?.lead).toBe(false));
    const inputs = () => page.calls('terminal.input').filter(c => c['attachment'] !== other);
    page.module.replies.set(1, new TextEncoder().encode('\x1b[1;1R'));
    page.backend.output(session, '\x1b[6n');
    await settle(() => expect(page.module.text(1)).toContain('\x1b[6n'));
    expect(inputs()).toEqual([]);
    // This view types: it leads again, and the next answer goes.
    page.typed('a');
    await settle(() => expect(page.module.bound.get(1)?.lead).toBe(true));
    page.module.replies.set(1, new TextEncoder().encode('\x1b[2;2R'));
    page.backend.output(session, '\x1b[6n');
    await settle(() => expect(inputs().map(c => atob(String(c['data'])))).toEqual(['a', '\x1b[2;2R']));
  });

  it('a shell the companion cannot open: too many sessions — the line, and the pane closes', async () => {
    const page = await setup({ limits: { maxSessions: 1 } });
    await page.opened(1);
    page.module.act({ action: 'split', direction: 'right' });
    await settle(() =>
      expect(page.module.notices).toContain(
        'As many terminal sessions as the companion allows are open (1). Close one to open another.',
      ),
    );
    await settle(() => expect(page.module.state().tabs[0]!.panes).toEqual([1]));
  });
});

describe('the keys', () => {
  it('typing_goes_to_focused: focus on pane 2, the key a — input on pane 2’s attachment', async () => {
    const page = await setup();
    await page.opened(1);
    page.module.act({ action: 'split', direction: 'right' });
    await page.opened(2);
    page.module.act({ action: 'focusPane', pane: 2 });
    page.typed('a');
    await settle(() => expect(page.module.text(2)).toBe('$ a'));
    const attachments = page.calls('terminal.attach');
    expect(attachments).toHaveLength(2);
    const input = page.calls('terminal.input');
    expect(input).toHaveLength(1);
    expect(atob(String(input[0]!['data']))).toBe('a');
    expect(page.module.text(1)).toBe('$ ');
  });

  it('watch_types_nothing: watching a session of `devtab run`, 20 keys — no input at all', async () => {
    const page = await setup({ position: 'watch' });
    page.backend.personSession('vim', 'hello from vim');
    page.module.measure(1);
    // The choice over the new pane: the person's session.
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Open' })));
    await settle(() => expect(page.module.text(1)).toBe('hello from vim'));
    expect(page.module.bound.get(1)).toMatchObject({ origin: 'person', input: false });
    for (let i = 0; i < 20; i++) page.key('x', 'KeyX');
    await vi.advanceTimersByTimeAsync(BUSY_REFRESH_DELAY_MS);
    expect(page.calls('terminal.input')).toEqual([]);
    expect(page.calls('terminal.open')).toEqual([]);
  });

  it('watch: refusing the choice closes the new pane', async () => {
    const page = await setup({ position: 'watch' });
    page.module.measure(1);
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Cancel' })));
    await settle(() => expect(page.module.state().tabs).toEqual([]));
    expect(page.root.textContent).toContain('No sessions to watch yet.');
  });
});

describe('how a program’s end leaves its pane (seam ShellExitPolicy)', () => {
  it('exit_zero_closes: `exit` — the pane closes and the session’s record goes', async () => {
    const page = await setup();
    const session = await page.opened(1);
    page.typed('exit\r');
    await settle(() => expect(page.closeActs()).toEqual([{ action: 'closePane', pane: 1 }]));
    await settle(() => expect(page.calls('terminal.end')).toEqual([{ session }]));
  });

  it('exit_code_strip: `fail` (code 3) — the line with the code; Enter — a new shell in the pane, the line goes', async () => {
    const page = await setup();
    await page.opened(1);
    page.typed('fail\r');
    await settle(() => expect(page.module.ended.get(1)).toEqual({ kind: 'exit', code: 3 }));
    expect(page.closeActs()).toEqual([]);
    page.key('Enter', 'Enter');
    await settle(() => expect(page.calls('terminal.open')).toHaveLength(2));
    expect(page.calls('terminal.open')[1]!['start']).toEqual({ kind: 'home' });
    await settle(() => expect(page.module.endings.at(-1)).toEqual({ pane: 1, ended: null }));
  });

  it('restart_strip: attaching to a session the companion no longer has — «no longer running»', async () => {
    const page = await setup();
    await page.opened(1);
    page.section.sessions()!.openSession({
      session: 't_aaaaaaaaaz',
      origin: 'page',
      title: 'sh',
      state: 'running',
      busy: false,
      columns: 80,
      rows: 24,
      end: 0,
      startedMs: 0,
      viewers: 1,
    });
    await settle(() => expect(page.module.endings.at(-1)).toEqual({ pane: 2, ended: { kind: 'restart' } }));
  });
});

describe('closing (seam ClosePolicy)', () => {
  it('detach_keeps_session: «Detach pane» with `whenClosed: end` — detached, the pane closed, no end', async () => {
    const page = await setup({ stored: { whenClosed: 'end' } });
    await page.opened(1);
    page.prefix('d', 'KeyD');
    await settle(() => expect(page.closeActs()).toEqual([{ action: 'closePane', pane: 1 }]));
    await settle(() => expect(page.backend.calls.filter(c => c.method === 'terminal.attach')).toHaveLength(1));
    expect(page.calls('terminal.end')).toEqual([]);
    expect(page.stack()).toHaveLength(1);
  });

  it('close_keeps_by_default: keep, a program running — no question; detached; then a tab of 3 panes — one entry of 3', async () => {
    const page = await setup();
    const first = await page.opened(1);
    await page.busy(1);
    page.module.emit({ name: 'pane-close-request', detail: { pane: 1, reason: 'button' } });
    await settle(() => expect(page.closeActs()).toEqual([{ action: 'closePane', pane: 1 }]));
    expect(page.question()).toBeNull();
    expect(page.calls('terminal.end')).toEqual([]);
    expect(page.stack()).toEqual([{ sessions: [first], kind: 'pane', title: 'sh' }]);
    page.module.act({ action: 'newTab' });
    await page.opened(2);
    page.module.act({ action: 'split', direction: 'right' });
    await page.opened(3);
    page.module.act({ action: 'split', direction: 'down' });
    await page.opened(4);
    page.prefix('&', 'Digit7', true);
    await settle(() => expect(page.module.state().tabs).toEqual([]));
    expect(page.calls('terminal.end')).toEqual([]);
    expect(page.stack().map(e => [e.kind, e.sessions.length])).toEqual([
      ['pane', 1],
      ['tab', 3],
    ]);
  });

  it('close_ends_when_set: end, a program running — the question; Cancel closes nothing; End closes and ends', async () => {
    const page = await setup({ stored: { whenClosed: 'end' } });
    const session = await page.opened(1);
    await page.busy(1);
    page.module.emit({ name: 'pane-close-request', detail: { pane: 1, reason: 'button' } });
    await settle(() => expect(page.question()?.textContent).toContain('End this session? sh is still running.'));
    page.answer('Cancel');
    await settle(() => expect(page.question()).toBeNull());
    expect(page.closeActs()).toEqual([]);
    page.module.emit({ name: 'pane-close-request', detail: { pane: 1, reason: 'button' } });
    await settle(() => expect(page.question()).not.toBeNull());
    page.answer('End');
    await settle(() => expect(page.calls('terminal.end')).toEqual([{ session }]));
    expect(page.closeActs()).toEqual([{ action: 'closePane', pane: 1 }]);
    expect(page.stack()).toEqual([]);
  });

  it('end_pane_asks: keep, a program running, «End session and close pane» — the question; End ends', async () => {
    const page = await setup();
    const session = await page.opened(1);
    await page.busy(1);
    page.prefix('X', 'KeyX', true);
    await settle(() => expect(page.question()).not.toBeNull());
    page.answer('End');
    await settle(() => expect(page.calls('terminal.end')).toEqual([{ session }]));
  });

  it('close_without_asking: end and nothing running, or `confirmClose` off — closed and ended at once', async () => {
    const quiet = await setup({ stored: { whenClosed: 'end' } });
    const one = await quiet.opened(1);
    quiet.module.emit({ name: 'pane-close-request', detail: { pane: 1, reason: 'button' } });
    await settle(() => expect(quiet.calls('terminal.end')).toEqual([{ session: one }]));
    expect(quiet.question()).toBeNull();
    act(() => quiet.section.dispose());
    const unasked = await setup({ stored: { whenClosed: 'end', confirmClose: false } });
    const two = await unasked.opened(1);
    await unasked.busy(1);
    unasked.module.emit({ name: 'pane-close-request', detail: { pane: 1, reason: 'button' } });
    await settle(() => expect(unasked.calls('terminal.end')).toEqual([{ session: two }]));
    expect(unasked.question()).toBeNull();
  });

  it('before_unload: a program running — Chrome is not asked with keep; it is with end', async () => {
    const keep = await setup();
    await keep.busy(1);
    const kept = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(kept);
    expect(kept.defaultPrevented).toBe(false);
    act(() => keep.section.dispose());
    const end = await setup({ stored: { whenClosed: 'end' } });
    await end.busy(1);
    await settle(() => expect(end.section.sessions()?.guarded()).toBe(true));
    const ended = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(ended);
    expect(ended.defaultPrevented).toBe(true);
  });

  it('chrome_tab_never_ends: end, a program running, `pagehide` — no session ends', async () => {
    const page = await setup({ stored: { whenClosed: 'end' } });
    await page.busy(1);
    window.dispatchEvent(new Event('pagehide'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(page.calls('terminal.end')).toEqual([]);
  });

  it('pro_keeps: Pro and no stored record — closing detaches (`whenClosed` is `keep` by default)', async () => {
    const page = await setup();
    await page.opened(1);
    page.prefix('x', 'KeyX');
    await settle(() => expect(page.closeActs()).toEqual([{ action: 'closePane', pane: 1 }]));
    expect(page.calls('terminal.end')).toEqual([]);
    expect(page.stack()).toHaveLength(1);
  });
});

describe('reopening a closed terminal', () => {
  it('reopen_closed: a pane (t1), a tab (t2, t3), t2 ended — t3 first, then t1, then «Nothing to reopen.»', async () => {
    const page = await setup();
    const t1 = await page.opened(1);
    page.module.act({ action: 'newTab' });
    const t2 = await page.opened(2);
    page.module.act({ action: 'split', direction: 'right' });
    const t3 = await page.opened(3);
    page.module.emit({ name: 'pane-close-request', detail: { pane: 1, reason: 'button' } });
    await settle(() => expect(page.stack()).toHaveLength(1));
    page.prefix('&', 'Digit7', true);
    await settle(() => expect(page.stack()).toHaveLength(2));
    await page.backend.end(t2);
    const opens = page.calls('terminal.open').length;
    page.prefix('u', 'KeyU');
    await settle(() => expect(page.calls('terminal.attach').at(-1)).toEqual({ session: t3 }));
    page.prefix('u', 'KeyU');
    await settle(() => expect(page.calls('terminal.attach').at(-1)).toEqual({ session: t1 }));
    expect(page.calls('terminal.open')).toHaveLength(opens);
    page.prefix('u', 'KeyU');
    await settle(() => expect(page.module.notices).toContain('Nothing to reopen.'));
  });

  it('exited_while_closed: reopened, its session exited with 0 — the pane stays with the line and the sentence', async () => {
    const page = await setup();
    const t1 = await page.opened(1);
    page.module.emit({ name: 'pane-close-request', detail: { pane: 1, reason: 'button' } });
    await settle(() => expect(page.stack()).toHaveLength(1));
    page.backend.exit(t1, 0);
    page.prefix('u', 'KeyU');
    await settle(() => expect(page.module.endings.at(-1)?.ended).toEqual({ kind: 'exit', code: 0 }));
    const pane = page.module.endings.at(-1)!.pane;
    expect(page.module.state().tabs.some(t => t.panes.includes(pane))).toBe(true);
    expect(page.module.notices).toContain(
      'sh exited with code 0 while this terminal was closed. Press Enter to start a new shell here.',
    );
  });
});

describe('the free edition', () => {
  it('free_ends_on_close: stored keep, a program running — the question; End ends; nothing remembered; the record untouched', async () => {
    const page = await setup({ edition: 'free', stored: { whenClosed: 'keep' } });
    const session = await page.opened(1);
    await page.busy(1);
    page.module.emit({ name: 'pane-close-request', detail: { pane: 1, reason: 'button' } });
    await settle(() => expect(page.question()?.textContent).toContain('End this session?'));
    page.answer('End');
    await settle(() => expect(page.calls('terminal.end')).toEqual([{ session }]));
    expect(page.stack()).toEqual([]);
    expect(page.saved).toEqual([]);
  });

  it('free_reopen_and_detach_say_pro: «Reopen closed terminal» and «Detach pane» — the quiet Pro line, nothing attached or detached', async () => {
    const page = await setup({ edition: 'free' });
    await page.opened(1);
    const attaches = page.calls('terminal.attach').length;
    page.prefix('u', 'KeyU');
    await settle(() =>
      expect(page.root.querySelector('[data-terminal-notice]')?.textContent).toBe(
        'Keeping sessions after closing is part of Pro.',
      ),
    );
    page.prefix('d', 'KeyD');
    await vi.advanceTimersByTimeAsync(10);
    expect(page.root.querySelector('[data-terminal-notice]')?.textContent).toBe(
      'Keeping sessions after closing is part of Pro.',
    );
    expect(page.closeActs()).toEqual([]);
    expect(page.calls('terminal.attach')).toHaveLength(attaches);
    expect(page.backend.calls.filter(c => c.method === 'terminal.state').length).toBeGreaterThan(0);
  });
});

describe('sessions without a view', () => {
  it('without_view_list: three sessions, one in a pane — «2 sessions without a view»; Open — a new tab attached, no open', async () => {
    const page = await setup();
    await page.opened(1);
    const a = await page.backend.open(80, 24, { kind: 'home' });
    const b = await page.backend.open(80, 24, { kind: 'home' });
    const strip = await settle(() => screen.getByRole('button', { name: '2 sessions without a view' }));
    const opens = page.calls('terminal.open').length;
    fireEvent.click(strip);
    const items = await settle(() => {
      const found = [...page.root.querySelectorAll('[data-session]')].map(li => li.getAttribute('data-session'));
      expect(found).toHaveLength(2);
      return found;
    });
    expect(items.sort()).toEqual([a.session, b.session].sort());
    fireEvent.click(screen.getAllByRole('button', { name: 'Open' })[0]!);
    await settle(() => expect(page.module.acts.filter(x => x.action === 'newTab')).toHaveLength(1));
    await settle(() => expect(page.calls('terminal.attach').at(-1)).toEqual({ session: items[0] }));
    expect(page.calls('terminal.open')).toHaveLength(opens);
    await settle(() => expect(screen.getByRole('button', { name: '1 session without a view' })).toBeTruthy());
  });

  it('free: «Open» on a page’s session no tab shows says restoring is Pro’s; one of `devtab run` opens', async () => {
    const page = await setup({ edition: 'free' });
    await page.opened(1);
    await page.backend.open(80, 24, { kind: 'home' });
    page.backend.personSession('htop', 'top');
    fireEvent.click(await settle(() => screen.getByRole('button', { name: '2 sessions without a view' })));
    const [mine, person] = await settle(() => {
      const found = [...page.root.querySelectorAll('[data-session]')];
      expect(found).toHaveLength(2);
      return found;
    });
    const attaches = page.calls('terminal.attach').length;
    fireEvent.click(mine!.querySelector('button')!);
    await settle(() =>
      expect(page.root.querySelector('[data-terminal-notice]')?.textContent).toBe(
        'Bringing terminals back after closing the tab is part of Pro.',
      ),
    );
    expect(page.calls('terminal.attach')).toHaveLength(attaches);
    fireEvent.click(await settle(() => screen.getByRole('button', { name: '2 sessions without a view' })));
    const again = await settle(() => {
      const found = page.root.querySelector(`[data-session="${person!.getAttribute('data-session')}"] button`);
      expect(found).not.toBeNull();
      return found!;
    });
    fireEvent.click(again);
    await settle(() => expect(page.calls('terminal.attach')).toHaveLength(attaches + 1));
  });
});

describe('the font', () => {
  it('bigger, smaller, reset: the module’s size at once and the setting kept', async () => {
    const page = await setup();
    await page.opened(1);
    page.key('=', 'Equal', { ctrlKey: true });
    page.key('=', 'Equal', { ctrlKey: true });
    page.key('-', 'Minus', { ctrlKey: true });
    page.key('0', 'Digit0', { ctrlKey: true });
    expect(page.saved).toEqual([{ fontSize: 14 }, { fontSize: 15 }, { fontSize: 14 }, { fontSize: 13 }]);
    expect(page.module.options.filter(o => 'fontSize' in o && Object.keys(o).length === 1)).toEqual([
      { fontSize: 14 },
      { fontSize: 15 },
      { fontSize: 14 },
      { fontSize: 13 },
    ]);
  });
});
