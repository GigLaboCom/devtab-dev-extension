/**
 * The Settings page's own search (./search.ts): titles, words and descriptions of every tab, the finder's matcher —
 * case, diacritics and a small typo forgiven —, the tab said, a Pro setting's note where the edition lacks it, nothing
 * for nothing.
 */
import { searchSettings, spansOf } from './search';
import { describe, expect, it } from 'vitest';
import type { SettingsContext } from './catalog';

const PRO: SettingsContext = {
  has: { newTab: true, shell: true, editor: true, shortcuts: true, licence: false },
  features: { history: true, automaticCopying: true, editorProfiles: true, projectEditorSettings: true },
};
const FREE: SettingsContext = {
  ...PRO,
  features: { history: false, automaticCopying: false, editorProfiles: false, projectEditorSettings: false },
};

const ids = (query: string, context = PRO) => searchSettings(query, context).map(m => m.entry.id);

describe('the search of settings', () => {
  it('finds a setting by its title, best first, whatever the case', () => {
    expect(ids('wrap long lines')[0]).toBe('soft-wrap');
    expect(ids('BREADCRUMB')[0]).toBe('breadcrumb');
    expect(ids('Theme')).toEqual(expect.arrayContaining(['theme-mode', 'light-theme', 'dark-theme']));
  });

  it('forgives a small typo and letters in order, as the finder does', () => {
    expect(ids('breadcrum')).toContain('breadcrumb');
    expect(ids('bradcrumb')).toContain('breadcrumb');
    expect(ids('lnnum')).toContain('line-numbers');
  });

  it('finds by the words of a setting and by its description, and says which word matched', () => {
    const byWord = searchSettings('hotkey', PRO);
    expect(byWord[0]!.entry.id).toBe('shortcuts');
    expect(byWord[0]!.match.keyword).toBe('hotkey');
    const byDescription = searchSettings('clipboard', PRO).find(m => m.entry.id === 'auto-copy')!;
    expect(byDescription).toBeDefined();
    // Said by marking the description's word, not as "matches …" with the whole sentence.
    const zshrc = searchSettings('zshrc', PRO).find(m => m.entry.id === 'files-that-run')!;
    expect(zshrc.match.keyword).toBe('zshrc');
    const tab = searchSettings('drawn', PRO).find(m => m.entry.id === 'indent-size')!;
    expect(tab.match.keyword).toBeUndefined();
    expect(tab.marked).toEqual([[40, 45]]);
  });

  it('search_finds: the terminal’s settings by their words, in the tab Terminal', () => {
    expect(ids('right click')[0]).toBe('terminal-right-button');
    expect(ids('prefix')[0]).toBe('terminal-shortcuts');
    expect(ids('clipboard')).toContain('terminal-clipboard');
    expect(searchSettings('prefix', PRO)[0]!.place.area).toBe('Terminal');
  });

  it('every row says its tab', () => {
    const found = searchSettings('trusted', PRO)[0]!;
    expect([found.entry.id, found.place.area]).toEqual(['trusted-folders', 'Projects & Companion']);
    expect(searchSettings('keep a history', PRO)[0]!.place.area).toBe('History & data');
  });

  it('the local history the companion keeps: by its title, its words and its command, in Projects & Companion', () => {
    const found = searchSettings('local history', PRO)[0]!;
    expect([found.entry.id, found.entry.title, found.place.area]).toEqual([
      'companion-history',
      'Local history',
      'Projects & Companion',
    ]);
    expect(ids('retention')).toContain('companion-history');
    expect(ids('devtab history')[0]).toBe('companion-history');
    // Shown, never set from here: its line in «Set in the companion».
    expect(found.entry.anchor).toEqual(['[data-companion-line="history"]', '[data-setting="companion-decides"]']);
  });

  it('finds a Pro setting in the free edition too, with its quiet note', () => {
    const free = searchSettings('copy automatically', FREE)[0]!;
    expect([free.entry.id, free.place.note]).toEqual(['auto-copy', 'Part of Pro']);
    expect(searchSettings('copy automatically', PRO)[0]!.place.note).toBeUndefined();
    expect(searchSettings('master password', FREE)[0]!.place.note).toBe('Part of Pro');
  });

  it('nothing for nothing: an empty query, or one that matches no setting', () => {
    expect(searchSettings('', PRO)).toEqual([]);
    expect(searchSettings('   ', PRO)).toEqual([]);
    expect(searchSettings('zqxjv', PRO)).toEqual([]);
  });

  it('a short list: at most eight rows', () => {
    expect(searchSettings('e', PRO).length).toBeLessThanOrEqual(8);
  });

  it('a setting this page does not have is not found (the licence’s, without a licence)', () => {
    expect(ids('licence key')).not.toContain('licence');
    expect(ids('licence key', { ...PRO, has: { ...PRO.has, licence: true } })).toContain('licence');
  });
});

describe('the words marked in a description', () => {
  it('each word of two letters or more, as often as it stands, folded', () => {
    expect(spansOf('tab', 'What Tab inserts and what one tab is')).toEqual([
      [5, 8],
      [30, 33],
    ]);
    expect(spansOf('a', 'a b c')).toEqual([]);
    expect(spansOf('one tab', 'one tab')).toEqual([
      [0, 3],
      [4, 7],
    ]);
  });
});
