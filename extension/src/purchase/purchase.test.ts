/**
 * Seam `Purchase` (./purchase.ts) and its root: the root names Settings → Plan; in a build that follows a licence the
 * method goes there, in a build whose edition is fixed (Pro or free) it leads nowhere and moves nothing — and it asks
 * nothing of the network, storage or the service worker in any of them. It is the one place that knows where the
 * action of a Pro notice leads: no notice and no place names that address.
 */
import { purchase } from './index';
import { nowhere } from './nowhere';
import { toPlan } from './toPlan';
import { ROOT_LINE, parseVariants, writtenChoice } from '../../build/variants';
import { fixedFree } from '../edition/fixedFree';
import { fixedPro } from '../edition/fixedPro';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { EditionSource } from '../edition/source';
import type { PurchaseFactory } from './purchase';

const HERE = resolve(__dirname);
const SRC = resolve(HERE, '..');

afterEach(() => vi.unstubAllGlobals());

/** The method of a page whose edition source is `id`, with what it moved the page to and what else it touched. */
const pageWith = (factory: PurchaseFactory, id: EditionSource['id']) => {
  const navigate = vi.fn();
  const fetch = vi.fn();
  const chrome = { storage: { local: { get: vi.fn(), set: vi.fn() } }, runtime: { sendMessage: vi.fn() } };
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('chrome', chrome);
  const method = factory({ source: { id }, navigate });
  const touched = () =>
    [fetch, chrome.storage.local.get, chrome.storage.local.set, chrome.runtime.sendMessage].some(
      f => f.mock.calls.length > 0,
    );
  return { method, navigate, touched };
};

describe('the root of the way towards buying Pro', () => {
  it('names Settings → Plan', () => {
    expect(purchase).toBe(toPlan);
    expect(writtenChoice(resolve(HERE, 'index.ts'))).toBe('toPlan');
  });

  it('is switched by the build without editing it: DEVTAB_VARIANT=purchase:nowhere', () => {
    expect(parseVariants('proNotice:popover,purchase:nowhere', SRC).get('purchase')).toBe('nowhere');
    const switched = readFileSync(resolve(HERE, 'index.ts'), 'utf-8').replace(
      ROOT_LINE,
      (_all, _was: string, name: string) => `export { nowhere as ${name} } from './nowhere';`,
    );
    expect(switched).toContain("export { nowhere as purchase } from './nowhere';");
  });
});

describe('toPlan in each edition source', () => {
  it('licensed (the Plan tab exists): leads there; the action goes to #/settings/plan/plans', () => {
    const { method, navigate, touched } = pageWith(toPlan, 'licensed');
    expect(method.leads).toBe(true);
    expect(method.toPurchase({ feature: 'history', place: 'tool-page' })).toBe('went');
    expect(navigate).toHaveBeenCalledExactlyOnceWith('#/settings/plan/plans');
    expect(touched()).toBe(false);
  });

  it.each([
    ['fixedFree', fixedFree.id],
    ['fixedPro', fixedPro.id],
  ] as const)('%s (no Plan tab): leads nowhere, and asked anyway, moves nothing', (_name, id) => {
    const { method, navigate, touched } = pageWith(toPlan, id);
    expect(method.leads).toBe(false);
    expect(method.toPurchase({ feature: 'editorProfiles', place: 'settings-editor' })).toBe('nowhere');
    expect(navigate).not.toHaveBeenCalled();
    expect(touched()).toBe(false);
  });
});

describe('nowhere', () => {
  it.each(['licensed', 'fixedFree', 'fixedPro'] as const)('%s: leads nowhere and moves nothing', id => {
    const { method, navigate, touched } = pageWith(nowhere, id);
    expect(method.leads).toBe(false);
    expect(method.toPurchase({ feature: 'openFiles', place: 'opened-file' })).toBe('nowhere');
    expect(navigate).not.toHaveBeenCalled();
    expect(touched()).toBe(false);
  });
});

describe('the one place that knows where the action leads', () => {
  const files = (): ReadonlyArray<{ file: string; code: string }> => {
    const out: Array<{ file: string; code: string }> = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
          out.push({ file: relative(SRC, path), code: readFileSync(path, 'utf-8') });
      }
    };
    walk(SRC);
    return out;
  };

  it('the address of Settings → Plan is named only by the «Pro» entries’ module — and by the licence’s line over History', () => {
    const naming = files()
      .filter(f => /#\/settings\/plan\b|settingsHash\(\s*'plan'/.test(f.code))
      .map(f => f.file)
      .sort();
    // app/history/LicenceNotice.tsx: the licence state's link (pro-entitlement §6.7.5), not a Pro notice's action.
    // popup/items.ts: the toolbar menu's «Pro» item writes it again (the menu imports nothing of the page);
    // shared/terminalProtocol.ts: the places the terminal page may send the section to (its notices' «Pro» link).
    expect(naming).toEqual([
      'app/history/LicenceNotice.tsx',
      'plans/wanted.ts',
      'popup/items.ts',
      'shared/terminalProtocol.ts',
    ]);
  });

  it('the notices move no page and ask nothing themselves: their action is the method, reached through the seam', () => {
    for (const { file, code } of files().filter(f => f.file.startsWith('proNotice/'))) {
      const own = code.replace(/\/\*[\s\S]*?\*\//g, '');
      expect(own, file).not.toMatch(/#\/|location|history\.|\bgo\(|navigate\(|fetch\(|chrome\.|sendMessage/);
    }
  });

  it('the methods keep the request to themselves: no network, storage, worker or clock', () => {
    for (const { file, code } of files().filter(f => f.file.startsWith('purchase/'))) {
      const own = code.replace(/\/\*[\s\S]*?\*\//g, '');
      expect(own, file).not.toMatch(/fetch|chrome\.|storage|sendMessage|localStorage|indexedDB|Date\.now|console/);
    }
  });
});
