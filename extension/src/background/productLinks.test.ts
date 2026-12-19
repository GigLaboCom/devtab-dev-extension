/**
 * The service worker's side of the product's links (./productLinks.ts) and the start page's mark (src/start/whatsNew.ts):
 * the page after removal is set as it is, only with its link; an update marks the version, a first installation does
 * not; the line is due for the version that runs and goes when closed.
 */
import { startProductLinks } from './productLinks';
import { closeWhatsNew, WHATS_NEW_KEY, whatsNewDue } from '@src/start/whatsNew';
import { describe, expect, it } from 'vitest';
import type { WhatsNewArea } from '@src/start/whatsNew';

const memoryArea = (items: Record<string, unknown> = {}): WhatsNewArea & { items: Record<string, unknown> } => ({
  items,
  get: async key => (key in items ? { [key]: items[key] } : {}),
  set: async more => void Object.assign(items, more),
  remove: async key => void delete items[key],
});

const worker = (version = '1.2.3') => {
  const calls: string[] = [];
  type Details = { reason: string; previousVersion?: string };
  const listeners: ((details: Details) => void)[] = [];
  const area = memoryArea();
  const api = {
    runtime: {
      setUninstallURL: async (url: string) => void calls.push(url),
      getManifest: () => ({ version }),
      onInstalled: { addListener: (listener: (details: Details) => void) => void listeners.push(listener) },
    },
    area,
  };
  const fire = async (reason: string, previousVersion?: string) => {
    for (const listener of listeners) listener({ reason, ...(previousVersion && { previousVersion }) });
    await Promise.resolve();
  };
  return { api, calls, listeners, area, fire };
};

const warn = () => undefined;

describe('the product links in the service worker', () => {
  it('sets the page after removal as the build gives it, nothing added', async () => {
    const w = worker();
    startProductLinks(w.api, { uninstall: 'https://site.example/uninstalled/' }, warn);
    await Promise.resolve();
    expect(w.calls).toEqual(['https://site.example/uninstalled/']);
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
