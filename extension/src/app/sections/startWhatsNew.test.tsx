/**
 * The start page's line after an update (src/start/whatsNew.ts): «Updated to {version} — what's new» top left, after
 * the first paint, while the mark names the version that runs; its × or its link takes the mark off. A build without
 * the link to what is new draws no line, whatever the mark.
 */
import { StartPage } from './StartPage';
import { startBehaviors } from '@src/start/behaviors';
import { initialState } from '@src/start/store';
import { WHATS_NEW_KEY } from '@src/start/whatsNew';
import { fakeChrome } from '@src/test/fakes';
import { settle } from '@src/test/settle';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProductLinks } from '@src/shared/productLinks';

const RELEASE = 'https://code.example/extension/releases/v1.2.3';

const page = async (mark: unknown, links: ProductLinks = { release: RELEASE }) => {
  const { storage, permissions, api } = fakeChrome();
  vi.stubGlobal('chrome', api);
  if (mark !== undefined) await storage.area.set({ [WHATS_NEW_KEY]: mark });
  const behaviors = startBehaviors(api as unknown as typeof chrome);
  render(
    <StartPage
      newTab
      state={initialState({ localStorage: window.localStorage })}
      held={permissions.held}
      parts={behaviors.parts}
      code={behaviors.code}
      keys={{ area: storage.area, onChanged: storage.onChanged } as never}
      news={{ area: storage.area as never, version: '1.2.3' }}
      links={links}
    />,
  );
  return storage;
};

const marked = async (storage: Awaited<ReturnType<typeof page>>) =>
  (await storage.area.get(WHATS_NEW_KEY))[WHATS_NEW_KEY];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('the line after an update', () => {
  it('says the version and links what is new, in a new tab; the link takes the mark off', async () => {
    const storage = await page({ version: '1.2.3' });
    const line = await settle(() => {
      const found = document.querySelector<HTMLElement>('[data-whats-new]');
      expect(found).not.toBeNull();
      return found!;
    });
    expect(line.textContent).toBe('Updated to 1.2.3 — what’s new');
    const link = screen.getByRole('link', { name: 'what’s new' });
    expect([link.getAttribute('href'), link.getAttribute('target')]).toEqual([RELEASE, '_blank']);
    act(() => link.click());
    expect(document.querySelector('[data-whats-new]')).toBeNull();
    await settle(async () => expect(await marked(storage)).toBeUndefined());
  });

  it('its × closes it for good', async () => {
    const storage = await page({ version: '1.2.3' });
    const close = await settle(() => screen.getByRole('button', { name: 'Close' }));
    act(() => close.click());
    expect(document.querySelector('[data-whats-new]')).toBeNull();
    await settle(async () => expect(await marked(storage)).toBeUndefined());
  });

  it('no mark, a mark of another version, or no link to what is new: no line', async () => {
    for (const [mark, links] of [
      [undefined, undefined],
      [{ version: '1.2.2' }, undefined],
      [{ version: '1.2.3' }, {}],
    ] as const) {
      await page(mark, links);
      await act(() => new Promise(resolve => setTimeout(resolve, 30)));
      expect(document.querySelector('[data-whats-new]')).toBeNull();
      cleanup();
    }
  });
});
