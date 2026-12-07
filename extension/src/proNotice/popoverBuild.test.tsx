/**
 * The whole page as a build of DEVTAB_VARIANT=proNotice:popover draws it: the root reads the popover here (as the
 * build's override makes it), and the shell gives every part its environment from the host's edition source. In the
 * free edition fixed at build time: the settings search's jump says its sentence with «Pro», Settings → General stands
 * with the automatic-copying row, the notices offer no action. In a build that follows a licence: the action goes to
 * Settings → Plan; the notices follow the licence's state on the open page — gone while Pro is active, back when the
 * licence has ended.
 */
import { App } from '../app/App';
import { fixedSource } from '../edition/fixed';
import { memoryHistoryHost } from '../history/behaviors';
import { ownNewTab } from '../newTab/ownNewTab';
import { startBehaviors } from '../start/behaviors';
import { settled } from '../start/tileSources';
import { fakeChrome } from '../test/fakes';
import { FREE, PRO, switchableSource } from '../test/switchableSource';
import { TOOLS } from '../tools/registry';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AppDeps } from '../app/App';
import type { PermissionsApi } from '../app/useStart';
import type { SourceState } from '../edition/source';
import type { HistoryHost } from '../history/behaviors';

vi.mock('./index', async () => ({ proNotice: (await import('./popover')).popover }));

// The page's lazy code is loaded before the tests: the waits count turns of the page, not a module's first load.
beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const setup = (hash: string, host: HistoryHost) => {
  window.history.replaceState(null, '', `/src/app/index.html${hash}`);
  const { storage, permissions, api } = fakeChrome();
  vi.stubGlobal('chrome', api);
  const media = Object.assign(new EventTarget(), { matches: false });
  const win = { localStorage: window.localStorage, matchMedia: () => media as unknown as MediaQueryList };
  const loaded = settled(host);
  const deps: AppDeps = {
    theme: { area: storage.area, onChanged: storage.onChanged, win, root: document.documentElement },
    start: { area: storage.area, onChanged: storage.onChanged, win },
    permissions: permissions as unknown as PermissionsApi,
    behaviors: { ...startBehaviors(api as unknown as typeof chrome), newTab: ownNewTab },
    history: () => loaded,
  };
  render(<App deps={deps} />);
};

const goTo = async (hash: string) =>
  act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  window.localStorage.clear();
});

describe('a popover build, free edition fixed at build time', { timeout: 30_000 }, () => {
  it('the settings search: the mark in the list stays quiet text; the jump says the sentence with «Pro»', async () => {
    setup('#/settings/start', memoryHistoryHost(TOOLS, fixedSource('free')));
    await settle(() => screen.getByRole('tab', { selected: true }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Search settings' }), {
      target: { value: 'copy automatically' },
    });
    const row = (await settle(() => screen.getAllByRole('option')))[0]!;
    expect(row.textContent).toContain('Part of Pro');
    expect(row.querySelector('button')).toBeNull();
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search settings' }), { key: 'Enter' });
    const status = await settle(() => document.querySelector('[data-settings-status]')!);
    expect(status.textContent).toBe('Copy automatically after generating is part of Pro. Pro');
    const trigger = within(status as HTMLElement).getByRole('button', { name: 'Pro: Automatic copying' });
    await act(async () => fireEvent.click(trigger));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Automatic copying' }));
    expect(within(dialog).queryAllByRole('button')).toEqual([]);
    // The row is drawn in this variant: General stands, with the switch off and inactive.
    expect(screen.getByRole('tab', { name: 'General' })).toBeTruthy();
    expect(
      within(document.querySelector('[data-settings="tools"]') as HTMLElement)
        .getByRole('switch', { name: 'Copy automatically after generating' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });

  it('Settings → History & data and Settings → Editor: their notices, no action', async () => {
    setup('#/settings/history', memoryHistoryHost(TOOLS, fixedSource('free')));
    const history = await settle(() => screen.getByRole('button', { name: 'Pro: Tool history' }));
    expect(history.closest('[data-settings="history"]')).toBeTruthy();
    await goTo('#/settings/editor');
    await settle(() => screen.getByRole('button', { name: 'Pro: Settings from .editorconfig' }));
    expect(screen.getAllByRole('button', { name: 'Pro: Editor profiles' })).toHaveLength(2);
    await act(async () => fireEvent.click(screen.getAllByRole('button', { name: 'Pro: Editor profiles' })[0]!));
    expect(
      within(await settle(() => screen.getByRole('dialog', { name: 'Editor profiles' }))).queryAllByRole('button'),
    ).toEqual([]);
  });
});

describe('a popover build of Pro fixed at build time', { timeout: 30_000 }, () => {
  it('nothing is left out, so no notice anywhere: History, Settings → General, Editor, History & data', async () => {
    setup('#/history', memoryHistoryHost(TOOLS, fixedSource('pro')));
    await settle(() => screen.getByRole('heading', { name: 'History', level: 1 }));
    for (const hash of ['#/settings/general', '#/settings/editor', '#/settings/history']) {
      await goTo(hash);
      await settle(() => screen.getByRole('tab', { selected: true }));
      expect(document.querySelector('[data-pro-notice], [data-pro-excluded]')).toBeNull();
    }
    expect(screen.queryByRole('button', { name: /^Pro:/ })).toBeNull();
  });
});

describe('a popover build that follows a licence', { timeout: 30_000 }, () => {
  it('no licence: the action of a notice goes to the plans (Settings takes `/plans` off the address)', async () => {
    setup('#/history', memoryHistoryHost(TOOLS, switchableSource(FREE)));
    await act(async () =>
      fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Pro: Tool history' }))),
    );
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Tool history' }));
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Show the Pro plans' })));
    await settle(() => expect(window.location.hash).toBe('#/settings/plan'));
  });

  it('the notices follow the licence on the open page: gone while Pro is active, back once it has ended', async () => {
    const source = switchableSource(FREE);
    setup('#/history', memoryHistoryHost(TOOLS, source));
    await settle(() => screen.getByRole('button', { name: 'Pro: Tool history' }));
    await act(async () => source.set(PRO));
    await settle(() => expect(screen.queryByRole('button', { name: 'Pro: Tool history' })).toBeNull());
    const { licence } = PRO as Extract<SourceState, { kind: 'active' }>;
    await act(async () => source.set({ kind: 'ended', licence }));
    await settle(() => screen.getByRole('button', { name: 'Pro: Tool history' }));
  });
});
