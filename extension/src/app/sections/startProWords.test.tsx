/**
 * The start page opened on its own in another language: its «Pro» entry and the settings its field finds bring catalogues
 * the page has not loaded (`shell`, `settings`) — the first words drawn are already the person's, never English first.
 * Every module is loaded anew for each case, as a new tab loads it: nothing has asked for those catalogues before.
 */
import { fakeChrome } from '@src/test/fakes';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { SourceState } from '@src/edition/source';

const DAY = 86_400_000;
const facts = (over: Record<string, unknown> = {}) => ({
  lid: 'lic_TEST0000000001',
  checkedAt: Date.now() - DAY,
  checkAfter: Date.now() + 6 * DAY,
  warnFrom: Date.now() + 22 * DAY,
  validUntil: Date.now() + 29 * DAY,
  paidUntil: Date.now() + 20 * DAY,
  term: 'month' as const,
  renews: true,
  ...over,
});

/** A new tab in `language`; every text the «Pro» entry shows, in order. */
const newTab = async (language: string, state: SourceState): Promise<string[]> => {
  vi.resetModules();
  const { storage, permissions, api } = fakeChrome();
  vi.stubGlobal('chrome', api);
  const text = await import('@src/i18n/text');
  const { StartPage } = await import('./StartPage');
  const { startBehaviors } = await import('@src/start/behaviors');
  const { initialState } = await import('@src/start/store');
  const behaviors = startBehaviors(api as unknown as typeof chrome);
  await text.setLocale(language);
  const shown: string[] = [];
  new MutationObserver(() => {
    const now = document.querySelector('[data-pro-entry]')?.textContent;
    if (now && now !== shown.at(-1)) shown.push(now);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  render(
    <StartPage
      newTab
      state={initialState({ localStorage: window.localStorage })}
      held={permissions.held}
      parts={behaviors.parts}
      code={behaviors.code}
      keys={{ area: storage.area, onChanged: storage.onChanged } as never}
      pro={() =>
        Promise.resolve({
          editionSource: 'licensed',
          onEdition: () => () => undefined,
          licence: { host: 'x.invalid', state: () => state } as never,
        })
      }
    />,
  );
  return shown;
};

// The chunks and the catalogues the cases load lazily, transformed once before them (src/test/preload.ts): a case's
// turns (`settle`) are then for the page, never for a first transform — the first case alone used to wait for those,
// and a loaded machine made it miss them. Each case still loads every module anew (`vi.resetModules`).
beforeAll(async () => {
  await preloadPage();
  vi.stubGlobal('chrome', fakeChrome().api);
  const text = await import('@src/i18n/text');
  await Promise.all([import('../shell/ProEntry'), import('../shell/ProBadge'), import('./StartPage')]);
  for (const language of ['ru', 'de', 'en']) await text.setLocale(language);
  vi.unstubAllGlobals();
  vi.resetModules();
}, PRELOAD_LIMIT);

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('a new tab opened on its own in another language', () => {
  it.each<[string, string, SourceState]>([
    ['ru', 'Получить Pro', { kind: 'free' }],
    ['de', 'Pro holen', { kind: 'free' }],
    [
      'ru',
      'Пробный период · осталось 5 дней · Купить',
      {
        kind: 'active',
        licence: facts({ term: undefined, renews: false, paidUntil: Date.now() + 5 * DAY }),
        due: false,
      },
    ],
    ['ru', 'Pro закончился · Продлить', { kind: 'ended', licence: facts() }],
    ['ru', 'Pro', { kind: 'active', licence: facts(), due: false }],
  ])(
    '%s: the «Pro» entry says «%s» from its first words',
    async (language, words, state) => {
      const shown = await newTab(language, state);
      await settle(() => expect(shown.at(-1)).toBeTruthy());
      expect(shown).toEqual([words]);
      const entry = document.querySelector('[data-pro-entry]')!;
      const { SHELL_TEXT } = await import('@src/app/shell/text');
      expect(entry.getAttribute('title')).toBe(SHELL_TEXT.pro.label);
      if (language === 'ru') expect(entry.getAttribute('title')).toBe('Тарифы Pro');
    },
    PRELOAD_LIMIT,
  );

  it(
    'the settings its field finds are in it too',
    async () => {
      await newTab('ru', { kind: 'free' });
      fireEvent.change(await settle(() => screen.getByRole('combobox')), { target: { value: 'язык' } });
      await settle(() =>
        expect(screen.getAllByRole('option').map(option => option.textContent)).toContainEqual(
          expect.stringContaining('Язык'),
        ),
      );
    },
    PRELOAD_LIMIT,
  );
});
