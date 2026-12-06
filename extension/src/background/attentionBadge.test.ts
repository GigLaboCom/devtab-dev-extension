/**
 * The count on the toolbar button: the worker adds up every terminal page's count, «9+» above nine, nothing at 0; a
 * page whose port closed is no longer counted; the menu's question gets the sum and the tab waiting longest.
 */
import { BADGE_COLOURS, buttonTitle, startAttentionBadge } from './attentionBadge';
import { ATTENTION_PORT, ATTENTION_QUERY } from '@src/shared/attentionWire';
import { describe, expect, it } from 'vitest';

type Listener = (...args: never[]) => unknown;

const fakePort = (name: string, tab?: { id: number; windowId: number }) => {
  const onMessage = new Set<Listener>();
  const onDisconnect = new Set<Listener>();
  return {
    port: {
      name,
      sender: tab ? { tab } : {},
      onMessage: { addListener: (l: Listener) => onMessage.add(l) },
      onDisconnect: { addListener: (l: Listener) => onDisconnect.add(l) },
    } as unknown as chrome.runtime.Port,
    say: (message: unknown) => {
      for (const l of onMessage) (l as (m: unknown) => void)(message);
    },
    close: () => {
      for (const l of onDisconnect) (l as () => void)();
    },
  };
};

const worker = () => {
  const connects = new Set<Listener>();
  const messages = new Set<Listener>();
  const calls = { text: [] as string[], title: [] as string[], colour: [] as string[], textColour: [] as string[] };
  const api = {
    runtime: {
      onConnect: { addListener: (l: Listener) => connects.add(l) },
      onMessage: { addListener: (l: Listener) => messages.add(l) },
      getManifest: () => ({ action: { default_title: 'DevTab.Dev' } }),
    },
    action: {
      setBadgeText: ({ text }: { text: string }) => {
        calls.text.push(text);
        return Promise.resolve();
      },
      setTitle: ({ title }: { title: string }) => {
        calls.title.push(title);
        return Promise.resolve();
      },
      setBadgeBackgroundColor: ({ color }: { color: string }) => {
        calls.colour.push(color);
        return Promise.resolve();
      },
      setBadgeTextColor: ({ color }: { color: string }) => {
        calls.textColour.push(color);
        return Promise.resolve();
      },
    },
    storage: { local: { get: () => Promise.resolve({ language: 'en' }) } },
  };
  const badge = startAttentionBadge(api as never, () => undefined);
  const connect = (port: chrome.runtime.Port) => {
    for (const l of connects) (l as (p: chrome.runtime.Port) => void)(port);
  };
  const ask = (message: unknown): unknown => {
    let answer: unknown;
    for (const l of messages)
      (l as (m: unknown, s: unknown, r: (a: unknown) => void) => void)(message, {}, a => (answer = a));
    return answer;
  };
  return { badge, calls, connect, ask };
};

const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('the count on the toolbar button', () => {
  it('badge_sums: pages with 2 and 9 — «9+»; one closed — «2»; none — nothing', async () => {
    const w = worker();
    expect(w.calls.text).toEqual(['']);
    expect(w.calls.colour).toEqual([BADGE_COLOURS.background]);
    expect(w.calls.textColour).toEqual([BADGE_COLOURS.text]);
    const a = fakePort(ATTENTION_PORT, { id: 11, windowId: 1 });
    const b = fakePort(ATTENTION_PORT, { id: 12, windowId: 2 });
    w.connect(a.port);
    w.connect(b.port);
    a.say({ type: 'count', count: 2, since: 2000 });
    b.say({ type: 'count', count: 9, since: 1000 });
    await settle();
    expect(w.calls.text.at(-1)).toBe('9+');
    expect(w.calls.title.at(-1)).toBe('DevTab.Dev — 11 terminals need attention');
    expect(w.ask({ type: ATTENTION_QUERY })).toEqual({ count: 11, oldest: { tabId: 12, windowId: 2 } });
    b.close();
    await settle();
    expect(w.calls.text.at(-1)).toBe('2');
    expect(w.ask({ type: ATTENTION_QUERY })).toEqual({ count: 2, oldest: { tabId: 11, windowId: 1 } });
    a.say({ type: 'count', count: 0, since: null });
    await settle();
    expect(w.calls.text.at(-1)).toBe('');
    expect(w.calls.title.at(-1)).toBe('DevTab.Dev');
    expect(w.ask({ type: ATTENTION_QUERY })).toEqual({ count: 0, oldest: null });
  });

  it('another port, a message of another shape, another question: nothing changes', async () => {
    const w = worker();
    const other = fakePort('tab');
    w.connect(other.port);
    other.say({ type: 'count', count: 3, since: null });
    const page = fakePort(ATTENTION_PORT, { id: 1, windowId: 1 });
    w.connect(page.port);
    page.say({ type: 'count', count: -1, since: null });
    page.say({ count: 4 });
    await settle();
    expect(w.calls.text).toEqual(['']);
    expect(w.ask({ type: 'something-else' })).toBeUndefined();
  });

  it('the title in the extension’s language, with its plural forms', () => {
    expect(buttonTitle('en', 1)).toBe('DevTab.Dev — 1 terminal needs attention');
    expect(buttonTitle('en', 3)).toBe('DevTab.Dev — 3 terminals need attention');
  });
});
