/**
 * The terminal's layout between visits on the terminal page (../section.tsx over ./memory.ts): one profile — one
 * companion (the fake terminal of seam `TerminalBackend`, the scripted companion's shell), one chrome.storage.local,
 * one set of Web Locks — and pages opened and closed in it, each its own Chrome tab (its sessionStorage) and module
 * (../fakeModule.ts), on fake timers and counted turns. A change is kept after the pause; a reload brings the tab's own
 * layout and its sessions back in both editions; a closed tab's layout is taken over by the next page with Pro and its
 * sessions ended without it; a gone session is the pane's line; a cut connection goes on where the pane was fed; the
 * lines over the workspace and their ×; and a module that stops before its first frame, which leaves all of it alone.
 */
import { fakeChannels, fakeLocks } from './fakeLocks';
import { webLocks, whileTabOpen, WORKSPACE_KEY } from './holders';
import { LAYOUT_SAVE_DELAY_MS } from './memory';
import { layoutAndLiveSessions, layoutWithNewShells, moduleLayoutOf, panesOf } from './restore';
import { layoutStore, TERMINAL_LAYOUTS_KEY } from './store';
import { TOLD_LIFETIME_KEY, toldLifetime } from './told';
import { fakeStorage } from '../../test/fakes';
import { idle, settle } from '../../test/settle';
import { toldWhenAway } from '../attention/policy';
import { shownVisibleFocused } from '../attention/view';
import { fakeTerminal } from '../backend/fake';
import { fakeModule } from '../fakeModule';
import { closedStack } from '../reopen';
import { startSection } from '../section';
import { DEFAULT_TERMINAL_SETTINGS } from '../settings';
import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus } from '../../projects/backend';
import type { FakeTerminalOptions } from '../backend/fake';
import type { TerminalEdition, TerminalSection } from '../section';
import type { TerminalLayout } from './store';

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
const KEYS = { direct: new Map(), after: new Map() };

let started: TerminalSection[] = [];

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const section of started) act(() => section.dispose());
  started = [];
  cleanup();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

let tabs = 0;
/** A Chrome tab: its id and its sessionStorage. */
const chromeTab = () => {
  const rows = new Map<string, string>();
  return {
    id: ++tabs,
    rows,
    getItem: (k: string) => rows.get(k) ?? null,
    setItem: (k: string, v: string) => void rows.set(k, v),
  };
};
type ChromeTab = ReturnType<typeof chromeTab>;

interface PageOptions {
  edition?: 'pro' | 'free';
  /** The Chrome tab the page opens in; a new one when absent. */
  tab?: ChromeTab;
  /** Whether the line about the sessions' lifetime is shown (absent: not followed). */
  lifetime?: boolean;
  /** False: the terminal is `off`, no workspace is waited for. */
  workspace?: boolean;
  /** The page opens on the sessions' place (step 23): no workspace is waited for. */
  initialPlace?: 'sessions';
  /** Step 25: the page tells about programs (in view and when, nothing told outside) — its panes can be muted. */
  attention?: boolean;
  /** A project's terminal panel (specs/project-switching.md §6): a closed tab's layout with new shells without Pro. */
  project?: boolean;
}

const profile = (options: FakeTerminalOptions = {}) => {
  const backend = fakeTerminal(options);
  const storage = fakeStorage();
  /** chrome.storage.session: the tab that last held each workspace. */
  const session = fakeStorage();
  const locks = fakeLocks();
  const channels = fakeChannels();
  /** The Chrome tabs open now. */
  const openTabs = new Set<number>();
  /** A page's holders: its Web Locks and channel, and the Chrome tab it is in (null: outside one). */
  const holdersIn = (tab: number | null, channel = channels.open()) =>
    whileTabOpen(
      webLocks(
        () => locks.locks,
        () => channel,
      ),
      () => ({ current: () => Promise.resolve(tab), isOpen: id => Promise.resolve(openTabs.has(id)) }),
      () => session.area,
    );
  /** The test's own reader of the record (a page of its own, outside a tab). */
  const store = layoutStore({ area: storage.area, holders: holdersIn(null) });
  let clock = 1_000;
  /** The writes of the layouts' record. */
  let writes = 0;
  const set = storage.area.set.bind(storage.area);
  storage.area.set = (items => {
    if (TERMINAL_LAYOUTS_KEY in items) writes++;
    return set(items);
  }) as typeof storage.area.set;
  const record = () =>
    storage.rows.get(TERMINAL_LAYOUTS_KEY) as
      { version: number; layouts: Record<string, TerminalLayout>; detached: string[] } | undefined;
  const calls = (method: string) =>
    backend.calls.filter(c => c.method === method).map(c => c.params as Record<string, unknown>);

  const open = async ({
    edition = 'pro',
    tab = chromeTab(),
    lifetime,
    workspace: shown = true,
    initialPlace,
    attention,
    project,
  }: PageOptions = {}) => {
    const module = fakeModule();
    openTabs.add(tab.id);
    // The page's own holders: its channel goes with it.
    const channel = channels.open();
    const holders = holdersIn(tab.id, channel);
    const pageStore = layoutStore({ area: storage.area, holders });
    const root = document.createElement('div');
    document.body.append(root);
    const closedRows = new Map<string, string>();
    let stop: (error: unknown) => void = () => undefined;
    const section = startSection({
      backend,
      start: () => Promise.resolve(READY),
      switchInPage: { current: () => edition === 'pro', subscribe: () => () => undefined },
      edition: { current: () => EDITIONS[edition] },
      startModule: stopped => {
        stop = stopped;
        return Promise.resolve(module);
      },
      post: () => undefined,
      keep: () => undefined,
      write: () => Promise.resolve(),
      root,
      win: window,
      parent: null,
      hidePlaceholder: () => undefined,
      mac: false,
      settings: {
        current: () => DEFAULT_TERMINAL_SETTINGS,
        subscribe: () => () => undefined,
        save: () => Promise.resolve(),
      },
      keys: { current: () => KEYS },
      closed: closedStack({ getItem: k => closedRows.get(k) ?? null, setItem: (k, v) => void closedRows.set(k, v) }),
      layout: {
        store: pageStore,
        holders,
        policy: layoutAndLiveSessions,
        ...(project && { shape: layoutWithNewShells, others: true }),
      },
      tabStorage: tab,
      ...(lifetime !== undefined && {
        toldLifetime: toldLifetime({ area: storage.area, onChanged: storage.onChanged }),
      }),
      ...(attention && { attention: { view: shownVisibleFocused, policy: toldWhenAway } }),
      clock: () => clock,
      now: () => module.clock.now,
      schedule: task => queueMicrotask(task),
      timers: { setTimeout: (run, ms) => setTimeout(run, ms), clearTimeout: t => clearTimeout(t as number) },
      ...(initialPlace && { initialPlace }),
    });
    module.onEvent = event => section.onModuleEvent(event);
    started.push(section);
    const workspace = () => tab.rows.get(WORKSPACE_KEY) ?? '';
    /** The pane measured (the module's first frame), its shell open and its prompt fed. */
    const opened = async (pane = 1) => {
      if (!module.bound.get(pane)) module.measure(pane);
      await settle(() => expect(module.text(pane)).toContain('$ '));
      return module.bound.get(pane)?.session ?? '';
    };
    /** The layout written as it is now (the pause after the last change passed). */
    const kept = async () => {
      await act(() => vi.advanceTimersByTimeAsync(LAYOUT_SAVE_DELAY_MS));
      await settle(() => expect(record()?.layouts[workspace()]).toBeDefined());
      return record()!.layouts[workspace()]!;
    };
    /**
     * The Chrome tab closes or reloads: the page goes (its hold with it). `tabStays`: only the page goes — the tab
     * shows another section, or Memory Saver unloaded it.
     */
    const close = ({ tabStays = false } = {}) => {
      act(() => {
        window.dispatchEvent(new Event('pagehide'));
        section.dispose();
      });
      channel.close();
      if (!tabStays) openTabs.delete(tab.id);
      started = started.filter(s => s !== section);
    };
    const line = (kind: string) => root.querySelector<HTMLElement>(`[data-terminal-line="${kind}"]`);
    const closeActs = () => module.acts.filter(a => a.action === 'closePane' || a.action === 'closeTab');
    if (shown && !initialPlace) await settle(() => expect(section.sessions()).not.toBeNull());
    return {
      module,
      root,
      section,
      tab,
      workspace,
      opened,
      kept,
      close,
      line,
      closeActs,
      /** The module stops before its first frame (the browser has no graphics for it after all). */
      stop: () => act(() => stop(new Error('no frame'))),
    };
  };

  return {
    backend,
    storage,
    locks,
    store,
    record,
    calls,
    open,
    writes: () => writes,
    tick: (ms: number) => (clock += ms),
  };
};

/** The page measured a layout's shown panes and has bound each (the restore is done). */
const restoredPanes = async (page: Awaited<ReturnType<ReturnType<typeof profile>['open']>>, panes: number[]) => {
  await settle(() => expect(page.module.loads).toHaveLength(1));
  await settle(() => expect([...page.module.bound.keys()].sort()).toEqual(panes));
};

describe('keeping the layout', () => {
  it('saves_after_delay: 5 changes in a row — one write, 500 ms after the last', async () => {
    const p = profile();
    const page = await p.open();
    await page.opened(1);
    await page.kept();
    const before = p.writes();
    for (let n = 0; n < 5; n++) {
      act(() => void page.module.act({ action: 'renameTab', title: `name ${n}` }));
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    await act(() => vi.advanceTimersByTimeAsync(LAYOUT_SAVE_DELAY_MS - 100 - 1));
    expect(p.writes()).toBe(before);
    await act(() => vi.advanceTimersByTimeAsync(1));
    await settle(() => expect(p.writes()).toBe(before + 1), 0);
    expect(p.record()!.layouts[page.workspace()]!.tabs[0]!.manualTitle).toBe('name 4');
  });

  it('a pane’s title and its session are kept; the same layout again is not written', async () => {
    const p = profile();
    const page = await p.open();
    const session = await page.opened(1);
    act(() => page.module.emit({ name: 'pane-title', detail: { pane: 1, title: 'vim notes.md' } }));
    const layout = await page.kept();
    expect(layout.tabs[0]!.root).toEqual({ pane: 1, session, title: 'vim notes.md' });
    const writes = p.writes();
    act(() => page.module.emit({ name: 'layout-changed', detail: {} }));
    await act(() => vi.advanceTimersByTimeAsync(LAYOUT_SAVE_DELAY_MS * 2));
    expect(p.writes()).toBe(writes);
  });

  it('the page goes before the pause ends: what waits is written at once', async () => {
    const p = profile();
    const page = await p.open();
    await page.opened(1);
    await page.kept();
    act(() => void page.module.act({ action: 'renameTab', title: 'late' }));
    await act(() => vi.advanceTimersByTimeAsync(10));
    page.close();
    await settle(() => expect(p.record()!.layouts[page.workspace()]!.tabs[0]!.manualTitle).toBe('late'), 5);
  });

  it('an empty workspace (its last tab closed) removes the record', async () => {
    const p = profile();
    const page = await p.open();
    await page.opened(1);
    await page.kept();
    act(() => void page.module.act({ action: 'closeTab' }));
    await act(() => vi.advanceTimersByTimeAsync(LAYOUT_SAVE_DELAY_MS));
    await settle(() => expect(p.record()!.layouts[page.workspace()]).toBeUndefined());
  });
});

describe('the same Chrome tab again (a reload)', () => {
  it('round_trip: 2 tabs, 3 panes with sessions, a manual name — kept equal; `layout_load` gets it without sessions', async () => {
    const p = profile();
    const tab = chromeTab();
    const first = await p.open({ tab });
    await first.opened(1);
    act(() => void first.module.act({ action: 'renameTab', title: 'api' }));
    act(() => void first.module.act({ action: 'newTab' }));
    await first.opened(2);
    act(() => void first.module.act({ action: 'split', direction: 'right' }));
    await first.opened(3);
    const layout = await first.kept();
    expect(layout.tabs.map(t => t.manualTitle)).toEqual(['api', null]);
    first.close();
    expect(await p.store.load(first.workspace())).toEqual(layout);

    const again = await p.open({ tab });
    await restoredPanes(again, [1, 2, 3]);
    expect(again.module.loads[0]).toEqual(moduleLayoutOf(layout));
    expect(JSON.stringify(again.module.loads[0])).not.toContain('session');
  });

  it('a module that stops before its first frame lets the streams go: the sessions run on, the layout stays', async () => {
    const p = profile();
    const tab = chromeTab();
    const first = await p.open({ tab });
    const t1 = await first.opened(1);
    const layout = await first.kept();
    first.close();
    const viewers = () => p.backend.state().then(s => s.sessions.map(x => [x.session, x.state, x.viewers]));
    await settle(async () => expect(await viewers()).toEqual([[t1, 'running', 0]]));

    const again = await p.open({ tab });
    await restoredPanes(again, [1]);
    await settle(async () => expect(await viewers()).toEqual([[t1, 'running', 1]]));
    again.stop();
    await settle(async () => expect(await viewers()).toEqual([[t1, 'running', 0]]));
    await act(() => vi.advanceTimersByTimeAsync(LAYOUT_SAVE_DELAY_MS * 2));
    expect(p.record()!.layouts[again.workspace()]).toEqual(layout);
    again.close();

    // Where it can be drawn, the layout and the session are back.
    const drawn = await p.open({ tab });
    await restoredPanes(drawn, [1]);
    await settle(() => expect(drawn.module.text(1)).toContain('$ '));
    expect(p.calls('terminal.open')).toHaveLength(1);
  });

  it('reload_restores: the tab’s own layout, its sessions alive — attached from the start, no shell opened', async () => {
    const p = profile();
    const tab = chromeTab();
    const first = await p.open({ tab });
    const t1 = await first.opened(1);
    act(() => void first.module.act({ action: 'split', direction: 'right' }));
    const t2 = await first.opened(2);
    await first.kept();
    first.close();
    const opens = p.calls('terminal.open').length;
    const attaches = p.calls('terminal.attach').length;

    const again = await p.open({ tab });
    expect(again.workspace()).toBe(first.workspace());
    await restoredPanes(again, [1, 2]);
    await settle(() => expect(again.module.text(1)).toContain('$ '));
    await settle(() => expect(again.module.text(2)).toContain('$ '));
    expect(p.calls('terminal.attach').slice(attaches)).toEqual([{ session: t1 }, { session: t2 }]);
    again.module.measure(1);
    await settle(() => expect(p.calls('terminal.open')).toHaveLength(opens));
    expect(again.line('restored')).toBeNull();
  });

  it('gone_session_strip: the session is no longer in `state()` — the pane’s «no longer running» line, no attach', async () => {
    const p = profile();
    const tab = chromeTab();
    const first = await p.open({ tab });
    const t1 = await first.opened(1);
    await first.kept();
    first.close();
    p.backend.restart();
    const attaches = p.calls('terminal.attach').length;

    const again = await p.open({ tab });
    await settle(() => expect(again.module.ended.get(1)).toEqual({ kind: 'restart' }));
    expect(again.module.bound.get(1)).toMatchObject({ session: t1, title: 'sh' });
    expect(p.calls('terminal.attach').slice(attaches)).toEqual([]);
    // Enter on the line: a new shell in the pane.
    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    await settle(() => expect(again.module.endings.at(-1)).toEqual({ pane: 1, ended: null }));
    expect(p.calls('terminal.open').at(-1)!['start']).toEqual({ kind: 'home' });
  });

  it('reload_restores_free: the free edition, the tab’s own layout — attached, nothing ended', async () => {
    const p = profile();
    const tab = chromeTab();
    const first = await p.open({ tab, edition: 'free' });
    const t1 = await first.opened(1);
    await first.kept();
    first.close();
    const attaches = p.calls('terminal.attach').length;

    const again = await p.open({ tab, edition: 'free' });
    await restoredPanes(again, [1]);
    expect(p.calls('terminal.attach').slice(attaches)).toEqual([{ session: t1 }]);
    expect(p.calls('terminal.end')).toEqual([]);
    expect(again.line('closed-tab')).toBeNull();
  });

  it('a duplicated Chrome tab (its id held by the open page) starts a workspace of its own', async () => {
    const p = profile();
    const tab = chromeTab();
    const first = await p.open({ tab });
    await first.opened(1);
    await first.kept();
    const copy = chromeTab();
    copy.setItem(WORKSPACE_KEY, first.workspace());
    const duplicate = await p.open({ tab: copy });
    await duplicate.opened(1);
    expect(duplicate.workspace()).not.toBe(first.workspace());
    expect(duplicate.module.loads).toEqual([]);
  });

  for (const edition of ['pro', 'free'] as const)
    it(`a tab still open (another section, Memory Saver), ${edition}: a page in another tab neither takes its layout nor ends its session; back, the layout returns`, async () => {
      const p = profile();
      const tab = chromeTab();
      const a = await p.open({ edition, tab });
      const t1 = await a.opened(1);
      await a.kept();
      a.close({ tabStays: true });

      const b = await p.open({ edition });
      const t2 = await b.opened(1);
      expect(t2).not.toBe(t1);
      expect(b.module.loads).toEqual([]);
      expect(b.line('restored')).toBeNull();
      expect(b.line('closed-tab')).toBeNull();
      expect(p.calls('terminal.end')).toEqual([]);
      expect(p.record()!.layouts[a.workspace()]?.tabs[0]!.root).toMatchObject({ session: t1 });

      const back = await p.open({ edition, tab });
      await restoredPanes(back, [1]);
      expect(back.module.bound.get(1)?.session).toBe(t1);
    });
});

describe('a closed Chrome tab (a detached layout)', () => {
  it('detached_is_adopted: `w_a` held by no page, its session alive; a new tab `w_b` takes it over — «Restored…»', async () => {
    const p = profile();
    const a = await p.open();
    const t1 = await a.opened(1);
    await a.kept();
    a.close();

    const b = await p.open({ lifetime: true });
    await restoredPanes(b, [1]);
    expect(b.workspace()).not.toBe(a.workspace());
    expect(p.calls('terminal.attach').at(-1)).toEqual({ session: t1 });
    await settle(() =>
      expect(b.line('restored')?.textContent).toContain('Restored the terminals from your last visit.'),
    );
    expect(Object.keys(p.record()!.layouts)).toEqual([b.workspace()]);
    fireEvent.click(b.line('restored')!.querySelector('button[aria-label="Dismiss"]')!);
    await settle(() => expect(b.line('restored')).toBeNull());
  });

  it('held_is_not_adopted: `w_a` held by an open page — not taken; the new tab starts afresh', async () => {
    const p = profile();
    const a = await p.open();
    await a.opened(1);
    await a.kept();

    const b = await p.open();
    await b.opened(1);
    expect(b.module.loads).toEqual([]);
    expect(p.calls('terminal.open')).toHaveLength(2);
    expect(b.line('restored')).toBeNull();
    expect(p.record()!.layouts[a.workspace()]).toBeDefined();
  });

  it('dead_detached_skipped: no session of the detached layout lives — not taken; a first visit: one `open(home)`', async () => {
    const p = profile();
    const a = await p.open();
    await a.opened(1);
    await a.kept();
    a.close();
    p.backend.restart();

    const b = await p.open();
    await b.opened(1);
    expect(b.module.loads).toEqual([]);
    expect(p.calls('terminal.open').at(-1)).toMatchObject({ start: { kind: 'home' } });
    expect(b.line('restored')).toBeNull();
  });

  it('the newest detached layout with a live session is the one taken', async () => {
    const p = profile();
    const older = await p.open();
    const oldSession = await older.opened(1);
    await older.kept();
    p.tick(1_000);
    const newer = await p.open();
    const newSession = await newer.opened(1);
    await newer.kept();
    older.close();
    newer.close();

    const c = await p.open();
    await restoredPanes(c, [1]);
    expect(c.module.bound.get(1)?.session).toBe(newSession);
    expect(oldSession).not.toBe(newSession);
    expect(p.record()!.layouts[older.workspace()]).toBeDefined();
  });

  it('exited_while_closed: the detached layout’s session exited with 0 — the pane stays with the line and the sentence', async () => {
    const p = profile();
    const a = await p.open();
    const t1 = await a.opened(1);
    await a.kept();
    a.close();
    p.backend.exit(t1, 0);

    const b = await p.open();
    await restoredPanes(b, [1]);
    await settle(() => expect(b.module.ended.get(1)).toEqual({ kind: 'exit', code: 0 }));
    expect(b.module.notices).toContain(
      'sh exited with code 0 while this terminal was closed. Press Enter to start a new shell here.',
    );
    expect(b.closeActs()).toEqual([]);
  });

  it('restore_condition_off: free, a detached layout with a live session — not taken; ended; removed; the lines', async () => {
    const p = profile();
    const a = await p.open({ edition: 'free' });
    const t1 = await a.opened(1);
    await a.kept();
    a.close();

    const tab = chromeTab();
    const b = await p.open({ edition: 'free', tab });
    await settle(() => expect(p.calls('terminal.end')).toEqual([{ session: t1 }]));
    await settle(() => expect(b.line('closed-tab')).not.toBeNull());
    expect(b.line('closed-tab')!.textContent).toContain('Ended 1 terminal session left from a closed tab.');
    expect(b.line('closed-tab')!.querySelector('[data-pro-line="terminalRestoreAfterClose"]')?.textContent).toBe(
      'Bringing terminals back after closing the tab is part of Pro.',
    );
    expect(b.module.loads).toEqual([]);
    expect(p.record()!.layouts[a.workspace()]).toBeUndefined();
    // Its own layout comes back on a reload.
    const t2 = await b.opened(1);
    await b.kept();
    b.close();
    const again = await p.open({ edition: 'free', tab });
    await restoredPanes(again, [1]);
    expect(again.module.bound.get(1)?.session).toBe(t2);
    expect(again.line('closed-tab')).toBeNull();
  });

  it('free_watch_cannot_end: free, `watch`, a detached layout with a live session — nothing ended; removed; the Pro line alone', async () => {
    const p = profile();
    const a = await p.open({ edition: 'free' });
    await a.opened(1);
    await a.kept();
    a.close();
    p.backend.movePosition('watch');

    const b = await p.open({ edition: 'free' });
    await settle(() => expect(b.line('closed-tab')).not.toBeNull());
    expect(b.line('closed-tab')!.textContent).not.toContain('Ended');
    expect(b.line('closed-tab')!.querySelector('[data-pro-line="terminalRestoreAfterClose"]')?.textContent).toBe(
      'Bringing terminals back after closing the tab is part of Pro.',
    );
    expect(p.calls('terminal.end')).toEqual([]);
    expect(p.record()!.layouts[a.workspace()]).toBeUndefined();
  });
});

describe('a project’s terminal panel (specs/project-switching.md §6)', () => {
  it('free: a closed tab’s layout comes back with new shells — its session ended, the tabs and names kept; the line and the Pro line', async () => {
    const p = profile();
    const a = await p.open({ edition: 'free', project: true });
    const t1 = await a.opened(1);
    act(() => a.module.emit({ name: 'pane-title', detail: { pane: 1, title: 'server' } }));
    const was = await a.kept();
    a.close();
    const attachedBefore = p.calls('terminal.attach').length;

    const b = await p.open({ edition: 'free', project: true, lifetime: true });
    await settle(() => expect(p.calls('terminal.end')).toEqual([{ session: t1 }]));
    await settle(() => expect(b.module.loads).toHaveLength(1));
    expect(b.module.loads[0]).toEqual(moduleLayoutOf(was));
    const t2 = await b.opened(1);
    expect(t2).not.toBe(t1);
    expect(
      p
        .calls('terminal.attach')
        .slice(attachedBefore)
        .filter(c => c.session === t1),
    ).toEqual([]);
    await settle(() => expect(b.line('reshaped')).not.toBeNull());
    expect(b.line('reshaped')!.textContent).toContain(
      'Your project’s terminals are back with new shells; the closed tab’s sessions ended.',
    );
    expect(b.line('reshaped')!.querySelector('[data-pro-line="terminalRestoreAfterClose"]')).not.toBeNull();
    expect(b.line('closed-tab')).toBeNull();
    // One line: the free lifetime line (a closed tab's sessions end) is said by this one — not beside it, nor after it
    // is closed (a later visit shows it, until its own ×).
    expect(b.line('lifetime')).toBeNull();
    fireEvent.click(b.line('reshaped')!.querySelector('button[aria-label="Dismiss"]')!);
    await settle(() => expect(b.line('reshaped')).toBeNull());
    expect(b.line('lifetime')).toBeNull();
    const later = await p.open({ edition: 'free', lifetime: true });
    await settle(() => expect(later.line('lifetime')).not.toBeNull());
    // The layout is the new tab's own now: no second page takes it.
    expect(Object.keys(p.record()!.layouts)).toEqual([b.workspace()]);
  });

  it('pro: the same closed tab’s session itself comes back (unchanged), no new shell', async () => {
    const p = profile();
    const a = await p.open({ edition: 'pro', project: true });
    const t1 = await a.opened(1);
    await a.kept();
    a.close();

    const b = await p.open({ edition: 'pro', project: true });
    await restoredPanes(b, [1]);
    expect(b.module.bound.get(1)?.session).toBe(t1);
    expect(p.calls('terminal.end')).toEqual([]);
    await settle(() => expect(b.line('restored')).not.toBeNull());
    expect(b.line('reshaped')).toBeNull();
  });

  it('a second tab on the same project starts its own workspace; «Show them here» shows the other tab’s session', async () => {
    const p = profile();
    const a = await p.open({ edition: 'free', project: true });
    const t1 = await a.opened(1);
    await a.kept();

    const b = await p.open({ edition: 'free', project: true });
    await settle(() => expect(b.line('other-tab')).not.toBeNull());
    expect(b.line('other-tab')!.textContent).toContain('This project’s terminals are open in another tab.');
    expect(p.calls('terminal.end')).toEqual([]);
    act(() => fireEvent.click(b.line('other-tab')!.querySelector('[data-show-here]')!));
    await settle(() => expect([...b.module.bound.values()].map(bound => bound?.session)).toContain(t1));
    expect(b.line('other-tab')).toBeNull();
  });
});

describe('a muted pane (step 25)', () => {
  it('is kept as `muted` in the layout, and is muted again after a reload', async () => {
    const p = profile();
    const tab = chromeTab();
    const first = await p.open({ tab, attention: true });
    await first.opened(1);
    act(() => first.section.onModuleEvent({ name: 'pane-mute-request', detail: { pane: 1 } }));
    expect(first.module.marks.get(1)).toMatchObject({ muted: true });
    const layout = await first.kept();
    expect(panesOf(layout)).toEqual([expect.objectContaining({ pane: 1, muted: true })]);
    first.close();

    const again = await p.open({ tab, attention: true });
    await restoredPanes(again, [1]);
    await settle(() => expect(again.module.marks.get(1)).toMatchObject({ muted: true }));
  });

  it('a pane never muted carries no `muted` (the layout’s version stays)', async () => {
    const p = profile();
    const page = await p.open({ attention: true });
    await page.opened(1);
    const layout = await page.kept();
    expect(panesOf(layout)[0]).not.toHaveProperty('muted');
  });
});

describe('what cannot be brought back', () => {
  it('bad_record_dropped: a record of `version: 7` — thrown away; the workspace starts as on a first visit', async () => {
    const p = profile();
    p.storage.rows.set(TERMINAL_LAYOUTS_KEY, { version: 7, layouts: {}, detached: [] });
    const page = await p.open();
    await page.opened(1);
    expect(page.module.loads).toEqual([]);
    expect(p.calls('terminal.open')).toEqual([expect.objectContaining({ start: { kind: 'home' } })]);
    expect(p.record()?.version ?? 1).toBe(1);
  });

  it('off_keeps_layout: the position `off` — the layout untouched, `layout_load` not called; `allow` brings it back', async () => {
    const p = profile({ position: 'off' });
    const tab = chromeTab();
    tab.setItem(WORKSPACE_KEY, 'w_aaaaaaaaaa');
    const stored = {
      version: 1,
      layouts: {
        w_aaaaaaaaaa: {
          version: 1,
          workspace: 'w_aaaaaaaaaa',
          savedMs: 5,
          activeTab: 0,
          tabs: [
            { manualTitle: 'kept', root: { pane: 4, session: null, title: null }, focusedPane: 4, zoomedPane: null },
          ],
        },
      },
      detached: [],
    };
    p.storage.rows.set(TERMINAL_LAYOUTS_KEY, structuredClone(stored));
    const page = await p.open({ tab, workspace: false });
    await act(() => vi.advanceTimersByTimeAsync(LAYOUT_SAVE_DELAY_MS * 2));
    expect(page.module.loads).toEqual([]);
    expect(p.record()).toEqual(stored);
    expect(p.writes()).toBe(0);

    act(() => p.backend.movePosition('allow'));
    await settle(() => expect(page.module.loads).toHaveLength(1));
    // The pane that had no session gets what a new pane gets, once measured.
    await settle(() => expect(page.module.text(4)).toContain('$ '));
  });
});

describe('a cut connection (the same page)', () => {
  it('reconnect_resumes: the stream fails `not-running`, the connection comes back, 18 000 bytes fed — attach from 18 000', async () => {
    const p = profile();
    const page = await p.open();
    const t1 = await page.opened(1);
    p.backend.output(t1, 'x'.repeat(18_000 - 2));
    await settle(() => expect(page.module.text(1)).toHaveLength(18_000));
    act(() => p.backend.cut());
    p.backend.output(t1, 'more');
    act(() => p.backend.setStatus(READY));
    await settle(() => expect(page.module.text(1)).toBe(`$ ${'x'.repeat(17_998)}more`));
    expect(p.calls('terminal.attach').at(-1)).toEqual({ session: t1, from: 18_000 });
  });

  it('reconnect_gone: the companion started again while the connection was away — one attach, the line; not asked again at the next status', async () => {
    const p = profile();
    const page = await p.open();
    const t1 = await page.opened(1);
    const attaches = p.calls('terminal.attach').length;
    act(() => p.backend.cut());
    p.backend.restart();
    act(() => p.backend.setStatus(READY));
    await settle(() => expect(page.module.ended.get(1)).toEqual({ kind: 'restart' }));
    expect(p.calls('terminal.attach').slice(attaches)).toEqual([{ session: t1, from: 2 }]);
    act(() => p.backend.setStatus(READY));
    await idle();
    expect(p.calls('terminal.attach').slice(attaches)).toHaveLength(1);
  });

  it('reconnect_truncated: what was to come fell out of the companion’s buffer — `pane_reset` before the output', async () => {
    const p = profile({ limits: { ringBytes: 1024 } });
    const page = await p.open();
    const t1 = await page.opened(1);
    p.backend.output(t1, 'a'.repeat(100));
    await settle(() => expect(page.module.text(1)).toHaveLength(102));
    act(() => p.backend.cut());
    p.backend.output(t1, 'b'.repeat(2_000));
    act(() => p.backend.setStatus(READY));
    await settle(() => expect(page.module.resets).toEqual([1]));
    // The pane starts afresh from the oldest byte kept: the screen is what the buffer has, nothing before it.
    await settle(() => expect(page.module.text(1)).toBe('b'.repeat(1024)));
  });
});

describe('the line about the sessions’ lifetime', () => {
  it('shown until ×, once per profile; the free edition says what a reload brings back', async () => {
    const p = profile();
    const page = await p.open({ lifetime: true });
    await settle(() => expect(page.line('lifetime')).not.toBeNull());
    expect(page.line('lifetime')!.textContent).toContain(
      'Sessions run in the companion: they keep running when you close this tab and end when the companion stops.',
    );
    const other = await p.open({ lifetime: true, edition: 'free' });
    await settle(() => expect(other.line('lifetime')?.textContent).toContain('Reloading this tab brings them back'));
    fireEvent.click(page.line('lifetime')!.querySelector('button[aria-label="Dismiss"]')!);
    await settle(() => expect(page.line('lifetime')).toBeNull());
    expect(p.storage.rows.get(TOLD_LIFETIME_KEY)).toBe(true);
    // Closed on one page, it goes from every open page; a page opened later does not show it.
    await settle(() => expect(other.line('lifetime')).toBeNull());
    const later = await p.open({ lifetime: true });
    await later.opened(1);
    expect(later.line('lifetime')).toBeNull();
  });
});

describe('the sessions’ place over a closed tab’s layout (step 23)', () => {
  it('a page opened on the place: the closed tab’s session without a view; «Attach» — the layout taken over shows it, no second attach', async () => {
    // Back to the terminals the page takes the keyboard (jsdom has no `window.focus`).
    const focused = vi.spyOn(window, 'focus').mockImplementation(() => undefined);
    const p = profile();
    const a = await p.open();
    const t1 = await a.opened(1);
    await a.kept();
    a.close();

    const b = await p.open({ initialPlace: 'sessions' });
    const row = () => b.root.querySelector<HTMLElement>(`[data-session="${t1}"][data-place-row]`);
    await settle(() => expect(row()?.getAttribute('data-place-row')).toBe('without-view'));
    expect(b.module.loads).toHaveLength(0);
    const attaches = p.calls('terminal.attach').length;
    fireEvent.click([...row()!.querySelectorAll('button')].find(button => button.textContent === 'Attach')!);
    await restoredPanes(b, [1]);
    await settle(() => expect(b.module.acts).toContainEqual({ action: 'focusPane', pane: 1 }));
    expect(p.calls('terminal.attach').slice(attaches)).toEqual([{ session: t1 }]);
    expect(b.module.acts.filter(a => a.action === 'newTab')).toEqual([]);
    expect(b.root.querySelector('[data-terminal-place]')).toBeNull();
    focused.mockRestore();
  });
});
