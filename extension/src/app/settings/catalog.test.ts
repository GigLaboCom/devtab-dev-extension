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
      expect(SETTINGS_AREAS).toContain(areaOf(entry));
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
    for (const block of SETTINGS_BLOCKS) expect(SETTINGS_AREAS).toContain(block.area);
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
      expect(parseRoute(entryHash(entry))).toEqual({ section: 'settings', area: areaOf(entry), setting: entry.id });
  });
});

describe('what this page has', () => {
  it('everything: every tab, the plan last', () => {
    expect(areasShown(ALL)).toEqual(SETTINGS_AREAS);
    expect(SETTINGS_AREAS.at(-1)).toBe('plan');
  });

  it('a fixed free build without the New Tab override: General holds the language alone, no Plan', () => {
    expect(areasShown(FREE_FIXED)).toEqual([
      'general',
      'start',
      'appearance',
      'editor',
      'shortcuts',
      'projects',
      'history',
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
