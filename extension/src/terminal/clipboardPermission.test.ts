/**
 * Seam `ClipboardPermission`'s default (./clipboardPermission.ts) over stand-ins of `navigator.permissions`, the reader
 * and `chrome.tabs.create`: the trial read only while Chrome would ask, the state followed without a reload, the
 * address of Chrome's site settings of the extension and whether it opens. Seam `ClipboardReader`'s default reads the
 * page's `navigator.clipboard` at each call. No real clipboard is read.
 */
import { clipboardPermissionOf } from './clipboardPermission';
import { navigatorClipboardReader } from './clipboardReader';
import { idle, settle } from '../test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReadPermission } from './clipboardPermission';

/** A PermissionStatus whose state the test moves; each move fires `change`, as Chrome's does. */
const statusOf = (initial: PermissionState) => {
  const target = new EventTarget();
  const status = Object.assign(target, {
    state: initial,
    name: 'clipboard-read',
    onchange: null,
  }) as PermissionStatus & {
    state: PermissionState;
  };
  return {
    status,
    move(state: PermissionState) {
      (status as { state: PermissionState }).state = state;
      status.dispatchEvent(new Event('change'));
    },
  };
};

const setup = ({
  state = 'prompt' as PermissionState,
  queryFails = false,
  answer,
  openTab,
}: {
  state?: PermissionState;
  queryFails?: boolean;
  /** What the person answers Chrome's question with, while the read waits. */
  answer?: PermissionState;
  openTab?: (url: string) => Promise<unknown>;
} = {}) => {
  const live = statusOf(state);
  const queries: unknown[] = [];
  let reads = 0;
  const permission = clipboardPermissionOf({
    permissions: () => ({
      query: descriptor => {
        queries.push(descriptor);
        return queryFails ? Promise.reject(new TypeError('not a valid permission name')) : Promise.resolve(live.status);
      },
    }),
    reader: {
      readText: () => {
        reads++;
        if (answer) live.move(answer);
        return answer === 'denied'
          ? Promise.reject(Object.assign(new Error('Read permission denied.'), { name: 'NotAllowedError' }))
          : Promise.resolve('dropped unread');
      },
    },
    origin: () => 'chrome-extension://abcdefghijklmnop',
    ...(openTab && { openTab }),
  });
  return { permission, live, queries, reads: () => reads };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ClipboardPermission (chromeClipboardPermission)', () => {
  it('state: what navigator.permissions says of clipboard-read; unknown when Chrome does not answer', async () => {
    const page = setup({ state: 'denied' });
    expect(await page.permission.state()).toBe('denied');
    expect(page.queries).toEqual([{ name: 'clipboard-read' }]);
    expect(await setup({ queryFails: true }).permission.state()).toBe('unknown');
  });

  it('ask_reads_only_on_prompt: ask() at granted, denied, prompt — readText 0, 0, 1; the state after', async () => {
    const counts: number[] = [];
    for (const state of ['granted', 'denied', 'prompt'] as const) {
      // At `prompt` the person allows it in Chrome's question.
      const page = setup({ state, answer: 'granted' });
      expect(await page.permission.ask()).toBe(state === 'prompt' ? 'granted' : state);
      counts.push(page.reads());
    }
    expect(counts).toEqual([0, 0, 1]);
  });

  it('ask() refused in Chrome’s question — denied after, the refusal not thrown', async () => {
    const page = setup({ state: 'prompt', answer: 'denied' });
    expect(await page.permission.ask()).toBe('denied');
    expect(page.reads()).toBe(1);
  });

  it('ask() when Chrome does not answer reads nothing', async () => {
    const page = setup({ queryFails: true });
    expect(await page.permission.ask()).toBe('unknown');
    expect(page.reads()).toBe(0);
  });

  it('watch_follows_changes: prompt → denied → granted — onState three times, without a reload; none after the unsubscribe', async () => {
    const page = setup({ state: 'prompt' });
    const seen: ReadPermission[] = [];
    const stop = page.permission.watch(state => seen.push(state));
    await settle(() => expect(seen).toEqual(['prompt']));
    page.live.move('denied');
    page.live.move('granted');
    expect(seen).toEqual(['prompt', 'denied', 'granted']);
    stop();
    page.live.move('prompt');
    expect(seen).toHaveLength(3);
  });

  it('watch: unsubscribed before Chrome answered — never called; Chrome does not answer — unknown once', async () => {
    const early = setup();
    const seen: ReadPermission[] = [];
    early.permission.watch(state => seen.push(state))();
    await idle();
    early.live.move('denied');
    expect(seen).toEqual([]);
    const failing = setup({ queryFails: true });
    const told: ReadPermission[] = [];
    failing.permission.watch(state => told.push(state));
    await settle(() => expect(told).toEqual(['unknown']));
  });

  it('settingsAddress: Chrome’s site details of the extension’s origin', () => {
    expect(setup().permission.settingsAddress()).toBe(
      'chrome://settings/content/siteDetails?site=chrome-extension%3A%2F%2Fabcdefghijklmnop',
    );
  });

  it('openSettings: true when the tab opens (that address), false when Chrome refuses or the page has no tabs', async () => {
    const opened: string[] = [];
    const page = setup({ openTab: url => (opened.push(url), Promise.resolve({ id: 1 })) });
    expect(await page.permission.openSettings()).toBe(true);
    expect(opened).toEqual([page.permission.settingsAddress()]);
    expect(
      await setup({
        openTab: () => Promise.reject(new Error('Cannot navigate to a chrome:// URL')),
      }).permission.openSettings(),
    ).toBe(false);
    expect(await setup().permission.openSettings()).toBe(false);
  });
});

describe('ClipboardReader (navigatorClipboardReader)', () => {
  it('reads the page’s navigator.clipboard at each call (a stand-in put there later is the one read)', async () => {
    const readText = vi.fn(() => Promise.resolve('stub clipboard text'));
    vi.stubGlobal('navigator', { ...navigator, clipboard: { readText } });
    expect(await navigatorClipboardReader.readText()).toBe('stub clipboard text');
    expect(readText).toHaveBeenCalledTimes(1);
  });
});
