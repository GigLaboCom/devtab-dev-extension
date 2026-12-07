/**
 * Seam `TerminalStandIn`'s other variant, `hidden` (the section's root, src/terminal/behaviors.ts — a question for the
 * owner): the sidebar and the palette leave the Terminal section out while the terminal page last saw the terminal
 * off or no companion (`terminalLastSeen`), show it again when that changes, and its address opens it either way. The
 * default, `explain`, lists it whatever was seen.
 */
import { terminalShown } from './shown';
import { App } from '../App';
import { TERMINAL_LAST_SEEN_KEY } from '@src/shared/terminalProtocol';
import { startBehaviors } from '@src/start/behaviors';
import { fakeChrome } from '@src/test/fakes';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AppDeps } from '../App';
import type { PermissionsApi } from '../useStart';
import type * as Behaviors from '@src/terminal/behaviors';

// The other seams as the root chooses them (the main page reads `keepAlive`, step 25); the stand-in is `hidden`.
vi.mock('@src/terminal/behaviors', async original => {
  const actual = await original<typeof Behaviors>();
  return {
    ...actual,
    terminalBehaviors: { ...actual.terminalBehaviors, backend: () => null, offered: true, standIn: 'hidden' },
  };
});

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  window.localStorage.clear();
});

const setup = (hash: string, rows: Record<string, unknown> = {}) => {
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
    behaviors: startBehaviors(api as unknown as typeof chrome),
  };
  render(<App deps={deps} />);
  return { storage };
};

const sections = () => screen.getByRole('navigation', { name: 'Sections' });
const sectionNames = () =>
  within(sections())
    .getAllByRole('link')
    .map(a => a.textContent);

describe('terminalShown', () => {
  it('explain: always; hidden: only while a companion was seen and the terminal was not off', () => {
    expect(terminalShown('explain', null)).toBe(true);
    expect(terminalShown('explain', { position: 'off', offer: 'full' })).toBe(true);
    expect(terminalShown('hidden', null)).toBe(false);
    expect(terminalShown('hidden', { position: null, offer: 'none' })).toBe(false);
    expect(terminalShown('hidden', { position: 'off', offer: 'full' })).toBe(false);
    expect(terminalShown('hidden', { position: 'watch', offer: 'full' })).toBe(true);
    expect(terminalShown('hidden', { position: 'allow', offer: 'full' })).toBe(true);
    expect(terminalShown('hidden', { position: null, offer: 'old-companion' })).toBe(true);
  });
});

describe('hidden_variant: the root says `hidden`', () => {
  it('last seen off: no row in the sidebar; `#/terminal` opens the section all the same', async () => {
    setup('#/terminal', { [TERMINAL_LAST_SEEN_KEY]: { position: 'off', offer: 'full' } });
    await settle(() => expect(document.querySelector('iframe[title="Terminal"]')).not.toBeNull());
    await settle(() => expect(sectionNames()).toContain('Projects'));
    expect(sectionNames()).not.toContain('Terminal');
  });

  it('the page sees the terminal allowed: the row comes back without a reload', async () => {
    const { storage } = setup('#/tools', { [TERMINAL_LAST_SEEN_KEY]: { position: 'off', offer: 'full' } });
    await settle(() => expect(sectionNames()).toContain('Projects'));
    expect(sectionNames()).not.toContain('Terminal');
    await act(async () => {
      await storage.area.set({ [TERMINAL_LAST_SEEN_KEY]: { position: 'allow', offer: 'full' } });
    });
    await settle(() => expect(sectionNames()).toContain('Terminal'));
  });
});
