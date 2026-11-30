/**
 * Every catalogue of every implemented language mirrors English: the same areas, the same keys, the same `{parameters}`
 * in each message, the plural forms its language needs, nothing empty. A new or changed English message fails here
 * until each language has it.
 */
import { IMPLEMENTED_LOCALE_CODES, SOURCE_LOCALE, toBcp47 } from './languages';
import { isPlural, PARAMETER } from './text';
import { describe, expect, it } from 'vitest';

const FILES = import.meta.glob<{ default: unknown }>('./locales/*/*.json', { eager: true });

/** code → area → catalogue */
const catalogues = new Map<string, Map<string, unknown>>();
for (const [path, module] of Object.entries(FILES)) {
  const [, code, area] = /\.\/locales\/([^/]+)\/([^/]+)\.json$/.exec(path) ?? [];
  if (!code || !area) continue;
  if (!catalogues.has(code)) catalogues.set(code, new Map());
  catalogues.get(code)!.set(area, module.default);
}

type Leaf = { path: string; value: string | Record<string, string> };

const leaves = (value: unknown, prefix = ''): Leaf[] => {
  if (typeof value === 'string' || isPlural(value)) return [{ path: prefix, value: value as Leaf['value'] }];
  if (typeof value !== 'object' || value === null) return [{ path: prefix, value: String(value) }];
  return Object.entries(value).flatMap(([key, inner]) => leaves(inner, prefix ? `${prefix}.${key}` : key));
};

const parameters = (leaf: Leaf): string[] => {
  const texts = typeof leaf.value === 'string' ? [leaf.value] : Object.values(leaf.value);
  return [...new Set(texts.flatMap(text => [...text.matchAll(PARAMETER)].map(m => m[1]!)))].sort();
};

const english = catalogues.get(SOURCE_LOCALE)!;

describe('the catalogues', () => {
  it('exist for every implemented language and no other', () => {
    expect([...catalogues.keys()].sort()).toEqual([...IMPLEMENTED_LOCALE_CODES].sort());
    expect(english.size).toBeGreaterThan(0);
  });

  for (const code of IMPLEMENTED_LOCALE_CODES) {
    describe(code, () => {
      const mine = catalogues.get(code) ?? new Map<string, unknown>();
      const needed = new Intl.PluralRules(toBcp47(code)).resolvedOptions().pluralCategories;

      it('has every area of English and no other', () => {
        expect([...mine.keys()].sort()).toEqual([...english.keys()].sort());
      });

      for (const [area, source] of english) {
        it(`${area}: the keys and parameters of English, the plural forms of ${code}, nothing empty`, () => {
          const theirs = new Map(leaves(mine.get(area)).map(leaf => [leaf.path, leaf]));
          const ours = leaves(source);
          expect([...theirs.keys()].sort()).toEqual(ours.map(leaf => leaf.path).sort());
          for (const leaf of ours) {
            const translated = theirs.get(leaf.path)!;
            expect(typeof translated.value, `${code}/${area}: ${leaf.path} is a plural in one and not the other`).toBe(
              typeof leaf.value,
            );
            expect(parameters(translated), `${code}/${area}: ${leaf.path} parameters`).toEqual(parameters(leaf));
            if (typeof translated.value === 'object') {
              for (const category of needed)
                if (category !== 'zero' && category !== 'two')
                  expect(translated.value[category], `${code}/${area}: ${leaf.path} lacks «${category}»`).toBeTypeOf(
                    'string',
                  );
            } else if (leaf.value !== '') {
              expect(translated.value.trim(), `${code}/${area}: ${leaf.path} is empty`).not.toBe('');
            }
          }
        });
      }
    });
  }
});
