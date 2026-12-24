/**
 * The service worker's side of the product's links (./productLinks.ts) and the start page's mark (src/start/whatsNew.ts):
 * the page after removal is set with its link, the version that runs and the system, only with its link; an update marks the
 * version, a first installation does not; the line is due for the version that runs and goes when closed. And the
 * start of the count for the ask for a review (src/start/reviewAsk.ts): on an installation or an update, only in the
 * store the running extension came from.
 */
import { startProductLinks, uninstallAddress } from './productLinks';
import { REVIEW_ASK_KEY } from '@src/start/reviewAsk';
import { closeWhatsNew, WHATS_NEW_KEY, whatsNewDue } from '@src/start/whatsNew';
import { describe, expect, it } from 'vitest';
import type { WhatsNewArea } from '@src/start/whatsNew';

const memoryArea = (items: Record<string, unknown> = {}): WhatsNewArea & { items: Record<string, unknown> } => ({
  items,
  get: async key => (key in items ? { [key]: items[key] } : {}),
  set: async more => void Object.assign(items, more),
  remove: async key => void delete items[key],
});

const STORE_ID = 'mnfcfkpleneokhfpkimoogljdhighhfn';
const STORE = `https://store.example/detail/name/${STORE_ID}`;

const worker = (version = '1.2.3', id = 'abcdefghijklmnopabcdefghijklmnop', os = 'mac') => {
  const calls: string[] = [];
  type Details = { reason: string; previousVersion?: string };
  const listeners: ((details: Details) => void)[] = [];
  const area = memoryArea();
  const api = {
    runtime: {
      setUninstallURL: async (url: string) => void calls.push(url),
      getPlatformInfo: async () => ({ os }),
      getManifest: () => ({ version }),
      id,
      onInstalled: { addListener: (listener: (details: Details) => void) => void listeners.push(listener) },
    },
    area,
    now: () => 1_000,
  };
  const fire = async (reason: string, previousVersion?: string) => {
    for (const listener of listeners) listener({ reason, ...(previousVersion && { previousVersion }) });
    await Promise.resolve();
  };
  return { api, calls, listeners, area, fire };
};

const warn = () => undefined;

/** After every promise already made: the system is asked before the page is set. */
const settled = () => new Promise(resolve => setTimeout(resolve));

describe('the product links in the service worker', () => {
  it('sets the page after removal with the version that runs and the system, and nothing else', async () => {
    const w = worker('1.2.3');
    startProductLinks(w.api, { uninstall: 'https://site.example/uninstalled/' }, warn);
    await settled();
    expect(w.calls).toEqual(['https://site.example/uninstalled/?v=1.2.3&os=mac']);
  });

  it('sets it without the system when Chrome does not say, or names one the site does not know', async () => {
    const silent = worker();
    silent.api.runtime.getPlatformInfo = async () => {
      throw new Error('no answer');
    };
    const other = worker('1.2.3', undefined, 'openbsd');
    for (const w of [silent, other]) {
      startProductLinks(w.api, { uninstall: 'https://site.example/uninstalled/' }, warn);
      await settled();
      expect(w.calls).toEqual(['https://site.example/uninstalled/?v=1.2.3']);
    }
  });

  it('adds each system the site knows', () => {
    for (const os of ['mac', 'win', 'linux', 'cros'])
      expect(uninstallAddress('https://site.example/uninstalled/', '0.2.0', os)).toBe(
        `https://site.example/uninstalled/?v=0.2.0&os=${os}`,
      );
  });

  it('adds the version to the address, encoded', () => {
    expect(uninstallAddress('https://site.example/uninstalled/', '0.2.0')).toBe(
      'https://site.example/uninstalled/?v=0.2.0',
    );
    expect(uninstallAddress('https://site.example/ru/uninstalled/', '10.4.1.7')).toBe(
      'https://site.example/ru/uninstalled/?v=10.4.1.7',
    );
    expect(uninstallAddress('https://site.example/uninstalled/', '1 2&x')).toBe(
      'https://site.example/uninstalled/?v=1+2%26x',
    );
  });

  it('a failure to set the page is a warning, not a crash', async () => {
    const w = worker();
    const warned: string[] = [];
    w.api.runtime.setUninstallURL = async () => {
      throw new Error('refused');
    };
    startProductLinks(w.api, { uninstall: 'https://site.example/uninstalled/' }, what => void warned.push(what));
    await settled();
    expect(warned).toEqual(['set the uninstall page']);
  });

  it('without links: no call, no listener', async () => {
    const w = worker();
    startProductLinks(w.api, {}, warn);
    await Promise.resolve();
    expect(w.calls).toEqual([]);
    expect(w.listeners).toHaveLength(0);
  });

  it('marks the version on an update; not on the first installation or Chrome’s own update', async () => {
    const w = worker('1.2.3');
    startProductLinks(w.api, { release: 'https://code.example/releases/v1.2.3' }, warn);
    await w.fire('install');
    await w.fire('chrome_update');
    expect(w.area.items).toEqual({});
    await w.fire('update', '1.2.2');
    expect(w.area.items).toEqual({ [WHATS_NEW_KEY]: { version: '1.2.3' } });
  });

  it('a reload — the restart for the companion’s port, ↻ — is an update from the same version: no mark', async () => {
    const w = worker('1.2.3');
    startProductLinks(w.api, { release: 'https://code.example/releases/v1.2.3' }, warn);
    await w.fire('update', '1.2.3');
    expect(w.area.items).toEqual({});
  });
});

describe('the count for the ask for a review', () => {
  it('starts on an installation, or on the update that brings it, in the store the extension came from', async () => {
    for (const reason of ['install', 'update']) {
      const w = worker('1.2.3', STORE_ID);
      startProductLinks(w.api, { store: STORE }, warn);
      await w.fire(reason, reason === 'update' ? '1.2.2' : undefined);
      await Promise.resolve();
      expect(w.area.items[REVIEW_ASK_KEY], reason).toEqual({ since: 1_000, days: 0, closed: 0, done: false });
    }
  });

  it('never over a count already started, nor on Chrome’s own update', async () => {
    const w = worker('1.2.3', STORE_ID);
    const kept = { since: 5, days: 3, closed: 1, again: 9, done: false };
    w.area.items[REVIEW_ASK_KEY] = kept;
    startProductLinks(w.api, { store: STORE }, warn);
    await w.fire('chrome_update');
    await w.fire('update', '1.2.2');
    await Promise.resolve();
    expect(w.area.items[REVIEW_ASK_KEY]).toEqual(kept);
  });

  it('a build no store knows — another id, or no store links — counts nothing', async () => {
    for (const [id, links] of [
      ['abcdefghijklmnopabcdefghijklmnop', { store: STORE }],
      [STORE_ID, {}],
    ] as const) {
      const w = worker('1.2.3', id);
      startProductLinks(w.api, links, warn);
      expect(w.listeners).toHaveLength(0);
    }
  });
});

describe('the start page’s line after an update', () => {
  it('is due for the version that runs, until it is closed', async () => {
    const area = memoryArea({ [WHATS_NEW_KEY]: { version: '1.2.3' } });
    expect(await whatsNewDue(area, '1.2.3')).toBe(true);
    await closeWhatsNew(area);
    expect(await whatsNewDue(area, '1.2.3')).toBe(false);
    expect(area.items).toEqual({});
  });

  it('a mark of another version is not shown and goes; no mark, no line', async () => {
    const area = memoryArea({ [WHATS_NEW_KEY]: { version: '1.2.2' }, other: 1 });
    expect(await whatsNewDue(area, '1.2.3')).toBe(false);
    expect(area.items).toEqual({ other: 1 });
    expect(await whatsNewDue(memoryArea(), '1.2.3')).toBe(false);
  });
});
