/**
 * The terminal page's attention (step 25) through the section, over the fake terminal of seam `TerminalBackend` and
 * the fake module: recording stand-ins for Web Notifications, the BroadcastChannel and the port to the service worker
 * (never the real ones). A program's event in a pane out of view marks it, counts it for the title, shows a system
 * notification and asks the companion for one; a click on the companion's notification selects the pane and brings the
 * terminal forward (reveal_selects); `terminal:mute`; the companion's marks for a new shell; the free edition.
 */
import { toldWhenAway } from './attention/policy';
import { DEFAULT_ATTENTION_SETTINGS } from './attention/settings';
import { shownVisibleFocused } from './attention/view';
import { fakeTerminal } from './backend/fake';
import { fakeModule } from './fakeModule';
import { startSection } from './section';
import { DEFAULT_TERMINAL_SETTINGS } from './settings';
import { createToasts } from '../shared/attentionToasts';
import { settle } from '../test/settle';
import { act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus } from '../projects/backend';
import type { AttentionBroadcast } from '../shared/attentionWire';
import type { FromTerminal, ToTerminal } from '../shared/terminalProtocol';
import type { NotificationApi } from './attention/channels/chrome';
import type { TerminalNoticesSeen } from './attention/seen';
import type { TerminalAttentionSettings } from './attention/settings';
import type { FakeTerminalOptions } from './backend/fake';
import type { TerminalNotified } from './backend/types';
import type { TerminalSection } from './section';
import type { TerminalSettings } from './settings';
import type { PaneSignal } from '@extension/terminal-wasm';

const READY: ConnectionStatus = { state: 'ready', connecting: false, companion: '0.9.0' };

let started: TerminalSection[] = [];
const hasFocus = document.hasFocus.bind(document);

beforeEach(() => {
  vi.useFakeTimers();
  // The page is seen and the window has no focus: a pane is not in view.
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  document.hasFocus = () => false;
});
afterEach(() => {
  for (const section of started) act(() => section.dispose());
  started = [];
  cleanup();
  document.body.innerHTML = '';
  sessionStorage.clear();
  document.hasFocus = hasFocus;
  vi.useRealTimers();
});

interface Setup extends FakeTerminalOptions {
  edition?: 'pro' | 'free';
  attention?: Partial<TerminalAttentionSettings>;
}

const setup = async ({ edition = 'pro', attention = {}, ...options }: Setup = {}) => {
  const backend = fakeTerminal(options);
  const answers: TerminalNotified[] = [];
  const notify = backend.notify;
  backend.notify = params =>
    notify(params).then(answer => {
      answers.push(answer);
      return answer;
    });
  const module = fakeModule();
  const root = document.createElement('div');
  document.body.append(root);
  const pro = edition === 'pro';
  const settings: TerminalSettings = {
    ...DEFAULT_TERMINAL_SETTINGS,
    attention: { ...DEFAULT_ATTENTION_SETTINGS, ...attention },
  };
  const posted: FromTerminal[] = [];
  const seen: Array<Partial<TerminalNoticesSeen>> = [];
  const fronted: Array<[number, number]> = [];
  const broadcast: AttentionBroadcast[] = [];
  const ports: unknown[] = [];
  const notifications: Array<{ title: string; options: NotificationOptions }> = [];
  const Notifications = class {
    static permission: NotificationPermission = 'granted';
    onclick: (() => void) | null = null;
    constructor(title: string, options: NotificationOptions) {
      notifications.push({ title, options });
    }
    close() {}
  } as unknown as NotificationApi;
  const section = startSection({
    backend,
    start: () => Promise.resolve(READY),
    switchInPage: { current: () => pro, subscribe: () => () => undefined },
    edition: {
      current: () => ({
        terminalLayoutPresets: pro,
        terminalKeepOnClose: pro,
        terminalRestoreAfterClose: pro,
        terminalAttention: pro,
      }),
    },
    startModule: () => Promise.resolve(module),
    post: message => posted.push(message),
    keep: () => undefined,
    write: () => Promise.resolve(),
    root,
    win: window,
    parent: window,
    hidePlaceholder: () => undefined,
    mac: false,
    settings: { current: () => settings, subscribe: () => () => undefined, save: () => Promise.resolve() },
    now: () => module.clock.now,
    schedule: task => queueMicrotask(task),
    timers: { setTimeout: (run, ms) => setTimeout(run, ms), clearTimeout: t => clearTimeout(t as number) },
    attention: {
      view: shownVisibleFocused,
      policy: toldWhenAway,
      notifications: Notifications,
      broadcast: () =>
        ({
          postMessage: (m: AttentionBroadcast) => broadcast.push(m),
          close: () => undefined,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as BroadcastChannel,
      runtime: {
        connect: () =>
          ({
            postMessage: (m: unknown) => ports.push(m),
            onDisconnect: { addListener: () => undefined },
            disconnect: () => undefined,
          }) as unknown as chrome.runtime.Port,
      },
      currentTab: () => Promise.resolve({ tabId: 7, windowId: 3 }),
      front: (tabId, windowId) => {
        fronted.push([tabId, windowId]);
        return Promise.resolve();
      },
      keepSeen: change => seen.push(change),
      toasts: go => createToasts({ doc: document, words: () => ({ go: 'Go', close: '×', more: n => `+${n}` }), go }),
      page: 'p1',
      clock: () => 5_000,
    },
  });
  module.onEvent = event => section.onModuleEvent(event);
  started.push(section);
  await settle(() => expect(section.sessions()).not.toBeNull());
  /** The pane measured, its shell open and bound, its prompt fed. */
  const opened = async (pane = 1) => {
    if (!module.bound.get(pane)) module.measure(pane);
    await settle(() => expect(module.text(pane)).toContain('$ '));
    return module.bound.get(pane)!.session;
  };
  const signal = (pane: number, s: PaneSignal) =>
    act(() => section.onModuleEvent({ name: 'pane-signal', detail: { pane, tab: 1, signal: s } }));
  const say = (data: ToTerminal) =>
    act(() => window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: window })));
  const calls = (method: string) =>
    backend.calls.filter(c => c.method === method).map(c => c.params as Record<string, unknown>);
  return {
    backend,
    module,
    root,
    posted,
    seen,
    fronted,
    broadcast,
    ports,
    notifications,
    answers,
    opened,
    signal,
    say,
    calls,
  };
};

describe('the terminal’s attention on the page', () => {
  it('a command that finished out of view: marked, counted, a system notification, the companion asked (no words)', async () => {
    const page = await setup({ attention: { chrome: true, companion: true } });
    const session = await page.opened();
    page.signal(1, { kind: 'finished', seconds: 12, code: 0 });
    expect(page.module.marks.get(1)).toMatchObject({ attention: 'finished' });
    expect(page.posted).toContainEqual({ type: 'terminal/attention', on: true, count: 1 });
    expect(page.ports).toContainEqual({ type: 'count', count: 1, since: 5_000 });
    expect(page.notifications).toEqual([
      { title: 'Terminal', options: expect.objectContaining({ tag: `devtab-terminal-${session}`, silent: true }) },
    ]);
    // The page is not focused: the notification over the pages goes to the page that is seen.
    expect(page.broadcast.at(-1)).toMatchObject({ type: 'show', notice: { id: 'p1:1', tabId: 7, windowId: 3 } });
    await settle(() =>
      expect(page.calls('terminal.notify')).toEqual([{ session, kind: 'finished', seconds: 12, code: 0 }]),
    );
    await settle(() => expect(page.seen).toContainEqual({ menuBar: 'running' }));
  });

  it('reveal_selects: a click on the companion’s notification selects the pane and brings the terminal forward', async () => {
    const page = await setup({ attention: { companion: true } });
    await page.opened();
    page.module.act({ action: 'newTab' });
    await page.opened(2);
    page.signal(1, { kind: 'notify', source: 'osc777', title: 'Build', body: 'Done', when: 'always' });
    await settle(() => expect(page.answers).toHaveLength(1));
    const acts = page.module.acts.length;
    expect(page.backend.reveal('n_unknown')).toBe(false);
    await act(() => Promise.resolve());
    expect(page.module.acts).toHaveLength(acts);
    act(() => void page.backend.reveal(page.answers[0]!.notice));
    await settle(() => expect(page.module.acts.slice(acts)).toContainEqual({ action: 'focusPane', pane: 1 }));
    expect(page.module.acts.slice(acts)).toContainEqual({ action: 'selectTab', index: 0 });
    expect(page.fronted).toEqual([[7, 3]]);
    expect(page.posted).toContainEqual({ type: 'terminal/navigate', hash: '#/terminal' });
  });

  it('`terminal:mute` mutes the focused pane: its mark stays, nothing else is told', async () => {
    const page = await setup({ attention: { chrome: true } });
    await page.opened();
    page.say({ type: 'terminal/command', id: 'terminal:mute' });
    expect(page.module.marks.get(1)).toMatchObject({ muted: true });
    expect(page.module.notices).toContain('Notifications for this terminal are muted.');
    page.signal(1, { kind: 'finished', seconds: 60, code: 1 });
    expect(page.module.marks.get(1)).toMatchObject({ attention: 'failed', muted: true });
    expect(page.notifications).toHaveLength(0);
    expect(page.posted.filter(m => m.type === 'terminal/attention')).toEqual([]);
  });

  it('the section hidden under another section: a pane of the selected tab is out of view', async () => {
    document.hasFocus = () => true;
    const page = await setup();
    await page.opened();
    page.signal(1, { kind: 'finished', seconds: 60, code: 0 });
    expect(page.module.marks.get(1)).toMatchObject({ attention: null });
    page.say({ type: 'terminal/shown', shown: false });
    page.signal(1, { kind: 'finished', seconds: 60, code: 0 });
    expect(page.module.marks.get(1)).toMatchObject({ attention: 'finished' });
    page.say({ type: 'terminal/shown', shown: true });
    expect(page.module.marks.get(1)).toMatchObject({ attention: null });
  });

  it('asks the companion to mark the shells it starts when the person chose it, and keeps its answer', async () => {
    const page = await setup({ attention: { shellMarks: 'companion' } });
    await page.opened();
    expect(page.calls('terminal.open')[0]).toMatchObject({ shellMarks: true });
    await settle(() => expect(page.seen).toContainEqual({ shell: { title: expect.any(String), marks: 'on' } }));
    expect(page.seen).toContainEqual({ offer: 'offered' });
  });

  it('free_edition: no marks, no channel, no companion; `terminal:mute` is a quiet line of Pro', async () => {
    const page = await setup({
      edition: 'free',
      attention: { chrome: true, companion: true, shellMarks: 'companion' },
    });
    await page.opened();
    page.signal(1, { kind: 'finished', seconds: 60, code: 0 });
    page.signal(1, { kind: 'notify', source: 'osc9', title: '', body: 'Build finished', when: 'invisible' });
    expect(page.module.markings).toEqual([]);
    expect(page.notifications).toEqual([]);
    expect(page.ports).toEqual([]);
    expect(page.broadcast).toEqual([]);
    expect(page.calls('terminal.notify')).toEqual([]);
    expect(page.calls('terminal.open')[0]).not.toHaveProperty('shellMarks');
    page.say({ type: 'terminal/command', id: 'terminal:mute' });
    await settle(() => expect(page.root.textContent).toContain('Notifications about terminals are part of Pro.'));
  });
});
