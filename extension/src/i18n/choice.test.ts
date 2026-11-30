import { startLanguage } from './boot';
import { browserLanguage } from './browserLanguage';
import { LANGUAGE_CACHE_KEY, LANGUAGE_KEY, loadChoice, normalizeChoice, readChoiceCopy } from './choice';
import { chooseLanguage, LANGUAGE_CHOICES } from './choose';
import { sourceOnly } from './sourceOnly';
import { getLocale, setLocale } from './text';
import { afterEach, describe, expect, it } from 'vitest';
import type { LanguageSource } from './choice';

const memoryArea = (items: Record<string, unknown> = {}) =>
  ({
    items,
    get: async (key: string) => (key in items ? { [key]: items[key] } : {}),
    set: async (more: Record<string, unknown>) => void Object.assign(items, more),
  }) as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set'> & { items: Record<string, unknown> };
const memoryWin = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial));
  return {
    values,
    localStorage: {
      getItem: (k: string) => values.get(k) ?? null,
      setItem: (k: string, v: string) => void values.set(k, v),
    } as unknown as Storage,
  };
};

afterEach(() => setLocale('en'));

/** Every source of the seam: the same contract. */
const SOURCES: readonly LanguageSource[] = [browserLanguage, sourceOnly];

describe.each(SOURCES)('LanguageSource $id', source => {
  it('always answers an implemented language', () => {
    for (const choice of LANGUAGE_CHOICES)
      for (const browser of [[], ['ja-JP'], ['pt-PT', 'en'], ['de-DE']])
        expect(LANGUAGE_CHOICES).toContain(source.pick(choice, browser));
  });
});

describe('browserLanguage (the default)', () => {
  it('takes the person’s choice, else the browser’s first language the pages have, else English', () => {
    expect(browserLanguage.pick('fr', ['de-DE'])).toBe('fr');
    expect(browserLanguage.pick('auto', ['ja-JP', 'de-DE'])).toBe('de');
    expect(browserLanguage.pick('auto', ['pt-PT'])).toBe('pt_BR');
    expect(browserLanguage.pick('auto', ['ja-JP'])).toBe('en');
  });
});

describe('sourceOnly', () => {
  it('is English whatever is chosen', () => {
    expect(sourceOnly.pick('ru', ['ru-RU'])).toBe('en');
  });
});

describe('the choice', () => {
  it('is auto or an implemented code', () => {
    expect(normalizeChoice('de')).toBe('de');
    expect(normalizeChoice('ja')).toBe('auto');
    expect(normalizeChoice(undefined)).toBe('auto');
    expect(LANGUAGE_CHOICES[0]).toBe('auto');
  });

  it('is kept in chrome.storage with a copy in localStorage; the copy wins before the first render', async () => {
    const area = memoryArea({ [LANGUAGE_KEY]: 'es' });
    const win = memoryWin();
    expect(readChoiceCopy(win)).toBeNull();
    expect(await loadChoice(area, win)).toBe('es');
    expect(win.values.get(LANGUAGE_CACHE_KEY)).toBe('es');

    const root = { lang: '', dir: '' };
    await startLanguage({ area, win, root });
    expect(getLocale()).toBe('es');
    expect(root.lang).toBe('es');

    await chooseLanguage({ area, win, root }, 'pt_BR');
    expect(area.items[LANGUAGE_KEY]).toBe('pt_BR');
    expect(win.values.get(LANGUAGE_CACHE_KEY)).toBe('pt_BR');
    expect(getLocale()).toBe('pt_BR');
    expect(root.lang).toBe('pt-BR');
  });

  it('a page without localStorage reads chrome.storage', async () => {
    const area = memoryArea({ [LANGUAGE_KEY]: 'ru' });
    await startLanguage({ area, win: {} as Pick<Window, 'localStorage'> });
    expect(getLocale()).toBe('ru');
  });
});
