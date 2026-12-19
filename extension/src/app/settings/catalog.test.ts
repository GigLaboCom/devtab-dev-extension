/**
 * The list of definitions the Settings page, its search and the finder read (./catalog.ts): every entry is whole and
 * unique, every block has an area, the start page's parts are in it from their own definitions, the tabs and the
 * places follow what the page has and what the edition includes. That every control the page draws stands inside an
 * entry is held by ../sections/SettingsPage.test.tsx, where the page is drawn.
 */
import {
  SETTINGS_AREAS,
  SETTINGS_BLOCKS,
  areaOf,
  areasShown,
  entriesHere,
  entryHash,
  isSettingsWord,
  settingEntries,
  settingPlaces,
  settingsHash,
} from './catalog';
import { parseRoute } from '../route';
import { START_PARTS } from '@src/start/parts/index';
import { describe, expect, it } from 'vitest';
import type { SettingsContext } from './catalog';

const ALL: SettingsContext = {
  has: { newTab: true, shell: true, editor: true, shortcuts: true, licence: true },
  features: { history: true, automaticCopying: true, editorProfiles: true, projectEditorSettings: true },
};
const FREE_FIXED: SettingsContext = {
  has: { newTab: false, shell: true, editor: true, shortcuts: true, licence: false },
  features: { history: false, automaticCopying: false, editorProfiles: false, projectEditorSettings: false },
};

describe('the settings list', () => {
  const entries = settingEntries();

  it('every entry has an area, a title, a description, words and somewhere to be found', () => {
    for (const entry of entries) {
      // `plan`: the licence and the plans, found here but drawn on the Pro page (pro-page).
      expect([...SETTINGS_AREAS, 'plan']).toContain(areaOf(entry));
      expect(entry.title.trim(), entry.id).not.toBe('');
      expect(entry.description.trim(), entry.id).not.toBe('');
      expect(entry.words.length, entry.id).toBeGreaterThan(0);
      expect(entry.anchor.length, entry.id).toBeGreaterThan(0);
      for (const word of entry.words) expect(word, entry.id).toBe(word.toLowerCase());
    }
  });

  it('ids are unique and fit an address', () => {
    const ids = entries.map(e => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(isSettingsWord(id), id).toBe(true);
    for (const area of SETTINGS_AREAS) expect(isSettingsWord(area)).toBe(true);
    expect(new Set(SETTINGS_BLOCKS.map(b => b.id)).size).toBe(SETTINGS_BLOCKS.length);
  });

  it('every area has a block, and every block an area of the list', () => {
    for (const area of SETTINGS_AREAS)
      expect(
        SETTINGS_BLOCKS.some(b => b.area === area),
        area,
      ).toBe(true);
    for (const block of SETTINGS_BLOCKS) expect([...SETTINGS_AREAS, 'plan']).toContain(block.area);
    expect(SETTINGS_AREAS).not.toContain('plan');
  });

  it('every part of the start page is an entry of its own, from its definition (this list names none)', () => {
    for (const part of START_PARTS) {
      const entry = entries.find(e => e.anchor.includes(`[data-part="${part.id}"]`));
      expect(entry, part.id).toBeDefined();
      expect([entry!.title, entry!.description, areaOf(entry!)]).toEqual([part.title, part.description, 'start']);
    }
    // A part given to the page is found as its definition says.
    const extra = { ...START_PARTS[0]!, id: 'aNewPart', title: 'A new part' };
    expect(settingEntries([...START_PARTS, extra]).find(e => e.title === 'A new part')?.id).toBe('start-a-new-part');
  });

  it('stands in the order of the tabs and their blocks', () => {
    const order = entries.map(e => SETTINGS_BLOCKS.findIndex(b => b.id === e.block));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('an address for each tab and setting, which the page’s route reads back', () => {
    expect(settingsHash()).toBe('#/settings');
    expect(settingsHash('editor')).toBe('#/settings/editor');
    for (const entry of entries)
      if (areaOf(entry) !== 'plan')
        expect(parseRoute(entryHash(entry))).toEqual({ section: 'settings', area: areaOf(entry), setting: entry.id });
    // The licence and the plans lead to the Pro page; the plans ask for the list there.
    expect(parseRoute(entryHash(entries.find(e => e.id === 'licence')!))).toEqual({ section: 'pro' });
    expect(parseRoute(entryHash(entries.find(e => e.id === 'plans')!))).toEqual({ section: 'pro', plans: true });
  });
});

describe('what this page has', () => {
  it('everything: every tab, About last and History & data before it (Pro is a page of its own)', () => {
    expect(areasShown(ALL)).toEqual(SETTINGS_AREAS);
    expect(SETTINGS_AREAS.slice(-2)).toEqual(['history', 'about']);
  });

  it('a fixed free build without the New Tab override: General holds the language alone, no Plan', () => {
    expect(areasShown(FREE_FIXED)).toEqual([
      'general',
      'start',
      'appearance',
      'editor',
      'shortcuts',
      'projects',
      'terminal',
      'history',
      'about',
    ]);
    // Its settings are still found — those of the edition with their note; the licence's are not there at all.
    const ids = entriesHere(FREE_FIXED).map(e => e.id);
    expect(ids).toContain('auto-copy');
    expect(ids).toContain('language');
    expect(ids).not.toContain('new-tab');
    expect(ids).not.toContain('licence');
  });

  it('no editor, no shortcuts, no shell: those blocks and their settings are not there', () => {
    const bare = { ...ALL, has: { ...ALL.has, editor: false, shortcuts: false, shell: false } };
    expect(areasShown(bare)).not.toContain('editor');
    expect(areasShown(bare)).not.toContain('shortcuts');
    expect(entriesHere(bare).map(e => e.id)).not.toContain('breadcrumb');
    expect(entriesHere(bare).map(e => e.id)).not.toContain('sidebar');
  });
});

describe('Settings → Terminal', () => {
  /** The step's entries and their blocks; a later step adds blocks and entries to the tab without changing this. */
  const TERMINAL = [
    ['terminal-access', 'terminal-access'],
    ['terminal-right-button', 'terminal-mouse'],
    ['terminal-clipboard', 'terminal-mouse'],
    ['terminal-after-copy', 'terminal-mouse'],
    ['terminal-option-meta', 'terminal-keys'],
    ['terminal-shortcuts', 'terminal-keys'],
    ['terminal-font-size', 'terminal-display'],
    ['terminal-min-contrast', 'terminal-display'],
    ['terminal-bold-bright', 'terminal-display'],
    ['terminal-when-closed', 'terminal-tabs'],
    ['terminal-confirm-close', 'terminal-tabs'],
  ] as const;

  it('catalog_has_the_area: the tab after Projects & Companion, its blocks in order, the entries in their blocks', () => {
    expect(SETTINGS_AREAS.indexOf('terminal')).toBe(SETTINGS_AREAS.indexOf('projects') + 1);
    const blocks = SETTINGS_BLOCKS.filter(b => b.area === 'terminal').map(b => b.id);
    const order = ['terminal-access', 'terminal-mouse', 'terminal-keys', 'terminal-display', 'terminal-tabs'];
    expect(blocks.filter(id => order.includes(id))).toEqual(order);
    const here = settingEntries().filter(e => areaOf(e) === 'terminal');
    expect(here.map(e => [e.id, e.block])).toEqual(expect.arrayContaining(TERMINAL.map(([id, block]) => [id, block])));
    for (const entry of here) {
      expect(entry.block.startsWith('terminal-'), entry.id).toBe(true);
      expect(entry.anchor, entry.id).toEqual([`[data-setting="${entry.id}"]`]);
    }
    expect(areasShown(FREE_FIXED)).toContain('terminal');
    expect(settingsHash('terminal')).toBe('#/settings/terminal');
  });

  it('each entry is a place of the finder: «Setting · Terminal»', () => {
    const places = settingPlaces(ALL);
    for (const [id] of TERMINAL)
      expect(
        places.find(p => p.id === `settings/${id}`),
        id,
      ).toMatchObject({ kind: 'setting', area: 'Terminal' });
    expect(places.find(p => p.id === 'settings/terminal-right-button')).toMatchObject({
      title: 'Right button',
      hash: '#/settings/terminal/terminal-right-button',
    });
  });

  it('step 21: the block of links after the mouse’s, its three settings found by their words', () => {
    const blocks = SETTINGS_BLOCKS.filter(b => b.area === 'terminal').map(b => b.id);
    expect(blocks.indexOf('terminal-links')).toBe(blocks.indexOf('terminal-mouse') + 1);
    const here = settingEntries().filter(e => e.block === 'terminal-links');
    expect(here.map(e => e.id)).toEqual(['terminal-address-opens-in', 'terminal-path-click', 'terminal-links-in-text']);
    const places = settingPlaces(ALL);
    expect(places.find(p => p.id === 'settings/terminal-address-opens-in')).toMatchObject({
      title: 'Open web addresses in',
      area: 'Terminal',
      hash: '#/settings/terminal/terminal-address-opens-in',
    });
    expect(places.find(p => p.id === 'settings/terminal-path-click')?.keywords).toEqual(
      expect.arrayContaining(['finder', 'file explorer', 'default app']),
    );
    expect(places.find(p => p.id === 'settings/terminal-links-in-text')?.title).toBe('Find links in text');
  });

  it('step 23: the time limit of sessions without a view, in Tabs right after «When a terminal is closed»', () => {
    const tabs = settingEntries()
      .filter(e => e.block === 'terminal-tabs')
      .map(e => e.id);
    expect(tabs.indexOf('terminal-lost-after')).toBe(tabs.indexOf('terminal-when-closed') + 1);
    expect(settingPlaces(ALL).find(p => p.id === 'settings/terminal-lost-after')).toMatchObject({
      kind: 'setting',
      area: 'Terminal',
      title: 'End sessions without a view after',
      // The sessions' place's «Change it» goes here (src/shared/terminalProtocol.ts, TERMINAL_NAVIGABLE).
      hash: '#/settings/terminal/terminal-lost-after',
    });
  });
});

describe('the settings as the finder’s places', () => {
  it('each a place of its own: its title and words, its tab said, its address; no description unless asked', () => {
    const places = settingPlaces(ALL);
    const wrap = places.find(p => p.id === 'settings/soft-wrap')!;
    expect(wrap).toMatchObject({ kind: 'setting', title: 'Wrap long lines', area: 'Editor' });
    expect(wrap.hash).toBe('#/settings/editor/soft-wrap');
    expect(wrap.keywords).not.toContain('Long lines wrap in a single file.');
    expect(settingPlaces(ALL, { describe: true }).find(p => p.id === 'settings/soft-wrap')!.keywords).toContain(
      'Long lines wrap in a single file.',
    );
    expect(places.some(p => p.note)).toBe(false);
  });

  it('in the free edition a Pro setting is found with its quiet note; where the edition is not known, without', () => {
    const free = settingPlaces(FREE_FIXED);
    expect(free.find(p => p.id === 'settings/auto-copy')?.note).toBe('Part of Pro');
    expect(free.find(p => p.id === 'settings/history-on')?.note).toBe('Part of Pro');
    expect(free.find(p => p.id === 'settings/soft-wrap')?.note).toBeUndefined();
    const unknown = settingPlaces({ has: FREE_FIXED.has });
    expect(unknown.find(p => p.id === 'settings/auto-copy')?.note).toBeUndefined();
  });
});
