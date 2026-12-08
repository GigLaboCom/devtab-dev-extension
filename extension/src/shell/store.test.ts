import {
  DEFAULT_SHELL,
  SHELL_CACHE_KEY,
  SHELL_KEY,
  normalizeShell,
  paletteChoiceOf,
  withPaletteChoice,
  sidebarOf,
  withGroup,
  withSettingsArea,
  withSidebar,
} from './settings';
import { initialShell, readShellCache, saveShell, watchShell } from './store';
import { RECENT_KEY, SETTINGS_KEY, SHORTCUTS_KEY, START_CACHE_KEY } from '@src/start/settings';
import { fakeStorage } from '@src/test/fakes';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => window.localStorage.clear());

describe('shell settings', () => {
  it('the tool palette closes on Escape and after copying unless turned off (palette-close)', () => {
    expect(paletteChoiceOf(DEFAULT_SHELL, 'paletteEscCloses')).toBe(true);
    expect(paletteChoiceOf(DEFAULT_SHELL, 'paletteCopyCloses')).toBe(true);
    const off = withPaletteChoice(
      withPaletteChoice(DEFAULT_SHELL, 'paletteEscCloses', false),
      'paletteCopyCloses',
      false,
    );
    expect(off).toMatchObject({ paletteEscCloses: false, paletteCopyCloses: false });
    expect(normalizeShell(JSON.parse(JSON.stringify(off)))).toEqual(off);
    expect(paletteChoiceOf(off, 'paletteEscCloses')).toBe(false);
    const on = withPaletteChoice(off, 'paletteEscCloses', true);
    expect('paletteEscCloses' in on).toBe(false);
    expect(paletteChoiceOf(on, 'paletteCopyCloses')).toBe(false);
    expect(normalizeShell({ version: 1, open: {}, paletteEscCloses: true, paletteCopyCloses: 'no' })).toEqual({
      ...DEFAULT_SHELL,
    });
  });

  it('keep only a yes or no per group, by a place’s id', () => {
    expect(normalizeShell(undefined)).toEqual(DEFAULT_SHELL);
    expect(normalizeShell({ open: { tools: true, 'Bad id': true, history: 'yes', review: false } })).toEqual({
      version: 1,
      open: { tools: true, review: false },
      breadcrumb: true,
    });
    // The breadcrumb is on until it is turned off: settings stored before it existed have it on.
    expect(normalizeShell({ version: 1, open: {} }).breadcrumb).toBe(true);
    expect(normalizeShell({ version: 1, open: {}, breadcrumb: false }).breadcrumb).toBe(false);
    expect(withGroup(DEFAULT_SHELL, 'tools', true).open).toEqual({ tools: true });
  });

  it('keep the tab of Settings chosen last, when it is an id; none until one is chosen', () => {
    expect(DEFAULT_SHELL.settingsArea).toBeUndefined();
    expect(normalizeShell({ version: 1, open: {}, settingsArea: 'editor' }).settingsArea).toBe('editor');
    expect(normalizeShell({ version: 1, open: {}, settingsArea: 'Not an id' }).settingsArea).toBeUndefined();
    expect(normalizeShell({ version: 1, open: {}, settingsArea: 3 })).not.toHaveProperty('settingsArea');
    expect(withSettingsArea(DEFAULT_SHELL, 'projects')).toEqual({ ...DEFAULT_SHELL, settingsArea: 'projects' });
  });

  it('keep the sidebar collapsed or expanded; expanded is the default and is never written', () => {
    expect(sidebarOf(DEFAULT_SHELL)).toBe('expanded');
    // Settings stored before the field existed (version 1, no `sidebar`) read expanded: nothing to migrate.
    expect(sidebarOf(normalizeShell({ version: 1, open: { tools: true }, breadcrumb: false }))).toBe('expanded');
    expect(normalizeShell({ version: 1, open: {}, sidebar: 'collapsed' })).toEqual({
      version: 1,
      open: {},
      breadcrumb: true,
      sidebar: 'collapsed',
    });
    // Anything else is the default, and leaves no field behind.
    for (const sidebar of ['expanded', 'hidden', true, 1, null])
      expect(normalizeShell({ version: 1, open: {}, sidebar })).not.toHaveProperty('sidebar');
    const collapsed = withSidebar(withGroup(DEFAULT_SHELL, 'tools', true), 'collapsed');
    expect(collapsed).toEqual({ version: 1, open: { tools: true }, breadcrumb: true, sidebar: 'collapsed' });
    expect(sidebarOf(collapsed)).toBe('collapsed');
    expect(withSidebar(collapsed, 'expanded')).toEqual({ version: 1, open: { tools: true }, breadcrumb: true });
    expect(withSidebar(DEFAULT_SHELL, 'expanded')).toEqual(DEFAULT_SHELL);
  });

  it('live under keys of their own, beside the start page’s', () => {
    expect([SETTINGS_KEY, SHORTCUTS_KEY, RECENT_KEY]).not.toContain(SHELL_KEY);
    expect(START_CACHE_KEY).not.toBe(SHELL_CACHE_KEY);
  });
});

describe('shell store', () => {
  it('reads the stored settings and copies them to localStorage for the next first render', async () => {
    const storage = fakeStorage();
    storage.rows.set(SHELL_KEY, { open: { tools: true } });
    const seen: unknown[] = [];
    await watchShell({ area: storage.area, onChanged: storage.onChanged, win: window }, s => seen.push(s));
    expect(seen).toEqual([{ version: 1, open: { tools: true }, breadcrumb: true }]);
    expect(readShellCache(window)).toEqual({ version: 1, open: { tools: true }, breadcrumb: true });
    expect(initialShell(window).open.tools).toBe(true);
  });

  it('follows a change from any page, and stops when asked', async () => {
    const storage = fakeStorage();
    const seen: Array<{ open: Record<string, boolean> }> = [];
    const stop = await watchShell({ area: storage.area, onChanged: storage.onChanged, win: window }, s => seen.push(s));
    await saveShell(storage.area, withGroup(DEFAULT_SHELL, 'tools', true));
    expect(seen.at(-1)!.open).toEqual({ tools: true });
    expect(storage.rows.get(SHELL_KEY)).toEqual({ version: 1, open: { tools: true }, breadcrumb: true });
    stop();
    expect(storage.listeners.size).toBe(0);
  });

  it('does not lose a change written while the first read is in flight', async () => {
    const storage = fakeStorage();
    const seen: Array<{ open: Record<string, boolean> }> = [];
    const watching = watchShell({ area: storage.area, onChanged: storage.onChanged, win: window }, s => seen.push(s));
    await saveShell(storage.area, withGroup(DEFAULT_SHELL, 'tools', false));
    await watching;
    expect(seen.at(-1)!.open).toEqual({ tools: false });
  });

  it('writes a collapsed sidebar, copies it for the first render of the next page, and forgets it when expanded', async () => {
    const storage = fakeStorage();
    const seen: Array<{ sidebar?: string }> = [];
    const stop = await watchShell({ area: storage.area, onChanged: storage.onChanged, win: window }, s => seen.push(s));
    await saveShell(storage.area, withSidebar(DEFAULT_SHELL, 'collapsed'));
    expect(storage.rows.get(SHELL_KEY)).toEqual({ version: 1, open: {}, breadcrumb: true, sidebar: 'collapsed' });
    expect(seen.at(-1)!.sidebar).toBe('collapsed');
    // The next page's first render, before chrome.storage answers: collapsed already.
    expect(sidebarOf(initialShell(window))).toBe('collapsed');
    expect(JSON.parse(window.localStorage.getItem(SHELL_CACHE_KEY)!)).toMatchObject({ sidebar: 'collapsed' });
    await saveShell(storage.area, withSidebar(readShellCache(window)!, 'expanded'));
    expect(storage.rows.get(SHELL_KEY)).toEqual(DEFAULT_SHELL);
    expect(sidebarOf(initialShell(window))).toBe('expanded');
    stop();
  });

  it('a collapsed sidebar in a copy written by hand is read in the first render; a broken field is the default', () => {
    window.localStorage.setItem(SHELL_CACHE_KEY, JSON.stringify({ version: 1, open: {}, sidebar: 'collapsed' }));
    expect(sidebarOf(initialShell(window))).toBe('collapsed');
    window.localStorage.setItem(SHELL_CACHE_KEY, JSON.stringify({ version: 1, open: {}, sidebar: 'narrow' }));
    expect(sidebarOf(initialShell(window))).toBe('expanded');
  });

  it('starts from the defaults without a copy, or with a broken one', () => {
    expect(initialShell(window)).toEqual(DEFAULT_SHELL);
    window.localStorage.setItem(SHELL_CACHE_KEY, '{not json');
    expect(initialShell(window)).toEqual(DEFAULT_SHELL);
  });
});
