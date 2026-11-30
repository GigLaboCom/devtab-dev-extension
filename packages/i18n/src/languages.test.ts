import {
  browserLocale,
  fallbackChain,
  IMPLEMENTED_LOCALE_CODES,
  matchLocale,
  normalizeLocale,
  toBcp47,
} from './languages';
import { IMPLEMENTED_LOCALES, SUPPORTED_LANGUAGES } from './names';
import { describe, expect, it } from 'vitest';

describe('the languages', () => {
  it('know every Chrome locale, and implement the first six', () => {
    expect(Object.keys(SUPPORTED_LANGUAGES)).toHaveLength(55);
    expect(IMPLEMENTED_LOCALE_CODES).toEqual(['en', 'ru', 'de', 'es', 'fr', 'pt_BR']);
    for (const code of IMPLEMENTED_LOCALE_CODES) expect(code in SUPPORTED_LANGUAGES).toBe(true);
    expect(IMPLEMENTED_LOCALES.map(l => l.name)).toEqual([
      'English',
      'Русский',
      'Deutsch',
      'Español',
      'Français',
      'Português (Brasil)',
    ]);
  });

  it('turn every Chrome code into a tag Intl takes', () => {
    expect(toBcp47('pt_BR')).toBe('pt-BR');
    for (const code of Object.keys(SUPPORTED_LANGUAGES))
      expect(Intl.getCanonicalLocales(toBcp47(code)), code).toHaveLength(1);
  });

  it('read a browser tag as an implemented locale', () => {
    expect(normalizeLocale('pt-br')).toBe('pt_BR');
    expect(normalizeLocale('zh-Hant-TW')).toBe('zh_TW');
    expect(matchLocale('pt-BR')).toBe('pt_BR');
    expect(matchLocale('pt')).toBe('pt_BR');
    expect(matchLocale('pt-PT')).toBe('pt_BR');
    expect(matchLocale('en-US')).toBe('en');
    expect(matchLocale('en-GB')).toBe('en');
    expect(matchLocale('ru-RU')).toBe('ru');
    expect(matchLocale('de-AT')).toBe('de');
    expect(matchLocale('es-MX')).toBe('es');
    expect(matchLocale('fr-CA')).toBe('fr');
    expect(matchLocale('ja')).toBeNull();
    expect(matchLocale('')).toBeNull();
  });

  it('take the first browser language the pages have, else English', () => {
    expect(browserLocale(['ja-JP', 'de-DE', 'en-US'])).toBe('de');
    expect(browserLocale(['ja-JP'])).toBe('en');
    expect(browserLocale([])).toBe('en');
  });

  it('read a missing message from the language alone, then English', () => {
    expect(fallbackChain('pt_BR')).toEqual(['pt_BR', 'en']);
    expect(fallbackChain('ru')).toEqual(['ru', 'en']);
    expect(fallbackChain('en')).toEqual(['en']);
  });
});
