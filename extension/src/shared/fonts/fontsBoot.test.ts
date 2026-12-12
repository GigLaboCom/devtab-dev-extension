/**
 * public/fonts-boot.js (a plain script, run before the first paint) must put on <html> what applyFonts puts there for
 * the same settings, for every cached copy — and know the same fonts and steps as the model.
 */
import { DEFAULT_FONT_PREFS, FONTS_CACHE_KEY, UI_SCALES, normalizeFontPrefs } from './model';
import { applyFonts } from './store';
import bootSource from '../../../public/fonts-boot.js?raw';
import { CODE_FONTS } from '@workspace/dna/code-fonts';
import { afterEach, describe, expect, it } from 'vitest';

const ATTRIBUTES = ['data-code-font', 'data-code-ligatures', 'data-ui-scale'];
const painted = (): Record<string, string | null> =>
  Object.fromEntries(ATTRIBUTES.map(name => [name, document.documentElement.getAttribute(name)]));
const clear = (): void => ATTRIBUTES.forEach(name => document.documentElement.removeAttribute(name));

const boot = (cached: unknown): Record<string, string | null> => {
  clear();
  if (cached !== undefined) window.localStorage.setItem(FONTS_CACHE_KEY, JSON.stringify(cached));
  new Function(bootSource)();
  return painted();
};

afterEach(() => {
  window.localStorage.clear();
  clear();
});

describe('fonts-boot.js', () => {
  const cases: unknown[] = [
    undefined,
    null,
    'nonsense',
    { version: 1, codeFamily: 'fira-code', ligatures: true, uiScale: 125 },
    { codeFamily: 'hack', uiScale: 90 },
    { codeFamily: 'comic-mono', ligatures: 'yes', uiScale: 150 },
    ...CODE_FONTS.map(font => ({ codeFamily: font.id })),
    ...UI_SCALES.map(uiScale => ({ uiScale })),
  ];
  it.each(cases)('agrees with applyFonts(normalizeFontPrefs(%j))', cached => {
    const fromBoot = boot(cached);
    clear();
    applyFonts(document.documentElement, normalizeFontPrefs(cached ?? null));
    expect(fromBoot).toEqual(painted());
  });

  it('paints the defaults without a copy', () => {
    expect(boot(undefined)).toEqual({
      'data-code-font': 'jetbrains-mono',
      'data-code-ligatures': 'off',
      'data-ui-scale': '100',
    });
    expect(normalizeFontPrefs(undefined)).toEqual(DEFAULT_FONT_PREFS);
  });
});
