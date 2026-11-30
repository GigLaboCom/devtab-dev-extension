/**
 * Every text module of the extension loads (the shape checks of `textOf` run here: a template for a key the catalogue
 * lacks, a message with parameters but no template), registers an area whose English catalogue is a file of
 * ./locales/en/, and reads every one of its words in each implemented language without an unfilled `{parameter}`.
 */
import { IMPLEMENTED_LOCALE_CODES } from './languages';
import { PARAMETER, setLocale } from './text';
import { afterAll, describe, expect, it } from 'vitest';

const SOURCES = import.meta.glob<string>(['../**/*.ts', '!../**/*.test.ts', '!./**'], {
  query: '?raw',
  import: 'default',
  eager: true,
});
const MODULES = Object.keys(SOURCES).filter(path => /\bdefineArea\(/.test(SOURCES[path]!));
const AREAS = Object.keys(import.meta.glob('./locales/en/*.json')).map(path => /([^/]+)\.json$/.exec(path)![1]!);

/** Every string a text object holds: getters read, functions skipped (they need their arguments). */
const strings = (value: unknown, path = ''): [string, string][] => {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => strings(inner, path ? `${path}.${key}` : key));
};

afterAll(() => setLocale('en'));

describe('the text modules', () => {
  it('are found, and every catalogue of English has one', () => {
    expect(MODULES.length).toBeGreaterThan(10);
    const named = new Set(MODULES.flatMap(path => [...SOURCES[path]!.matchAll(/defineArea\('(\w+)'/g)].map(m => m[1])));
    expect([...named].sort()).toEqual([...AREAS].sort());
  });

  it.each(MODULES)('%s loads and reads every plain word in every language', async path => {
    const module = (await import(/* @vite-ignore */ path)) as Record<string, unknown>;
    for (const code of IMPLEMENTED_LOCALE_CODES) {
      await setLocale(code);
      for (const [key, text] of Object.values(module).flatMap(value => strings(value)))
        expect(
          [...text.matchAll(PARAMETER)].map(m => m[0]),
          `${path} ${code} ${key}`,
        ).toEqual([]);
    }
  });
});
