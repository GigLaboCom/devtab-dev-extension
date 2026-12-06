/**
 * The notifications' settings in `terminalSettings.attention`: each field on its own, only what differs from the
 * defaults is stored, the object goes when nothing differs; a record without the field reads the defaults.
 */
import { attentionSettingsOf, DEFAULT_ATTENTION_SETTINGS, notifiesOutside, storedAttention } from './settings';
import { saveTerminalSettings, TERMINAL_SETTINGS_KEY, terminalSettingsOf } from '../settings';
import { describe, expect, it } from 'vitest';

describe('the notifications’ settings', () => {
  it('the defaults: marks, the title, the button and the pages on; the system and the sound off', () => {
    expect(DEFAULT_ATTENTION_SETTINGS).toMatchObject({
      marks: true,
      title: true,
      badge: true,
      toast: true,
      chrome: false,
      companion: false,
      text: 'generic',
      sound: 'off',
      shellMarks: 'off',
      longCommandSeconds: 5,
    });
    expect(terminalSettingsOf({ version: 1 }).attention).toEqual(DEFAULT_ATTENTION_SETTINGS);
  });

  it('each field on its own: one out of its values is its default, the others stay', () => {
    expect(attentionSettingsOf({ longCommandSeconds: 7, toast: false, sound: 'loud' })).toEqual({
      ...DEFAULT_ATTENTION_SETTINGS,
      toast: false,
    });
    expect(attentionSettingsOf('yes')).toEqual(DEFAULT_ATTENTION_SETTINGS);
    expect(terminalSettingsOf({ attention: { chrome: true, text: 'program' } }).attention).toEqual({
      ...DEFAULT_ATTENTION_SETTINGS,
      chrome: true,
      text: 'program',
    });
  });

  it('only what differs is stored; nothing differing removes the object, the other fields stay', async () => {
    expect(storedAttention({ ...DEFAULT_ATTENTION_SETTINGS })).toBeUndefined();
    expect(storedAttention({ ...DEFAULT_ATTENTION_SETTINGS, sound: 'notifications' })).toEqual({
      sound: 'notifications',
    });
    const data: Record<string, unknown> = { [TERMINAL_SETTINGS_KEY]: { version: 1, fontSize: 20 } };
    const area = {
      get: (key: string) => Promise.resolve({ [key]: data[key] }),
      set: (items: Record<string, unknown>) => {
        Object.assign(data, items);
        return Promise.resolve();
      },
    } as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set'>;
    await saveTerminalSettings(area, { attention: { ...DEFAULT_ATTENTION_SETTINGS, badge: false } });
    expect(data[TERMINAL_SETTINGS_KEY]).toEqual({ version: 1, fontSize: 20, attention: { badge: false } });
    await saveTerminalSettings(area, { attention: { ...DEFAULT_ATTENTION_SETTINGS } });
    expect(data[TERMINAL_SETTINGS_KEY]).toEqual({ version: 1, fontSize: 20 });
  });

  it('a channel outside the terminal’s tab: any of the title, the button, the pages, the system, the sound', () => {
    expect(notifiesOutside(DEFAULT_ATTENTION_SETTINGS)).toBe(true);
    const none = { ...DEFAULT_ATTENTION_SETTINGS, title: false, badge: false, toast: false };
    expect(notifiesOutside(none)).toBe(false);
    expect(notifiesOutside({ ...none, sound: 'notifications' })).toBe(true);
    expect(notifiesOutside({ ...none, companion: true })).toBe(true);
  });
});
