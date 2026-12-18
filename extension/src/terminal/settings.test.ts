/**
 * The terminal settings in chrome.storage.local: no record — the defaults; a field out of its values — its default;
 * only what differs from the defaults is stored, and a value the edition does not apply (`whenClosed: 'keep'` in Free)
 * stays as it is stored; every page follows a change.
 */
import {
  DEFAULT_TERMINAL_SETTINGS,
  saveTerminalSettings,
  TERMINAL_SETTINGS_KEY,
  terminalSettingsOf,
  watchTerminalSettings,
} from './settings';
import { describe, expect, it } from 'vitest';

const memoryArea = (initial: Record<string, unknown> = {}) => {
  const data: Record<string, unknown> = { ...initial };
  const listeners = new Set<(changes: Record<string, chrome.storage.StorageChange>, area: string) => void>();
  return {
    data,
    area: {
      get: (key: string) => Promise.resolve(key in data ? { [key]: data[key] } : {}),
      set: (items: Record<string, unknown>) => {
        const changes: Record<string, chrome.storage.StorageChange> = {};
        for (const [key, value] of Object.entries(items)) {
          changes[key] = { oldValue: data[key], newValue: value };
          data[key] = value;
        }
        for (const listener of [...listeners]) listener(changes, 'local');
        return Promise.resolve();
      },
    } as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set'>,
    onChanged: {
      addListener: (l: never) => listeners.add(l),
      removeListener: (l: never) => listeners.delete(l),
    } as unknown as Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>,
  };
};

describe('the terminal settings', () => {
  it('show_toolbar: shown by default; `false` is kept, anything else is the default', async () => {
    expect(terminalSettingsOf({ showToolbar: false }).showToolbar).toBe(false);
    expect(terminalSettingsOf({ showToolbar: 'no' }).showToolbar).toBe(true);
    const { area, data } = memoryArea();
    await saveTerminalSettings(area, { showToolbar: false });
    expect(data[TERMINAL_SETTINGS_KEY]).toEqual({ version: 1, showToolbar: false });
    await saveTerminalSettings(area, { showToolbar: true });
    expect(data[TERMINAL_SETTINGS_KEY]).toEqual({ version: 1 });
  });

  it('right_button_default (D102): copy, paste or menu by default; a chosen «menu» is stored, the default is not', async () => {
    expect(terminalSettingsOf(undefined).rightButton).toBe('copy-or-menu');
    expect(terminalSettingsOf({ version: 1, rightButton: 'menu' }).rightButton).toBe('menu');
    expect(terminalSettingsOf({ version: 1, rightButton: 'copy-on-select' }).rightButton).toBe('copy-on-select');
    expect(terminalSettingsOf({ version: 1, rightButton: 'paste' }).rightButton).toBe('copy-or-menu');
    const { area, data } = memoryArea();
    await saveTerminalSettings(area, { rightButton: 'menu' });
    expect(data[TERMINAL_SETTINGS_KEY]).toEqual({ version: 1, rightButton: 'menu' });
    await saveTerminalSettings(area, { rightButton: 'copy-or-menu' });
    expect(data[TERMINAL_SETTINGS_KEY]).toEqual({ version: 1 });
  });

  it('settings_defaults: no record — the defaults; `fontSize: 99` — 13 (out of bounds), the other fields as stored', () => {
    expect(terminalSettingsOf(undefined)).toEqual(DEFAULT_TERMINAL_SETTINGS);
    expect(DEFAULT_TERMINAL_SETTINGS).toEqual({
      version: 1,
      rightButton: 'copy-or-menu',
      optionAsMeta: 'left',
      fontSize: 13,
      confirmClose: true,
      whenClosed: 'keep',
      minimumContrast: 3,
      boldIsBright: false,
      addressOpensIn: 'chrome',
      pathClick: 'editor',
      linksInText: true,
      afterCopy: 'clear',
      attention: {
        whenAsks: true,
        whenFinishes: true,
        longCommandSeconds: 5,
        marks: true,
        title: true,
        badge: true,
        toast: true,
        chrome: false,
        companion: false,
        text: 'generic',
        sound: 'off',
        shellMarks: 'off',
      },
      showToolbar: true,
    });
    expect(terminalSettingsOf({ version: 1, fontSize: 99, confirmClose: false })).toEqual({
      ...DEFAULT_TERMINAL_SETTINGS,
      confirmClose: false,
    });
    expect(terminalSettingsOf({ fontSize: 7.5, minimumContrast: 2, whenClosed: 'later' })).toEqual(
      DEFAULT_TERMINAL_SETTINGS,
    );
    expect(terminalSettingsOf({ version: 2, fontSize: 20 })).toEqual(DEFAULT_TERMINAL_SETTINGS);
    expect(terminalSettingsOf('keep')).toEqual(DEFAULT_TERMINAL_SETTINGS);
  });

  it('address_setting_unknown, path_click_unknown: a value the links do not know is the default (step 21)', () => {
    expect(terminalSettingsOf({ version: 1, addressOpensIn: 'firefox', pathClick: 'run', linksInText: 'no' })).toEqual(
      DEFAULT_TERMINAL_SETTINGS,
    );
    expect(terminalSettingsOf({ addressOpensIn: 'system', pathClick: 'system', linksInText: false })).toEqual({
      ...DEFAULT_TERMINAL_SETTINGS,
      addressOpensIn: 'system',
      pathClick: 'system',
      linksInText: false,
    });
  });

  it('stores only what differs from the defaults; the fields it does not change stay as stored', async () => {
    const store = memoryArea({ [TERMINAL_SETTINGS_KEY]: { version: 1, whenClosed: 'keep', fontSize: 15 } });
    await saveTerminalSettings(store.area, { fontSize: 13, confirmClose: false });
    expect(store.data[TERMINAL_SETTINGS_KEY]).toEqual({ version: 1, whenClosed: 'keep', confirmClose: false });
  });

  it('every page follows a change: the stored settings first, then each change', async () => {
    const store = memoryArea();
    const seen: number[] = [];
    const undo = await watchTerminalSettings(store, settings => seen.push(settings.fontSize));
    await saveTerminalSettings(store.area, { fontSize: 14 });
    undo();
    await saveTerminalSettings(store.area, { fontSize: 15 });
    expect(seen).toEqual([13, 14]);
  });
});
