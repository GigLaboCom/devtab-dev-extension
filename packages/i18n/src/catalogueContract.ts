/**
 * The catalogue checks every package with catalogues runs in its own tests (a tool, the kit, the extension): every
 * implemented language has a catalogue for each area English has, with exactly English's keys, the same `{parameters}`
 * in each message, the plural forms its language needs, and nothing empty. A new or changed English message fails until
 * each language has it.
 *
 *   // packages/tools/ui/<id>/src/catalogues.test.ts — one area, one file per language: locales/<code>.json
 *   catalogueSuite('tool-base64', import.meta.url, '../locales');
 *
 * The folder holds a file per language (`ru.json`, the area is `name`) or a folder per language with a file per area
 * (`ru/start.json`). Read from the disk here, so a package's test needs neither Vite's types nor Node's.
 */
/// <reference types="node" />
import { IMPLEMENTED_LOCALE_CODES, SOURCE_LOCALE, toBcp47 } from './languages';
import { isPlural, PARAMETER } from './text';
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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

/** A package's locales folder → language → area → catalogue. */
export const cataloguesOf = (dir: string, name: string): Map<string, Map<string, unknown>> => {
  const out = new Map<string, Map<string, unknown>>();
  const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
  for (const entry of readdirSync(dir)) {
    const at = join(dir, entry);
    if (statSync(at).isDirectory()) {
      const areas = new Map<string, unknown>();
      for (const file of readdirSync(at).filter(f => f.endsWith('.json')))
        areas.set(file.slice(0, -'.json'.length), read(join(at, file)));
      out.set(entry, areas);
    } else if (entry.endsWith('.json')) {
      out.set(entry.slice(0, -'.json'.length), new Map([[name, read(at)]]));
    }
  }
  return out;
};

/**
 * Defines the checks of one package's catalogues: `name` is the area of a package with one file per language, `from`
 * the test's `import.meta.url` and `folder` the locales folder relative to it (a path, not a URL: a jsdom page's `URL`
 * does not resolve `file:` addresses).
 */
export const catalogueSuite = (name: string, from: string, folder: string): void => {
  const catalogues = cataloguesOf(resolve(dirname(fileURLToPath(from)), folder), name);
  const english = catalogues.get(SOURCE_LOCALE) ?? new Map<string, unknown>();

  describe(`${name}: the catalogues`, () => {
    it('exist for every implemented language and no other', () => {
      expect([...catalogues.keys()].sort()).toEqual([...IMPLEMENTED_LOCALE_CODES].sort());
      expect(english.size).toBeGreaterThan(0);
    });

    for (const code of IMPLEMENTED_LOCALE_CODES) {
      const mine = catalogues.get(code) ?? new Map<string, unknown>();
      const needed = new Intl.PluralRules(toBcp47(code)).resolvedOptions().pluralCategories;
      for (const [area, source] of english) {
        it(`${code}/${area}: the keys and parameters of English, the plural forms of ${code}, nothing empty`, () => {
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
    }
  });
};
