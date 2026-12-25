/**
 * The modules a Firefox build reads instead of Chrome's (extension/build/firefox.ts, `<module>.firefox.ts`): each is
 * listed, stands for a module that is there and fits its types; and what each does differently.
 */
import { FIREFOX_ENTRIES, FIREFOX_FIRST, FIREFOX_MODULES, firefoxSibling } from '../../build/firefox';
import { startProductLinks } from '../background/productLinks.firefox';
import { licenceClient } from '../edition/licenceClient.firefox';
import { systemMayAsk as chromeSystemMayAsk } from '../projects/companion/link';
import { nativeLink, systemMayAsk } from '../projects/companion/link.firefox';
import { installedStore, STORE_NAMES } from '../shared/productLinks.firefox';
import { shortcutActions } from '../shortcuts/actions';
import { refusalOf } from '../shortcuts/bindings.firefox';
import { START_PARTS as CHROME_PARTS } from '../start/parts';
import { START_PARTS } from '../start/parts/index.firefox';
import { chromeNotificationPermission } from '../terminal/attention/notificationPermission.firefox';
import { chromeClipboardPermission } from '../terminal/clipboardPermission.firefox';
import { TERMINAL_ACTIONS as CHROME_ACTIONS } from '../terminal/keys/actions';
import { TERMINAL_ACTIONS } from '../terminal/keys/actions.firefox';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as BackgroundLinks from '../background/productLinks';
import type * as BackgroundLinksInFirefox from '../background/productLinks.firefox';
import type * as LicenceClient from '../edition/licenceClient';
import type * as LicenceClientInFirefox from '../edition/licenceClient.firefox';
import type * as CompanionLink from '../projects/companion/link';
import type * as CompanionLinkInFirefox from '../projects/companion/link.firefox';
import type { KeyChord } from '../shared/keys';
import type * as PageLinks from '../shared/productLinks';
import type * as PageLinksInFirefox from '../shared/productLinks.firefox';
import type * as ShortcutBindings from '../shortcuts/bindings';
import type * as ShortcutBindingsInFirefox from '../shortcuts/bindings.firefox';
import type * as Parts from '../start/parts';
import type * as PartsInFirefox from '../start/parts/index.firefox';
import type * as Notifications from '../terminal/attention/notificationPermission';
import type * as NotificationsInFirefox from '../terminal/attention/notificationPermission.firefox';
import type * as Clipboard from '../terminal/clipboardPermission';
import type * as ClipboardInFirefox from '../terminal/clipboardPermission.firefox';
import type * as TerminalKeys from '../terminal/keys/actions';
import type * as TerminalKeysInFirefox from '../terminal/keys/actions.firefox';

const chord = (code: string, mods: Partial<KeyChord> = {}): KeyChord => ({
  key: code.replace(/^Key/, '').toLowerCase(),
  code,
  mod: true,
  shift: false,
  ...mods,
});

afterEach(() => vi.unstubAllGlobals());

describe('the list', () => {
  const FILES = Object.keys(import.meta.glob('../**/*.{ts,tsx}')).map(path =>
    path.replace(/^\.\//, 'firefox/').replace('../', ''),
  );

  it('names every sibling there is, and only modules that are there', () => {
    const siblings = FILES.filter(path => /\.firefox\.tsx?$/.test(path));
    expect(siblings.sort()).toEqual(FIREFOX_MODULES.map(firefoxSibling).sort());
    for (const module of FIREFOX_MODULES) expect(FILES).toContain(module);
  });

  it('names the entry of every page', () => {
    const pages = import.meta.glob<string>('../*/index.html', { eager: true, query: '?raw', import: 'default' });
    const entries = Object.entries(pages).flatMap(([path, html]) =>
      [...html.matchAll(/type="module" src="\.\/([^"]+)"/g)].map(m =>
        path.replace('../', '').replace('index.html', m[1]!),
      ),
    );
    expect(entries.sort()).toEqual([...FIREFOX_ENTRIES].sort());
    expect(FILES).toContain(FIREFOX_FIRST);
  });

  it('each sibling fits the module it stands for', () => {
    // The types do the check: what a sibling exports is the module's own export, or can stand for it.
    type Fits<Original, Sibling> =
      Sibling extends Pick<Original, Extract<keyof Original, keyof Sibling>> ? true : never;
    const fits: [
      Fits<typeof BackgroundLinks, typeof BackgroundLinksInFirefox>,
      Fits<typeof LicenceClient, typeof LicenceClientInFirefox>,
      Fits<typeof CompanionLink, typeof CompanionLinkInFirefox>,
      // Another store's name is the point of it.
      Fits<Omit<typeof PageLinks, 'STORE_NAMES'>, typeof PageLinksInFirefox>,
      Fits<typeof ShortcutBindings, typeof ShortcutBindingsInFirefox>,
      Fits<typeof Parts, typeof PartsInFirefox>,
      Fits<typeof TerminalKeys, typeof TerminalKeysInFirefox>,
      Fits<typeof Clipboard, typeof ClipboardInFirefox>,
      Fits<typeof Notifications, typeof NotificationsInFirefox>,
    ] = [true, true, true, true, true, true, true, true, true];
    expect(fits).toHaveLength(FIREFOX_MODULES.length);
  });

  it('each sibling exports what the module does', async () => {
    for (const module of FIREFOX_MODULES) {
      const names = async (file: string) => Object.keys((await import(/* @vite-ignore */ `../${file}`)) as object);
      const has = new Set(await names(firefoxSibling(module)));
      expect(
        (await names(module)).filter(name => !has.has(name)),
        module,
      ).toEqual([]);
    }
  });
});

describe('the start page’s parts', () => {
  it('are Chrome’s without «Site icons», in the same order', () => {
    expect(START_PARTS.map(part => part.id)).toEqual(
      CHROME_PARTS.map(part => part.id).filter(id => id !== 'siteIcons'),
    );
  });

  it('quote Firefox’s prompt where a part asks for something, and nowhere else', () => {
    for (const part of START_PARTS) {
      const asks = part.permissions.some(permission => permission.optional);
      expect(part.prompt !== undefined, part.id).toBe(asks);
      if (asks) expect(part.prompt, part.id).toMatch(/^Access /);
    }
  });

  it('keep reading their words at each use', () => {
    const part = START_PARTS.find(p => p.id === 'recentlyOpened')!;
    expect(Object.getOwnPropertyDescriptor(part, 'title')?.get).toBeTypeOf('function');
    expect(part.title).toBe(CHROME_PARTS.find(p => p.id === 'recentlyOpened')!.title);
  });
});

describe('the links', () => {
  it('the store is Mozilla’s, whatever the add-on’s id, and none without the link', () => {
    const store = 'https://addons.mozilla.org/firefox/addon/x/';
    expect(installedStore('any@id', { store })).toEqual({ id: 'chrome', page: store, reviews: `${store}reviews/` });
    expect(installedStore('any@id', {})).toBeUndefined();
    expect(STORE_NAMES.chrome).toBe('Firefox Add-ons');
  });

  it('the page after removal has nothing in its address', async () => {
    const setUninstallURL = vi.fn();
    startProductLinks(
      {
        runtime: {
          setUninstallURL,
          getPlatformInfo: () => Promise.resolve({ os: 'mac' }),
          getManifest: () => ({ version: '1.2.3' }),
          id: 'any@id',
          onInstalled: { addListener: () => undefined },
        },
        area: {} as never,
      },
      { uninstall: 'https://site.example/uninstalled/' },
      () => undefined,
    );
    await vi.waitFor(() => expect(setUninstallURL).toHaveBeenCalled());
    expect(setUninstallURL.mock.calls).toEqual([['https://site.example/uninstalled/']]);
  });
});

describe('activating a licence', () => {
  const withPrompt = (answer: boolean | Error) => {
    const request = vi.fn(() => (answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)));
    vi.stubGlobal('chrome', {
      runtime: { getManifest: () => ({ optional_host_permissions: ['https://licence.example/*'] }) },
      permissions: { request },
    });
    const sendMessage = vi.fn(() => Promise.resolve({ v: 1, ok: true }));
    return { request, sendMessage, client: licenceClient({ sendMessage } as never, 'licence.example') };
  };

  it('asks inside the click, before anything is awaited, then sends the key', async () => {
    const { request, sendMessage, client } = withPrompt(true);
    const done = client.activate('KEY');
    expect(request).toHaveBeenCalledWith({
      origins: ['https://licence.example/*'],
      data_collection: ['authenticationInfo'],
    });
    expect(sendMessage).not.toHaveBeenCalled();
    expect(await done).toEqual({ ok: true });
    expect(sendMessage).toHaveBeenCalledWith({ type: 'licence/activate', v: 1, key: 'KEY' });
  });

  it('sends nothing when Firefox was not allowed to', async () => {
    for (const answer of [false, new Error('no gesture')]) {
      const { sendMessage, client } = withPrompt(answer);
      expect(await client.activate('KEY')).toEqual({ ok: false, error: 'unavailable' });
      expect(sendMessage).not.toHaveBeenCalled();
    }
  });
});

describe('the companion’s port', () => {
  const closedWith = (error: { message: string } | null) => {
    let closed: (port: unknown) => void = () => undefined;
    const port = {
      error,
      onMessage: { addListener: () => undefined },
      onDisconnect: { addListener: (listener: typeof closed) => (closed = listener) },
      postMessage: () => undefined,
      disconnect: () => undefined,
    };
    vi.stubGlobal('chrome', { runtime: { connectNative: () => port } });
    const onClose = vi.fn();
    nativeLink({ onMessage: () => undefined, onClose });
    closed(port);
    return onClose.mock.calls[0]?.[0];
  };

  it('reads why it closed from the port itself', () => {
    expect(closedWith({ message: 'No such native application dev.devtab.companion' })).toMatchObject({
      kind: 'not-found',
    });
    expect(closedWith(null)).toMatchObject({ kind: 'exited' });
    expect(closedWith({ message: 'An unexpected error occurred' })).toMatchObject({ kind: 'closed' });
  });

  it('the system may ask before it starts the companion on Linux only, and never for Chrome', () => {
    const on = (platform: string): boolean => (vi.stubGlobal('navigator', { platform }), systemMayAsk());
    expect(['Linux x86_64', 'MacIntel', 'Win32'].map(on)).toEqual([true, false, false]);
    vi.stubGlobal('navigator', { platform: 'Linux x86_64' });
    expect(chromeSystemMayAsk()).toBe(false);
  });

  it('names the address of the extension’s pages in `hello`, and in no other frame', () => {
    const postMessage = vi.fn();
    const port = {
      onMessage: { addListener: () => undefined },
      onDisconnect: { addListener: () => undefined },
      postMessage,
      disconnect: () => undefined,
    };
    const page = 'moz-extension://0f1e2d3c-4b5a-4697-8899-aabbccddeeff/';
    vi.stubGlobal('chrome', { runtime: { connectNative: () => port, getURL: (path: string) => `${page}${path}` } });
    const link = nativeLink({ onMessage: () => undefined, onClose: () => undefined });
    const hello = { type: 'hello', extension: '1.2.3', api: [1] } as const;
    link.send({ ...hello, api: [1] });
    link.send({ type: 'call', id: 1, method: 'projects.list' });
    expect(postMessage.mock.calls).toEqual([
      [{ ...hello, address: page }],
      [{ type: 'call', id: 1, method: 'projects.list' }],
    ]);
  });
});

describe('the keys', () => {
  const context = (mac: boolean) => ({
    actions: shortcutActions([], {}, {}, {}, TERMINAL_ACTIONS),
    bindings: new Map(),
    mac,
  });

  it('⇧⌘P / Ctrl+Shift+P is a private window: refused for every action', () => {
    for (const mac of [true, false])
      for (const id of ['tools:palette', 'terminal:palette', 'open:compare'])
        expect(refusalOf(chord('KeyP', { shift: true }), id, context(mac))).toEqual({ kind: 'chrome' });
  });

  it('every other key is as in Chrome', () => {
    expect(refusalOf(chord('KeyT'), 'open:compare', context(true))).toEqual({ kind: 'chrome' });
    expect(refusalOf(chord('KeyE', { shift: true }), 'open:compare', context(true))).toBeNull();
  });

  it('the terminal’s palette has keys Firefox hands to the page, taken by no other action', () => {
    const palette = TERMINAL_ACTIONS.find(action => action.id === 'terminal:palette')!;
    expect(refusalOf(palette.direct.mac!, palette.id, context(true))).toBeNull();
    expect(palette.direct.other).toBeNull();
    const after = TERMINAL_ACTIONS.flatMap(a => (a.afterPrefix ? [`${a.afterPrefix.shift}${a.afterPrefix.key}`] : []));
    expect(after.filter(key => key === 'true:')).toHaveLength(1);
    const direct = TERMINAL_ACTIONS.flatMap(a => (a.direct.mac ? [JSON.stringify({ ...a.direct.mac, key: '' })] : []));
    expect(direct.filter(key => key === JSON.stringify({ ...palette.direct.mac, key: '' }))).toHaveLength(1);
  });

  it('no other terminal key differs from Chrome’s', () => {
    expect(TERMINAL_ACTIONS.filter((action, i) => action !== CHROME_ACTIONS[i]).map(a => a.id)).toEqual([
      'terminal:palette',
    ]);
  });
});

describe('the permissions Firefox has no page for', () => {
  it('the clipboard: nothing to hold, nothing asked ahead', async () => {
    const seen: string[] = [];
    chromeClipboardPermission.watch(state => seen.push(state))();
    expect(seen).toEqual(['unknown']);
    expect(await chromeClipboardPermission.ask()).toBe('unknown');
  });

  it('notifications: the address of Firefox’s settings to copy, never opened', async () => {
    // That it shows Notifications is seen in a real Firefox (scripts/firefox/e2e.mjs).
    expect(chromeNotificationPermission.settingsAddress()).toBe('about:preferences#permissionsData');
    expect(await chromeNotificationPermission.openSettings()).toBe(false);
  });
});
