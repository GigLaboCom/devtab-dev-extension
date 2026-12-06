import { badgeChannel } from './badge';
import { chromeChannel } from './chrome';
import { companionChannel, NOTICES_KEPT, paramsOf } from './companion';
import { soundChannel, TONES_HZ } from './sound';
import { titleChannel } from './title';
import { toastChannel } from './toast';
import { ATTENTION_PORT } from '../../../shared/attentionWire';
import { systemWords } from '../words';
import { describe, expect, it } from 'vitest';
import type { Toasts } from '../../../shared/attentionToasts';
import type { AttentionBroadcast, ToastNotice } from '../../../shared/attentionWire';
import type { FromTerminal } from '../../../shared/terminalProtocol';
import type { AttentionEvent } from '../policy';
import type { NotificationApi } from './chrome';
import type { AudioApi } from './sound';
import type { AttentionNotice } from './types';

const event = (rest: Partial<AttentionEvent> = {}): AttentionEvent => ({
  kind: 'message',
  need: null,
  seconds: null,
  code: null,
  text: { title: 'Deploy', body: 'Ready to go' },
  evenInView: false,
  ...rest,
});
const notice = (pane: number, show: 'generic' | 'program' = 'generic', rest: Partial<AttentionEvent> = {}) => {
  const e = event(rest);
  return {
    pane,
    session: `t_${pane}`,
    event: e,
    program: 'api',
    page: { title: e.text?.title ?? 'api', body: e.text?.body ?? 'A program in api…' },
    system: systemWords(e, 'api', show),
  } satisfies AttentionNotice;
};
const warns: string[] = [];
const warn = (what: string): void => void warns.push(what);
const flush = () => new Promise<void>(resolve => queueMicrotask(resolve));

describe('the title channel', () => {
  it('tells the main page the count at each change, never the same twice (title_count)', () => {
    const posted: FromTerminal[] = [];
    const channel = titleChannel(message => posted.push(message));
    channel.count!(0, null);
    channel.count!(2, 1);
    channel.count!(2, 1);
    channel.count!(1, 1);
    channel.count!(0, null);
    expect(posted).toEqual([
      { type: 'terminal/attention', on: true, count: 2 },
      { type: 'terminal/attention', on: true, count: 1 },
      { type: 'terminal/attention', on: false, count: 0 },
    ]);
  });
});

describe('the toolbar button’s channel', () => {
  const fakeRuntime = () => {
    const ports: Array<{ sent: unknown[]; drop: () => void; disconnected: boolean }> = [];
    const runtime = {
      connect: (info?: chrome.runtime.ConnectInfo) => {
        expect(info?.name).toBe(ATTENTION_PORT);
        const listeners: Array<() => void> = [];
        const record = { sent: [] as unknown[], drop: () => listeners.forEach(l => l()), disconnected: false };
        ports.push(record);
        return {
          postMessage: (message: unknown) => record.sent.push(message),
          onDisconnect: { addListener: (l: () => void) => listeners.push(l) },
          disconnect: () => (record.disconnected = true),
        } as unknown as chrome.runtime.Port;
      },
    } as Pick<typeof chrome.runtime, 'connect'>;
    return { runtime, ports };
  };

  it('opens its port with the first count, not for an initial 0', () => {
    const { runtime, ports } = fakeRuntime();
    const channel = badgeChannel(runtime, warn);
    channel.count!(0, null);
    expect(ports).toHaveLength(0);
    channel.count!(2, 100);
    expect(ports[0]!.sent).toEqual([{ type: 'count', count: 2, since: 100 }]);
  });

  it('connects again when the worker went while something is counted, and waits at 0', () => {
    const { runtime, ports } = fakeRuntime();
    const channel = badgeChannel(runtime, warn);
    channel.count!(1, 5);
    ports[0]!.drop();
    expect(ports).toHaveLength(2);
    expect(ports[1]!.sent).toEqual([{ type: 'count', count: 1, since: 5 }]);
    channel.count!(0, null);
    ports[1]!.drop();
    expect(ports).toHaveLength(2);
    channel.dispose!();
  });
});

describe('the Chrome channel', () => {
  const fakeNotifications = (permission: NotificationPermission) => {
    const made: Array<{ title: string; options: NotificationOptions; closed: boolean; onclick: (() => void) | null }> =
      [];
    const api = class {
      static permission = permission;
      onclick: (() => void) | null = null;
      record: (typeof made)[number];
      constructor(title: string, options: NotificationOptions) {
        this.record = { title, options, closed: false, onclick: null };
        made.push(this.record);
        // The test clicks through the record.
        Object.defineProperty(this.record, 'onclick', { get: () => this.onclick });
      }
      close() {
        this.record.closed = true;
      }
    } as unknown as NotificationApi;
    return { api, made };
  };

  it('shows nothing without the permission', () => {
    const { api, made } = fakeNotifications('default');
    chromeChannel(api, () => undefined, warn).tell!(notice(1));
    expect(made).toHaveLength(0);
  });

  it('shows the product’s words by default, one per session, silent; a click reveals the pane (system_text_generic)', () => {
    const { api, made } = fakeNotifications('granted');
    const revealed: number[] = [];
    const channel = chromeChannel(api, pane => revealed.push(pane), warn);
    channel.tell!(notice(2));
    expect(made[0]).toMatchObject({
      title: 'Terminal',
      options: { tag: 'devtab-terminal-t_2', silent: true },
    });
    expect(made[0]!.options.body).not.toMatch(/Deploy|Ready/);
    channel.tell!(notice(2));
    expect(made[0]!.closed).toBe(true);
    made[1]!.onclick!();
    expect(revealed).toEqual([2]);
    expect(made[1]!.closed).toBe(true);
  });

  it('shows the program’s words with «The program’s message» (system_text_program); the pane seen closes it', () => {
    const { api, made } = fakeNotifications('granted');
    const channel = chromeChannel(api, () => undefined, warn);
    channel.tell!(notice(3, 'program'));
    expect(made[0]).toMatchObject({ title: 'Deploy', options: { body: 'Ready to go' } });
    channel.seen!(3);
    expect(made[0]!.closed).toBe(true);
  });
});

describe('the companion channel', () => {
  const fakeBackend = (menuBar: 'running' | 'absent' = 'running', offered = true) => {
    const asked: unknown[] = [];
    let n = 0;
    return {
      asked,
      backend: {
        offered: () => offered,
        notify: (params: unknown) => {
          asked.push(params);
          return Promise.resolve({ notice: `n_${++n}`, menuBar });
        },
      },
    };
  };

  it('sends no program’s words by default (system_text_generic)', async () => {
    const { asked, backend } = fakeBackend();
    const kept: unknown[] = [];
    const channel = companionChannel({
      backend,
      position: () => 'allow',
      show: () => 'generic',
      keep: change => kept.push(change),
      warn,
    });
    channel.tell!(notice(2, 'generic', { kind: 'waiting', need: 'question' }));
    await flush();
    expect(asked).toEqual([{ session: 't_2', kind: 'waiting', need: 'question' }]);
    expect(kept).toEqual([{ menuBar: 'running' }]);
  });

  it('sends the program’s words with «The program’s message» in allow, not in watch (system_text_program)', async () => {
    let position: 'allow' | 'watch' = 'allow';
    const { asked, backend } = fakeBackend();
    const channel = companionChannel({
      backend,
      position: () => position,
      show: () => 'program',
      keep: () => undefined,
      warn,
    });
    channel.tell!(notice(2, 'program'));
    position = 'watch';
    channel.tell!(notice(2, 'program'));
    await flush();
    expect(asked).toEqual([
      { session: 't_2', kind: 'message', text: { title: 'Deploy', body: 'Ready to go' } },
      { session: 't_2', kind: 'message' },
    ]);
  });

  it('keeps that the menu bar program is absent (companion_absent) and maps a click back to its pane', async () => {
    const { backend } = fakeBackend('absent');
    const kept: unknown[] = [];
    const channel = companionChannel({
      backend,
      position: () => 'allow',
      show: () => 'generic',
      keep: change => kept.push(change),
      warn,
    });
    channel.tell!(notice(4));
    await flush();
    expect(kept).toEqual([{ menuBar: 'absent' }]);
    expect(channel.paneOf('n_1')).toBe(4);
    expect(channel.paneOf('n_other')).toBeNull();
  });

  it('forgets the oldest notifications past NOTICES_KEPT', async () => {
    const { backend } = fakeBackend();
    const channel = companionChannel({
      backend,
      position: () => 'allow',
      show: () => 'generic',
      keep: () => undefined,
      warn,
    });
    for (let i = 0; i <= NOTICES_KEPT; i++) channel.tell!(notice(1));
    await flush();
    expect(channel.paneOf('n_1')).toBeNull();
    expect(channel.paneOf(`n_${NOTICES_KEPT + 1}`)).toBe(1);
  });

  it('asks nothing of a companion without the method, off, or for a pane without a session', async () => {
    const { asked, backend } = fakeBackend('running', false);
    companionChannel({ backend, position: () => 'allow', show: () => 'generic', keep: () => undefined, warn }).tell!(
      notice(1),
    );
    const other = fakeBackend();
    companionChannel({
      backend: other.backend,
      position: () => null,
      show: () => 'generic',
      keep: () => undefined,
      warn,
    }).tell!(notice(1));
    await flush();
    expect(asked).toHaveLength(0);
    expect(other.asked).toHaveLength(0);
    expect(paramsOf({ ...notice(1), session: null }, true)).toBeNull();
  });

  it('keeps the numbers inside the contract’s limits', () => {
    expect(
      paramsOf(notice(1, 'generic', { kind: 'finished', seconds: 9_999_999, code: 0, text: null }), false),
    ).toEqual({ session: 't_1', kind: 'finished', seconds: 604_800, code: 0 });
  });
});

describe('the sound channel', () => {
  const fakeAudio = (start: AudioContextState) => {
    const tones: number[] = [];
    let made = 0;
    const api = class {
      state: AudioContextState = start;
      currentTime = 0;
      destination = {};
      constructor() {
        made++;
      }
      resume() {
        this.state = 'running';
        return Promise.resolve();
      }
      createOscillator() {
        const node = {
          type: 'sine',
          frequency: { value: 0 },
          connect: () => undefined,
          start: () => tones.push(node.frequency.value),
          stop: () => undefined,
        };
        return node;
      }
      createGain() {
        return { gain: { value: 0 }, connect: () => undefined };
      }
    } as unknown as AudioApi;
    return { api, tones, made: () => made };
  };

  it('plays nothing while the context sleeps, and two tones once the person typed (sound_suspended)', async () => {
    const audio = fakeAudio('suspended');
    const channel = soundChannel(audio.api, () => 'notifications', warn);
    channel.tell!(notice(1));
    expect(audio.tones).toHaveLength(0);
    channel.wake();
    await flush();
    channel.tell!(notice(1));
    expect(audio.tones).toEqual([...TONES_HZ]);
  });

  it('makes no context while the sound is off, and plays the bell only with «…and the bell»', async () => {
    const audio = fakeAudio('running');
    let setting: 'off' | 'notifications' | 'notifications-and-bell' = 'off';
    const channel = soundChannel(audio.api, () => setting, warn);
    channel.wake();
    expect(audio.made()).toBe(0);
    setting = 'notifications';
    channel.wake();
    channel.bell!(1);
    expect(audio.tones).toHaveLength(0);
    setting = 'notifications-and-bell';
    channel.bell!(1);
    expect(audio.tones).toEqual([...TONES_HZ]);
  });
});

describe('the channel of the notification over the pages', () => {
  const fakeBroadcast = () => {
    const posted: AttentionBroadcast[] = [];
    const listeners: Array<(event: MessageEvent) => void> = [];
    return {
      posted,
      say: (data: AttentionBroadcast) => listeners.forEach(l => l({ data } as MessageEvent)),
      channel: {
        postMessage: (message: AttentionBroadcast) => posted.push(message),
        close: () => undefined,
        addEventListener: (_: string, l: (event: MessageEvent) => void) => listeners.push(l),
        removeEventListener: () => undefined,
      } as unknown as BroadcastChannel,
    };
  };
  const fakeToasts = () => {
    const shown: ToastNotice[] = [];
    const hidden: string[] = [];
    let go: ((notice: ToastNotice) => void) | null = null;
    const toasts: Toasts = {
      show: n => shown.push(n),
      hide: id => hidden.push(id),
      ids: () => shown.map(n => n.id),
      dispose: () => undefined,
    };
    return { shown, hidden, toasts, go: (n: ToastNotice) => go!(n), take: (g: typeof go) => (go = g) };
  };

  it('draws it here while the person sees the section, else sends it to the page that is seen (toast_where)', () => {
    let here = true;
    const broadcast = fakeBroadcast();
    const drawer = fakeToasts();
    const channel = toastChannel({
      here: () => here,
      toasts: go => {
        drawer.take(go);
        return drawer.toasts;
      },
      channel: broadcast.channel,
      page: 'p1',
      tab: () => ({ tabId: 7, windowId: 3 }),
      reveal: () => undefined,
    });
    channel.tell!(notice(2));
    expect(drawer.shown.map(n => n.id)).toEqual(['p1:2']);
    expect(broadcast.posted).toEqual([{ type: 'seen', id: 'p1:2' }]);
    here = false;
    channel.tell!(notice(3));
    expect(broadcast.posted.at(-1)).toEqual({
      type: 'show',
      notice: { id: 'p1:3', kind: 'message', title: 'Deploy', body: 'Ready to go', tabId: 7, windowId: 3 },
    });
    channel.seen!(3);
    expect(broadcast.posted.at(-1)).toEqual({ type: 'seen', id: 'p1:3' });
  });

  it('selects the pane on a «Go to terminal» here, and on another page’s `reveal` of its own notice only', () => {
    const revealed: number[] = [];
    const broadcast = fakeBroadcast();
    const drawer = fakeToasts();
    toastChannel({
      here: () => true,
      toasts: go => {
        drawer.take(go);
        return drawer.toasts;
      },
      channel: broadcast.channel,
      page: 'p1',
      tab: () => null,
      reveal: pane => revealed.push(pane),
    }).tell!(notice(5));
    drawer.go(drawer.shown[0]!);
    broadcast.say({ type: 'reveal', id: 'p1:5' });
    broadcast.say({ type: 'reveal', id: 'p2:5' });
    expect(revealed).toEqual([5, 5]);
  });
});
