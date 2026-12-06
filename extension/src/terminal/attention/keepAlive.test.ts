/**
 * Seam `TerminalKeepAlive`: the default keeps the section mounted behind another one only in Pro and while a channel
 * outside the terminal's own tab is on; `neverKept` never does (as before step 25).
 */
import { neverKept, whileNotifying } from './keepAlive';
import { DEFAULT_ATTENTION_SETTINGS } from './settings';
import { describe, expect, it } from 'vitest';
import type { TerminalKeepAlive } from './keepAlive';
import type { TerminalAttentionSettings } from './settings';

const NOTHING_OUTSIDE: TerminalAttentionSettings = {
  ...DEFAULT_ATTENTION_SETTINGS,
  title: false,
  badge: false,
  toast: false,
  chrome: false,
  companion: false,
  sound: 'off',
};

describe('whileNotifying (the default)', () => {
  it('keeps the section in Pro with the defaults (the count, the button, the notification over the pages)', () => {
    expect(whileNotifying.keep({ attention: true, settings: DEFAULT_ATTENTION_SETTINGS })).toBe(true);
  });

  it('keeps it for any one channel outside the tab, and not for the marks alone', () => {
    expect(whileNotifying.keep({ attention: true, settings: NOTHING_OUTSIDE })).toBe(false);
    const one: Array<Partial<TerminalAttentionSettings>> = [
      { title: true },
      { badge: true },
      { toast: true },
      { chrome: true },
      { companion: true },
      { sound: 'notifications' },
      { sound: 'notifications-and-bell' },
    ];
    for (const change of one)
      expect(
        whileNotifying.keep({ attention: true, settings: { ...NOTHING_OUTSIDE, ...change } }),
        JSON.stringify(change),
      ).toBe(true);
  });

  it('free_edition: never, whatever the settings say', () => {
    const all = { ...DEFAULT_ATTENTION_SETTINGS, chrome: true, companion: true, sound: 'notifications' as const };
    expect(whileNotifying.keep({ attention: false, settings: all })).toBe(false);
  });
});

describe('every implementation', () => {
  const each: Array<[string, TerminalKeepAlive]> = [
    ['whileNotifying', whileNotifying],
    ['neverKept', neverKept],
  ];
  it.each(each)('%s keeps nothing in the free edition', (_name, seam) => {
    expect(seam.keep({ attention: false, settings: DEFAULT_ATTENTION_SETTINGS })).toBe(false);
  });

  it('neverKept: the section goes with its address, as before step 25', () => {
    expect(neverKept.keep({ attention: true, settings: DEFAULT_ATTENTION_SETTINGS })).toBe(false);
  });
});
