/**
 * How many tools there are is said as "40+", never as the exact number: the number changes with every tool, and it
 * stands in places that do not change with it (the store's card, its pictures, the video, the plans). When the tools
 * pass 50, change both the words and FEWEST.
 */
import { TOOLS } from './registry';
import product from '../../product.json';
import { describe, expect, it } from 'vitest';

const FEWEST = 40;

const FILES: Record<string, { default: unknown }> = {
  ...import.meta.glob<{ default: unknown }>('../i18n/locales/*/*.json', { eager: true }),
  ...import.meta.glob<{ default: unknown }>('../../public/_locales/*/messages.json', { eager: true }),
  ...import.meta.glob<{ default: unknown }>('../../../scripts/promo/words/*.json', { eager: true }),
  'product.json': { default: product },
};

/** A number of two or three digits with no plus and, after at most one word, "tools" in one of the six languages. */
const EXACT =
  /(?<![\d.,])\d{2,3}[\s-](?:\p{L}+[\s-])?(?:tools?|herramientas?|outils?|ferramentas?|инструмент\p{L}*)(?!\p{L})/iu;

describe('how many tools there are', () => {
  it(`at least the ${FEWEST} the words say`, () => {
    expect(TOOLS.length).toBeGreaterThanOrEqual(FEWEST);
  });

  it('the pattern finds an exact number and leaves "40+" alone', () => {
    for (const text of ['All 44 tools', '44 Offline-Tools', 'Les 44 outils', '44 офлайн-инструмента', '44 dev tools'])
      expect(text).toMatch(EXACT);
    for (const text of ['All 40+ tools', '40+ Offline-Tools', '40+ офлайн-инструментов', '8,388,608 characters'])
      expect(text).not.toMatch(EXACT);
  });

  it('no catalogue, store card or promo text says the exact number', () => {
    const paths = Object.keys(FILES);
    for (const part of ['/i18n/locales/', '/_locales/', '/promo/words/']) {
      expect(paths.filter(path => path.includes(part) || path.startsWith('..' + part)).length, part).toBeGreaterThan(5);
    }
    const exact = Object.entries(FILES).filter(([, file]) => EXACT.test(JSON.stringify(file.default)));
    expect(exact.map(([path]) => path)).toEqual([]);
  });
});
