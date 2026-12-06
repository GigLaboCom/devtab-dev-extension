import { startAttention } from './attention';
import { toldWhenAway } from './policy';
import { DEFAULT_ATTENTION_SETTINGS } from './settings';
import { shownVisibleFocused } from './view';
import { describe, expect, it } from 'vitest';
import type { AttentionDeps } from './attention';
import type { AttentionChannel, AttentionNotice, ChannelName } from './channels/types';
import type { TerminalAttentionSettings } from './settings';
import type { AttentionSurroundings } from './view';
import type { ModuleAction, ModuleEvent, PaneMarks, PaneSignal, WorkspaceState } from '@extension/terminal-wasm';

/** A channel that records what it is told. */
const recorder = () => {
  const told: AttentionNotice[] = [];
  const seen: number[] = [];
  const counts: number[] = [];
  const bells: number[] = [];
  const channel: AttentionChannel & { wake?: () => void } = {
    tell: notice => told.push(notice),
    seen: pane => seen.push(pane),
    count: count => counts.push(count),
    bell: pane => bells.push(pane),
  };
  return { channel, told, seen, counts, bells };
};

const OSC777: PaneSignal = {
  kind: 'notify',
  source: 'osc777',
  title: 'Build',
  body: 'All tests passed',
  when: 'always',
};
const finished = (seconds: number | null, code: number | null = 0): PaneSignal => ({ kind: 'finished', seconds, code });
const blocked: PaneSignal = {
  kind: 'status',
  state: 'blocked',
  need: 'question',
  app: 'agent',
  title: '',
  message: '',
  progress: null,
};

/** Two tabs: tab 1 with pane 1 (shown), tab 2 with panes 2 and 3. */
const setup = ({
  pro = true,
  settings = {},
  around = { shown: true, visible: true, focused: true },
}: {
  pro?: boolean;
  settings?: Partial<TerminalAttentionSettings>;
  around?: AttentionSurroundings;
} = {}) => {
  const ws: WorkspaceState = {
    tabs: [
      { tab: 1, title: 'one', manualTitle: null, panes: [1], activity: false, bell: false, zoomed: null },
      { tab: 2, title: 'two', manualTitle: 'api', panes: [2, 3], activity: false, bell: false, zoomed: null },
    ],
    activeTab: 0,
    focusedPane: 1,
    menuOpen: false,
  };
  const marks: Array<{ pane: number; marks: PaneMarks | null }> = [];
  const acts: ModuleAction[] = [];
  const notices: string[] = [];
  let proNotices = 0;
  let fronts = 0;
  const state = {
    pro,
    settings: { ...DEFAULT_ATTENTION_SETTINGS, ...settings },
    around: { ...around },
    now: 1_000,
  };
  const names: ChannelName[] = ['title', 'badge', 'toast', 'chrome', 'companion', 'sound'];
  const channels = Object.fromEntries(names.map(name => [name, recorder()])) as Record<
    ChannelName,
    ReturnType<typeof recorder>
  >;
  const deps: AttentionDeps = {
    module: {
      paneMarks: (pane, m) => marks.push({ pane, marks: m }),
      state: () => ws,
      act: action => {
        acts.push(action);
        if (action.action === 'selectTab') ws.activeTab = action.index;
        if (action.action === 'focusPane') ws.focusedPane = action.pane;
        return null;
      },
    },
    pro: () => state.pro,
    settings: () => state.settings,
    view: shownVisibleFocused,
    policy: toldWhenAway,
    channels: Object.fromEntries(names.map(name => [name, channels[name].channel])),
    around: () => state.around,
    paneInfo: pane => ({ session: `t_${pane}`, program: pane === 1 ? 'zsh' : 'api' }),
    front: () => fronts++,
    notice: text => notices.push(text),
    proNotice: () => proNotices++,
    mutedWords: { muted: () => 'Muted', unmuted: () => 'Unmuted' },
    clock: () => state.now,
  };
  const attention = startAttention(deps);
  const signal = (pane: number, s: PaneSignal): void =>
    attention.onModuleEvent({ name: 'pane-signal', detail: { pane, tab: pane === 1 ? 1 : 2, signal: s } });
  const event = (e: ModuleEvent): void => attention.onModuleEvent(e);
  const lastMarks = (pane: number): PaneMarks | null | undefined => marks.filter(m => m.pane === pane).at(-1)?.marks;
  return {
    ws,
    marks,
    acts,
    notices,
    channels,
    state,
    attention,
    signal,
    event,
    lastMarks,
    proNotices: () => proNotices,
    fronts: () => fronts,
  };
};

describe('the terminal’s attention', () => {
  it('gives every pane its marks in Pro, empty ones too (the module offers muting where it has marks)', () => {
    const t = setup();
    expect(t.marks.map(m => m.pane).sort()).toEqual([1, 2, 3]);
    expect(t.lastMarks(2)).toEqual({ attention: null, status: null, progress: null, line: null, muted: false });
  });

  it('marks a pane out of view, tells each channel that is on, and counts it (title_count)', () => {
    const t = setup();
    t.signal(2, OSC777);
    t.signal(2, OSC777);
    t.signal(3, finished(6));
    expect(t.lastMarks(2)).toMatchObject({ attention: 'message' });
    expect(t.lastMarks(3)).toMatchObject({ attention: 'finished' });
    // Two panes, three events: the count is the panes.
    expect(t.channels.title.counts.at(-1)).toBe(2);
    expect(t.channels.badge.counts.at(-1)).toBe(2);
    // On by default: the title, the button, the notification over the pages; off: Chrome, the companion, the sound.
    expect(t.channels.toast.told).toHaveLength(3);
    expect(t.channels.chrome.told).toHaveLength(0);
    expect(t.channels.companion.told).toHaveLength(0);
    expect(t.channels.sound.told).toHaveLength(0);
    // The pane comes into view: its mark and its notifications go, the count is 1.
    t.attention.reveal(2);
    expect(t.acts).toEqual([
      { action: 'selectTab', index: 1 },
      { action: 'focusPane', pane: 2 },
    ]);
    expect(t.fronts()).toBe(1);
    expect(t.lastMarks(2)).toMatchObject({ attention: null });
    expect(t.lastMarks(3)).toMatchObject({ attention: null });
    expect(t.channels.title.counts.at(-1)).toBe(0);
    expect(t.channels.toast.seen).toEqual(expect.arrayContaining([2, 3]));
  });

  it('keeps the mark of a pane in a selected tab while the window has no focus, and drops it with the focus', () => {
    const t = setup({ around: { shown: true, visible: true, focused: false } });
    t.signal(1, finished(10));
    expect(t.lastMarks(1)).toMatchObject({ attention: 'finished' });
    expect(t.channels.title.counts.at(-1)).toBe(1);
    t.state.around.focused = true;
    t.attention.surroundingsChanged();
    expect(t.lastMarks(1)).toMatchObject({ attention: null });
    expect(t.channels.title.counts.at(-1)).toBe(0);
  });

  it('marks a muted pane but tells no channel and does not count it (policy_mute)', () => {
    const t = setup({ settings: { chrome: true, companion: true, sound: 'notifications' } });
    t.attention.toggleMute(2);
    expect(t.notices).toEqual(['Muted']);
    expect(t.lastMarks(2)).toMatchObject({ muted: true });
    t.signal(2, blocked);
    expect(t.lastMarks(2)).toMatchObject({ attention: 'waiting', status: 'waiting', muted: true });
    for (const name of ['toast', 'chrome', 'companion', 'sound'] as const)
      expect(t.channels[name].told).toHaveLength(0);
    expect(t.channels.title.counts.filter(c => c > 0)).toHaveLength(0);
    // A bell in a muted pane plays nothing.
    t.event({ name: 'bell', detail: { pane: 2, tab: 2 } });
    expect(t.channels.sound.bells).toHaveLength(0);
    t.attention.toggleMute(2);
    expect(t.notices).toEqual(['Muted', 'Unmuted']);
    expect(t.attention.muted(2)).toBe(false);
  });

  it('mutes from the module’s menu and keeps the muted panes of a layout brought back', () => {
    const t = setup();
    t.event({ name: 'pane-mute-request', detail: { pane: 3 } });
    expect(t.attention.muted(3)).toBe(true);
    t.attention.restoreMuted([2]);
    expect(t.lastMarks(2)).toMatchObject({ muted: true });
  });

  it('with «Mark terminals…» off sends only whether a pane is muted', () => {
    const t = setup({ settings: { marks: false } });
    t.signal(2, OSC777);
    expect(t.lastMarks(2)).toEqual({ attention: null, status: null, progress: null, line: null, muted: false });
    // The count still follows (another setting).
    expect(t.channels.title.counts.at(-1)).toBe(1);
  });

  it('tells a channel turned off 0 once, then nothing', () => {
    const t = setup();
    t.signal(2, OSC777);
    expect(t.channels.badge.counts).toEqual([1]);
    t.state.settings = { ...t.state.settings, badge: false };
    t.attention.refresh();
    t.signal(3, OSC777);
    expect(t.channels.badge.counts).toEqual([1, 0]);
    expect(t.channels.title.counts.at(-1)).toBe(2);
  });

  it('clears the pane’s line when the person types in it or a command starts', () => {
    const t = setup();
    t.signal(2, OSC777);
    expect(t.lastMarks(2)?.line).toMatch(/Build/);
    t.event({ name: 'pane-input', detail: { pane: 2, bytes: 'a' } });
    expect(t.lastMarks(2)?.line).toBeNull();
    t.signal(2, OSC777);
    t.signal(2, { kind: 'running', sinceMs: 5 });
    expect(t.lastMarks(2)?.line).toBeNull();
  });

  it('keeps the program’s state and progress until the prompt', () => {
    const t = setup();
    t.signal(2, { ...blocked, state: 'working' });
    t.signal(2, { kind: 'progress', state: 'set', percent: 40 });
    expect(t.lastMarks(2)).toMatchObject({ status: 'working', progress: { state: 'set', percent: 40 } });
    t.signal(2, { kind: 'prompt' });
    expect(t.lastMarks(2)).toMatchObject({ status: null, progress: null });
  });

  it('forgets a closed pane: its notifications go and it is not counted', () => {
    const t = setup();
    t.signal(2, OSC777);
    t.event({ name: 'pane-closed', detail: { pane: 2, session: 't_2' } });
    expect(t.channels.toast.seen).toContain(2);
    expect(t.channels.title.counts.at(-1)).toBe(0);
  });

  it('plays the bell only with «For notifications and the bell» on (the channel decides) and wakes the sound', () => {
    let woken = 0;
    const t = setup({ settings: { sound: 'notifications-and-bell' } });
    (t.channels.sound.channel as { wake?: () => void }).wake = () => woken++;
    t.event({ name: 'bell', detail: { pane: 2, tab: 2 } });
    expect(t.channels.sound.bells).toEqual([2]);
    t.attention.gesture();
    expect(woken).toBe(1);
  });

  it('the free edition: no marks, no channel, no count; muting says it is Pro’s (free_edition)', () => {
    const t = setup({ pro: false, settings: { chrome: true, companion: true, sound: 'notifications-and-bell' } });
    t.signal(2, OSC777);
    t.signal(2, blocked);
    t.signal(3, finished(60, 1));
    t.event({ name: 'bell', detail: { pane: 2, tab: 2 } });
    t.event({ name: 'pane-mute-request', detail: { pane: 2 } });
    t.attention.toggleMute();
    t.attention.gesture();
    expect(t.marks).toHaveLength(0);
    for (const recorded of Object.values(t.channels)) {
      expect(recorded.told).toHaveLength(0);
      expect(recorded.counts).toHaveLength(0);
      expect(recorded.bells).toHaveLength(0);
    }
    expect(t.proNotices()).toBe(2);
    expect(t.notices).toHaveLength(0);
  });

  it('takes every mark away when the edition leaves Pro', () => {
    const t = setup();
    t.signal(2, OSC777);
    t.state.pro = false;
    t.attention.refresh();
    expect(t.lastMarks(1)).toBeNull();
    expect(t.lastMarks(2)).toBeNull();
    expect(t.lastMarks(3)).toBeNull();
    expect(t.channels.title.counts.at(-1)).toBe(0);
  });

  it('reveals nothing for a pane that is not in the workspace (reveal_selects, another page’s notice)', () => {
    const t = setup();
    t.attention.reveal(42);
    expect(t.acts).toHaveLength(0);
    expect(t.fronts()).toBe(0);
  });
});
