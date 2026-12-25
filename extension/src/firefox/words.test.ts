/**
 * The Firefox words (src/i18n/firefox, firefoxNoCompanion; extension/build/firefox.ts lays them over the catalogues of
 * the shell and of the tools): every message that names Chrome has one, each stands for a message that is there, takes
 * no parameter that message has not, and has the plural forms of its language; every language has the same ones.
 */
import { FIREFOX_NAME_MAX, layWords, MANIFEST_WORDS } from '../../build/firefox';
import { IMPLEMENTED_LOCALE_CODES } from '../i18n/languages';
import { isPlural, PARAMETER } from '../i18n/text';
import { describe, expect, it } from 'vitest';

type Files = Record<string, { default: unknown }>;
const SHELL = import.meta.glob<{ default: unknown }>('../i18n/locales/*/*.json', { eager: true });
const TOOLS = import.meta.glob<{ default: unknown }>('../../../packages/tools/ui/*/locales/*.json', { eager: true });
const MANIFEST = import.meta.glob<{ default: Record<string, { message: string }> }>(
  '../../public/_locales/*/messages.json',
  { eager: true },
);
const OVERLAYS = import.meta.glob<{ default: unknown }>('../i18n/firefox*/*.json', { eager: true });

/** code → area → catalogue; a tool's area is `tool-<id>`, as the overlays name it. */
const catalogues = (code: string): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const add = (files: Files, pattern: RegExp, area: (m: RegExpExecArray) => [string, string]): void => {
    for (const [path, file] of Object.entries(files)) {
      const found = pattern.exec(path);
      if (!found) continue;
      const [language, name] = area(found);
      if (language === code) out[name] = file.default;
    }
  };
  add(SHELL, /locales\/([^/]+)\/([^/]+)\.json$/, m => [m[1]!, m[2]!]);
  // The manifest's own words, without the notes to translators beside them.
  out[MANIFEST_WORDS] = Object.fromEntries(
    Object.entries(MANIFEST[`../../public/_locales/${code}/messages.json`]!.default).map(([key, { message }]) => [
      key,
      { message },
    ]),
  );
  add(TOOLS, /ui\/([^/]+)\/locales\/([^/]+)\.json$/, m => [m[2]!, `tool-${m[1]!}`]);
  return out;
};
const overlay = (folder: string, code: string) =>
  OVERLAYS[`../i18n/${folder}/${code}.json`]?.default as Record<string, unknown>;

type Leaf = [path: string, texts: string[], plural: string[] | null];
const leaves = (value: unknown, path = ''): Leaf[] => {
  if (typeof value === 'string') return [[path, [value], null]];
  if (isPlural(value)) return [[path, Object.values(value), Object.keys(value).sort()]];
  return Object.entries(value as object).flatMap(([key, inner]) => leaves(inner, path ? `${path}.${key}` : key));
};
const parameters = (texts: string[]): string[] => [
  ...new Set(texts.flatMap(text => [...text.matchAll(PARAMETER)].map(m => m[1]!))),
];

const FOLDERS = ['firefox', 'firefoxNoCompanion'];
/** Words that are another browser's: its name, its private windows, its store. */
const ANOTHER_BROWSERS = /chrom(?:e|ium)|incognito|google|microsoft edge/i;
/** Messages a Firefox build never shows, with why. */
const NEVER_SHOWN: Readonly<Record<string, string>> = {
  'start.parts.siteIcons.description': 'the part is not in the list (start/parts/index.firefox.ts)',
  'start.parts.siteIcons.privacy': 'the part is not in the list',
  'settings.about.storeEdge': 'the build has no Edge link (firefoxLinks)',
  'history.status.incognito': 'the add-on does not run in private windows (incognito: not_allowed)',
  'history.tool.state.incognito': 'the add-on does not run in private windows',
};

describe('the Firefox words', () => {
  for (const code of IMPLEMENTED_LOCALE_CODES)
    for (const folder of FOLDERS)
      it(`${folder}/${code}: each stands for a message, with its parameters and its language’s plural forms`, () => {
        const base = new Map(leaves(catalogues(code)).map(([path, ...rest]) => [path, rest] as const));
        const mine = leaves(overlay(folder, code));
        expect(mine.length).toBeGreaterThan(0);
        for (const [path, texts, plural] of mine) {
          const original = base.get(path);
          expect(original, path).toBeDefined();
          expect(plural, path).toEqual(original![1]);
          expect(parameters(original![0]), path).toEqual(expect.arrayContaining(parameters(texts)));
          for (const text of texts) expect(text.trim(), path).not.toBe('');
        }
      });

  for (const folder of FOLDERS)
    it(`${folder}: every language has the same messages`, () => {
      const english = leaves(overlay(folder, 'en')).map(([path]) => path);
      for (const code of IMPLEMENTED_LOCALE_CODES)
        expect(
          leaves(overlay(folder, code)).map(([path]) => path),
          code,
        ).toEqual(english);
    });

  it('give the add-on a name addons.mozilla.org takes, with the companion and without', () => {
    for (const code of IMPLEMENTED_LOCALE_CODES)
      for (const folder of FOLDERS) {
        const { extensionName } = overlay(folder, code)[MANIFEST_WORDS] as { extensionName: { message: string } };
        expect([...extensionName.message].length, `${folder}/${code}`).toBeLessThanOrEqual(FIREFOX_NAME_MAX);
      }
  });

  it('leave no English message that names Chrome, its incognito windows or another store', () => {
    let words: unknown = catalogues('en');
    for (const folder of FOLDERS) words = layWords(words, overlay(folder, 'en'), folder);
    const naming = leaves(words)
      .filter(([, texts]) => texts.some(text => ANOTHER_BROWSERS.test(text)))
      .map(([path]) => path);
    expect(naming.sort()).toEqual(Object.keys(NEVER_SHOWN).sort());
  });
});
