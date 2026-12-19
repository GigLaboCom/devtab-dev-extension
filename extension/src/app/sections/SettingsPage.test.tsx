/**
 * Settings as tabs by area with a search (app/settings/catalog.ts), drawn in the whole page as Chrome opens it: real
 * tabs (tablist, tab, tabpanel; arrows, Home, End), one address per tab and per setting, the tab chosen last opened
 * again, the old address still opening Settings; the search — matches, typos, the tab said, a Pro setting's note, no
 * match, Escape, the jump —; the finder (the palette, the start page's field) finding the same settings; and every
 * control the page draws standing inside an entry of the list, so a setting added outside it fails here.
 */
import { App } from '../App';
import { FOUND_MS, areaOf, settingEntries } from '../settings/catalog';
import { fixedSource } from '@src/edition/fixed';
import { CODE_COMPLETION_KEY } from '@src/editorSettings/completion';
import { CODE_NAVIGATION_KEY } from '@src/editorSettings/navigation';
import { memoryHistoryHost } from '@src/history/behaviors';
import { ownNewTab } from '@src/newTab/ownNewTab';
import { SHELL_KEY } from '@src/shell/settings';
import { startBehaviors } from '@src/start/behaviors';
import { settled } from '@src/start/tileSources';
import { fakeChrome } from '@src/test/fakes';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { FREE, switchableSource } from '@src/test/switchableSource';
import { TOOLS } from '@src/tools/registry';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AppDeps } from '../App';
import type { SettingsAreaId } from '../settings/catalog';
import type { PermissionsApi } from '../useStart';

// The page's lazy code is loaded before the tests: the waits count turns of the page, not a module's first load.
beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const setup = (hash: string, rows: Record<string, unknown> = {}, history?: AppDeps['history']) => {
  window.history.replaceState(null, '', `/src/app/index.html${hash}`);
  const { storage, permissions, api } = fakeChrome();
  for (const [k, v] of Object.entries(rows)) storage.rows.set(k, v);
  vi.stubGlobal('chrome', api);
  const media = Object.assign(new EventTarget(), { matches: false });
  const win = { localStorage: window.localStorage, matchMedia: () => media as unknown as MediaQueryList };
  const deps: AppDeps = {
    theme: { area: storage.area, onChanged: storage.onChanged, win, root: document.documentElement },
    start: { area: storage.area, onChanged: storage.onChanged, win },
    permissions: permissions as unknown as PermissionsApi,
    behaviors: { ...startBehaviors(api as unknown as typeof chrome), newTab: ownNewTab },
    ...(history && { history }),
  };
  render(<App deps={deps} />);
  return { storage };
};

const goTo = async (hash: string) =>
  act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
const selected = () => settle(() => screen.getByRole('tab', { selected: true }));
const search = () => screen.getByRole('combobox', { name: 'Search settings' }) as HTMLInputElement;
const type = (text: string) => fireEvent.change(search(), { target: { value: text } });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  window.localStorage.clear();
});

describe('Settings in tabs', { timeout: 30_000 }, () => {
  it('real tabs: a tablist of tabs, the chosen one’s panel, arrows, Home and End; the address follows in place', async () => {
    setup('#/settings/appearance');
    const tablist = await settle(() => screen.getByRole('tablist', { name: 'Areas of the settings' }));
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.map(t => t.textContent)).toEqual([
      'General',
      'Start page',
      'Appearance',
      'Editor',
      'Shortcuts',
      'Projects & Companion',
      'Terminal',
      'History & data',
      'About',
    ]);
    const appearance = await selected();
    expect(appearance.textContent).toBe('Appearance');
    const panel = screen.getByRole('tabpanel');
    expect(panel.getAttribute('aria-labelledby')).toBe(appearance.id);
    expect(within(panel).getByRole('radiogroup', { name: 'Theme mode' })).toBeTruthy();
    const entries = window.history.length;

    act(() => appearance.focus());
    await act(async () => fireEvent.keyDown(appearance, { key: 'ArrowRight' }));
    await settle(() => expect(window.location.hash).toBe('#/settings/editor'));
    expect((await selected()).textContent).toBe('Editor');
    await act(async () => fireEvent.keyDown(document.activeElement!, { key: 'End' }));
    await settle(() => expect(window.location.hash).toBe('#/settings/about'));
    await act(async () => fireEvent.keyDown(document.activeElement!, { key: 'Home' }));
    await settle(() => expect(window.location.hash).toBe('#/settings/general'));
    await act(async () => fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' }));
    await settle(() => expect(window.location.hash).toBe('#/settings/about'));
    // Tabs are chosen in place: the tab's history did not grow.
    expect(window.history.length).toBe(entries);
  });

  it('a click on a tab shows its blocks and remembers it; #/settings opens the tab chosen last', async () => {
    const { storage } = setup('#/settings');
    expect((await selected()).textContent).toBe('General');
    await act(async () => fireEvent.mouseDown(screen.getByRole('tab', { name: 'Shortcuts' }), { button: 0 }));
    await settle(() => screen.getByRole('heading', { name: 'Shortcuts', level: 2 }));
    expect(window.location.hash).toBe('#/settings/shortcuts');
    await settle(() => expect(storage.rows.get(SHELL_KEY)).toMatchObject({ settingsArea: 'shortcuts' }));
    cleanup();
    setup('#/settings', { [SHELL_KEY]: { version: 1, open: {}, breadcrumb: true, settingsArea: 'editor' } });
    await settle(async () => expect((await selected()).textContent).toBe('Editor'));
    // The address stays the one asked for: the options page is still `?options#/settings` to Chrome.
    expect(window.location.hash).toBe('#/settings');
  });

  it('an unknown tab, or one this build does not have, opens the first; a remembered one that is gone too', async () => {
    setup('#/settings/nowhere', { [SHELL_KEY]: { version: 1, open: {}, breadcrumb: true, settingsArea: 'plan' } });
    expect((await selected()).textContent).toBe('General');
  });

  it('the old links land on their tab: the history’s, the licence notice’s, the start page’s, the indicator’s', async () => {
    for (const [hash, area] of [
      ['#/settings/history', 'History & data'],
      ['#/settings/start', 'Start page'],
      ['#/settings/editor', 'Editor'],
    ] as const) {
      setup(hash);
      await settle(async () => expect((await selected()).textContent).toBe(area));
      cleanup();
    }
  });
});

describe('the search of settings', { timeout: 30_000 }, () => {
  it('lists the matches of every tab with their tab; Enter opens it, scrolls to it and marks it for a moment', async () => {
    // The mark's moment is a timer of the page: on the test's clock.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    setup('#/settings/general');
    await selected();
    type('wrap');
    const list = await settle(() => screen.getByRole('listbox', { name: 'Matching settings' }));
    const first = within(list).getAllByRole('option')[0]!;
    expect(first.textContent).toContain('Wrap long lines');
    expect(first.textContent).toContain('Editor');
    expect(first.querySelector('mark')).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(search().getAttribute('aria-activedescendant')).toBe(first.id);
    fireEvent.keyDown(search(), { key: 'Enter' });
    await settle(() => expect(window.location.hash).toBe('#/settings/editor'));
    const row = await settle(() => {
      const found = document.querySelector<HTMLElement>('[data-setting="softWrap"]');
      expect(found?.hasAttribute('data-found')).toBe(true);
      return found!;
    });
    expect(document.activeElement).toBe(row);
    expect(search().value).toBe('');
    expect((await selected()).textContent).toBe('Editor');
    // The mark goes after a moment, and not before.
    await act(() => vi.advanceTimersByTimeAsync(FOUND_MS - 100));
    expect(row.hasAttribute('data-found')).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(row.hasAttribute('data-found')).toBe(false);
  });

  it('arrows move the row Enter takes; a click takes one; typos are forgiven', async () => {
    setup('#/settings/general');
    await selected();
    type('breadcrum');
    const options = await settle(() => screen.getAllByRole('option'));
    expect(options[0]!.textContent).toContain('Breadcrumb');
    type('theme');
    await settle(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(1));
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    const second = screen.getAllByRole('option')[1]!;
    expect(second.getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getAllByRole('option').find(o => o.textContent?.includes('Dark theme'))!);
    await settle(() => expect(window.location.hash).toBe('#/settings/appearance'));
    await settle(() =>
      expect(document.querySelector('#theme-dark')?.closest('.theme-field')?.hasAttribute('data-found')).toBe(true),
    );
  });

  it('no match says so in one sentence; Escape clears and the tabs come back', async () => {
    setup('#/settings/general');
    await selected();
    type('zqxjv');
    expect((await settle(() => screen.getByRole('status'))).textContent).toBe('No setting matches “zqxjv”.');
    expect(screen.queryByRole('option')).toBeNull();
    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(search().value).toBe('');
    expect(await settle(() => screen.getByRole('tablist'))).toBeTruthy();
  });

  it('in the free edition a Pro setting is found with its quiet note; opening it says so where it is not drawn', async () => {
    const loaded = settled(memoryHistoryHost(TOOLS, fixedSource('free')));
    setup('#/settings/start', {}, () => loaded);
    await selected();
    type('copy automatically');
    const row = (await settle(() => screen.getAllByRole('option')))[0]!;
    expect(row.textContent).toContain('Copy automatically after generating');
    expect(row.textContent).toContain('Part of Pro');
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(
      (await settle(() => screen.getByText('Copy automatically after generating is part of Pro.'))).getAttribute(
        'role',
      ),
    ).toBe('status');
    expect(document.querySelector('[data-settings="tools"]')).toBeNull();
  });

  it('a deep link to a setting: its tab, the setting marked, the address back to the tab', async () => {
    setup('#/settings/appearance/breadcrumb');
    await settle(() => expect(window.location.hash).toBe('#/settings/appearance'));
    await settle(() =>
      expect(document.querySelector('[data-setting="breadcrumb"]')?.hasAttribute('data-found')).toBe(true),
    );
  });
});

describe('the finder finds the settings', { timeout: 30_000 }, () => {
  it('the palette: a setting with its tab; Enter opens Settings at it', async () => {
    setup('#/compare');
    await settle(() => screen.getByRole('heading', { name: 'Compare code', level: 1 }));
    await act(async () => fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true }));
    const field = await settle(() => screen.getByRole('combobox', { name: 'Find a tool or section' }));
    // The settings arrive with the history's host (the palette's context).
    await settle(() => {
      fireEvent.change(field, { target: { value: 'wrap long lines' } });
      expect(screen.getAllByRole('option')[0]!.textContent).toContain('Setting · Editor');
    });
    fireEvent.keyDown(field, { key: 'Enter' });
    await settle(() => expect(window.location.hash).toBe('#/settings/editor'));
    await settle(() =>
      expect(document.querySelector('[data-setting="softWrap"]')?.hasAttribute('data-found')).toBe(true),
    );
  });

  it('the start page’s field, once its first paint is done: the setting under the tools and sections', async () => {
    setup('');
    const field = await settle(() => screen.getByRole('combobox', { name: 'Find a tool or search the web' }));
    await settle(() => {
      fireEvent.change(field, { target: { value: 'breadcrumb' } });
      expect(screen.getAllByRole('option')[0]!.textContent).toContain('Setting · Appearance');
    });
  });
});

describe('«Code navigation» (D64)', { timeout: 30_000 }, () => {
  const row = () =>
    settle(() => {
      const found = document.querySelector<HTMLElement>('[data-setting="code-navigation"]');
      if (!found) throw new Error('no row «Code navigation»');
      return found;
    });
  const choiceOf = async () => {
    const found = await row();
    return within(found).getByRole('radio', { checked: true }).textContent;
  };

  it('stands in Editor → In a project with Off and By name; By name is chosen while nothing is stored', async () => {
    const { storage } = setup('#/settings/editor');
    const found = await row();
    const group = within(found).getByRole('radiogroup', { name: 'Code navigation' });
    expect(
      within(group)
        .getAllByRole('radio')
        .map(r => r.textContent),
    ).toEqual(['Off', 'By name (index)']);
    await settle(async () => expect(await choiceOf()).toBe('By name (index)'));
    expect(found.closest('[data-settings="editor-projects"]')).toBeTruthy();
    // Language servers are not offered (D64: hidden until the probe and the owner's choice).
    expect(found.textContent).not.toMatch(/precise|language server/i);
    expect(storage.rows.has(CODE_NAVIGATION_KEY)).toBe(false);
  });

  it('a choice is kept at once under its key; a stored choice is what the row shows', async () => {
    const { storage } = setup('#/settings/editor');
    await settle(async () => expect(await choiceOf()).toBe('By name (index)'));
    await act(async () => fireEvent.click(within(await row()).getByRole('radio', { name: 'Off' })));
    await settle(() => expect(storage.rows.get(CODE_NAVIGATION_KEY)).toBe('off'));
    expect(await choiceOf()).toBe('Off');
    cleanup();
    setup('#/settings/editor', { [CODE_NAVIGATION_KEY]: 'off' });
    await settle(async () => expect(await choiceOf()).toBe('Off'));
  });

  it('follows a change made on another page', async () => {
    const { storage } = setup('#/settings/editor');
    await settle(async () => expect(await choiceOf()).toBe('By name (index)'));
    await act(async () => storage.area.set({ [CODE_NAVIGATION_KEY]: 'off' }));
    await settle(async () => expect(await choiceOf()).toBe('Off'));
  });

  it('the search finds it by what people call it', async () => {
    setup('#/settings/general');
    await selected();
    type('go to declaration');
    const list = await settle(() => screen.getByRole('listbox', { name: 'Matching settings' }));
    expect(within(list).getAllByRole('option')[0]!.textContent).toContain('Code navigation');
  });
});

describe('«Code completion» (D66)', { timeout: 30_000 }, () => {
  const row = () =>
    settle(() => {
      const found = document.querySelector<HTMLElement>('[data-setting="code-completion"]');
      if (!found) throw new Error('no row «Code completion»');
      return found;
    });
  const choiceOf = async () => {
    const found = await row();
    return within(found).getByRole('radio', { checked: true }).textContent;
  };

  it('stands first among the general rows of Editor, not in «In a project», with Off and «Words and project names»; the latter while nothing is stored', async () => {
    const { storage } = setup('#/settings/editor');
    const found = await row();
    const group = within(found).getByRole('radiogroup', { name: 'Code completion' });
    expect(
      within(group)
        .getAllByRole('radio')
        .map(r => r.textContent),
    ).toEqual(['Off', 'Words and project names']);
    await settle(async () => expect(await choiceOf()).toBe('Words and project names'));
    // It holds in every editor (D66): among the general rows, before the values a profile keeps.
    expect(found.closest('[data-settings="editor"]')).toBeTruthy();
    expect(found.closest('[data-settings="editor-projects"]')).toBeNull();
    const indent = document.querySelector('[data-settings="editor"] [data-setting="indentStyle"]')!;
    expect(found.compareDocumentPosition(indent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector('[data-settings="editor-projects"] [data-setting="code-navigation"]')).toBeTruthy();
    // The precise level is not offered (D64, D66: language servers run the project's code).
    expect(found.textContent).not.toMatch(/precise|language server/i);
    expect(storage.rows.has(CODE_COMPLETION_KEY)).toBe(false);
  });

  it('a choice is kept at once under its key, read back after a reload, and followed from another page', async () => {
    const { storage } = setup('#/settings/editor');
    await settle(async () => expect(await choiceOf()).toBe('Words and project names'));
    await act(async () => fireEvent.click(within(await row()).getByRole('radio', { name: 'Off' })));
    await settle(() => expect(storage.rows.get(CODE_COMPLETION_KEY)).toBe('off'));
    expect(await choiceOf()).toBe('Off');
    await act(async () => storage.area.set({ [CODE_COMPLETION_KEY]: 'words' }));
    await settle(async () => expect(await choiceOf()).toBe('Words and project names'));
    cleanup();
    setup('#/settings/editor', { [CODE_COMPLETION_KEY]: 'off' });
    await settle(async () => expect(await choiceOf()).toBe('Off'));
  });

  it('the search finds it by what people call it', async () => {
    setup('#/settings/general');
    await selected();
    type('autocomplete');
    const list = await settle(() => screen.getByRole('listbox', { name: 'Matching settings' }));
    expect(within(list).getAllByRole('option')[0]!.textContent).toContain('Code completion');
  });
});

describe('every setting the page draws is in the list', { timeout: 60_000 }, () => {
  const CONTROLS =
    'button, input, select, textarea, [role="switch"], [role="radio"], [role="combobox"], [role="slider"]';
  const licensed = () => {
    const controls = {
      host: 'licence-fake.invalid',
      activate: vi.fn(async () => ({ ok: true }) as const),
      check: vi.fn(async () => ({ ok: true }) as const),
      deactivate: vi.fn(async () => ({ ok: true }) as const),
      remove: vi.fn(async () => ({ ok: true }) as const),
    };
    const loaded = settled(memoryHistoryHost(TOOLS, { ...switchableSource(FREE), licence: controls }));
    return () => loaded;
  };
  const ready: Record<SettingsAreaId, string> = {
    general: '[data-setting="new-tab"]',
    start: '[data-part]',
    appearance: '[data-setting="breadcrumb"]',
    editor: '[data-setting="editorconfig"]',
    shortcuts: '[data-shortcut]',
    projects: '[data-setting="companion-decides"]',
    terminal: '[data-setting="terminal-access"][data-terminal-state]',
    history: '[data-setting="your-data"]',
    about: '[data-setting="about-links"]',
    plan: '[data-setting="licence-key"]',
  };

  it('each control of each tab stands inside an entry; each entry’s title is where its anchor is', async () => {
    setup('#/settings/general', {}, licensed());
    const entries = settingEntries();
    // `plan` is no tab: the licence and the plans are the Pro page (pro-page).
    for (const area of (Object.keys(ready) as SettingsAreaId[]).filter(a => a !== 'plan')) {
      await goTo(`#/settings/${area}`);
      await settle(() =>
        expect(document.querySelector(`[role="tabpanel"][data-state="active"] ${ready[area]}`)).toBeTruthy(),
      );
      const panel = document.querySelector<HTMLElement>('[role="tabpanel"][data-state="active"]')!;
      const mine = entries.filter(e => areaOf(e) === area);
      const parts = mine.flatMap(e =>
        e.anchor.flatMap(selector =>
          [...panel.querySelectorAll<HTMLElement>(selector)].map(
            el => el.closest<HTMLElement>('.kit-settings-row, .theme-field') ?? el,
          ),
        ),
      );
      // A Pro notice's «Pro» link (src/proNotice/ProLink.tsx) leads to the plans; it is no setting of its own.
      const outside = [...panel.querySelectorAll<HTMLElement>(CONTROLS)].filter(
        control => !control.matches('[data-pro-link]') && !parts.some(part => part.contains(control)),
      );
      expect(
        outside.map(c => `${area}: ${c.outerHTML.slice(0, 120)}`),
        'a control outside every entry of the list',
      ).toEqual([]);
      for (const entry of mine.filter(e => panel.querySelector(e.anchor[0]!) !== null)) {
        const element = panel.querySelector<HTMLElement>(entry.anchor[0]!)!;
        const near = [
          element,
          element.closest('.kit-settings-row'),
          element.closest('.theme-field'),
          element.closest('.kit-settings-group'),
        ].filter((e): e is HTMLElement => !!e);
        const said = near.some(
          e =>
            e.textContent?.includes(entry.title) ||
            [e, ...e.querySelectorAll('[aria-label]')].some(l => l.getAttribute('aria-label')?.includes(entry.title)),
        );
        expect(said, `${entry.id}: “${entry.title}” is not said where it stands`).toBe(true);
      }
    }
  });
});
