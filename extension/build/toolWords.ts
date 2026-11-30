/**
 * The words of the tools' definitions in every language (D55): the title, the line under it and the history declaration
 * (the kinds' names, what is recorded, what never is) — what this host shows of a tool before it loads its code, in
 * the Tools list, the frame of a tool's page, the sidebar and the History page. A tool keeps them in its own catalogues,
 * the groups `definition` and `history` of `packages/tools/ui/<id>/locales/<code>.json`; the build gathers them here,
 * so the host reads them as one area of its own (src/tools/words.ts) and a language is one chunk for every tool, not a
 * chunk per tool. A tool without catalogues is not here: the host shows its definition's English.
 *
 *   virtual:tool-words          `EN` (the English words, keyed by the tool's id) and `LOADERS` (a language → its chunk)
 *   virtual:tool-words/<code>   that language's words, the default export
 */
import { IMPLEMENTED_LOCALE_CODES, SOURCE_LOCALE } from '../src/i18n/languages';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

export const WORDS_MODULE = 'virtual:tool-words';
const RESOLVED = `\0${WORDS_MODULE}`;

/** The words of one tool's definition in one language, as its catalogue's two groups hold them. */
export interface ToolWords {
  definition: { title: string; summary: string };
  history?: { kinds?: Record<string, string>; records?: string; never?: string };
}

/** The tools' catalogue folders under `root`: tool id → `packages/tools/ui/<id>/locales`. */
export const localeFolders = (root: string): Map<string, string> => {
  const dir = join(root, 'packages/tools/ui');
  const out = new Map<string, string>();
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true }))
    if (e.isDirectory() && existsSync(join(dir, e.name, 'locales', `${SOURCE_LOCALE}.json`)))
      out.set(e.name, join(dir, e.name, 'locales'));
  return out;
};

/** Every tool's definition words in `code`, keyed by the tool's id (a tool whose catalogue lacks the language: left out). */
export const readToolWords = (root: string, code: string): Record<string, ToolWords> => {
  const out: Record<string, ToolWords> = {};
  for (const [id, folder] of localeFolders(root)) {
    const file = join(folder, `${code}.json`);
    if (!existsSync(file)) continue;
    const catalogue = JSON.parse(readFileSync(file, 'utf8')) as Partial<ToolWords>;
    if (!catalogue.definition) continue;
    out[id] = { definition: catalogue.definition, ...(catalogue.history ? { history: catalogue.history } : {}) };
  }
  return out;
};

const OTHERS = IMPLEMENTED_LOCALE_CODES.filter(code => code !== SOURCE_LOCALE);

/** Serves `virtual:tool-words` and its language chunks from the tools' catalogues under `root` (the workspace). */
export const toolWords = (root: string): Plugin => ({
  name: 'extension:tool-words',
  resolveId: id => (id === WORDS_MODULE || id.startsWith(`${WORDS_MODULE}/`) ? `\0${id}` : null),
  load(id) {
    if (!id.startsWith(RESOLVED)) return null;
    // Rebuild in watch mode when a catalogue changes.
    for (const folder of localeFolders(root).values())
      for (const code of IMPLEMENTED_LOCALE_CODES) {
        const file = join(folder, `${code}.json`);
        if (existsSync(file)) this.addWatchFile(file);
      }
    if (id === RESOLVED) {
      const loaders = OTHERS.map(
        code => `  ${JSON.stringify(code)}: () => import(${JSON.stringify(`${WORDS_MODULE}/${code}`)}),`,
      );
      return [
        `export const EN = ${JSON.stringify(readToolWords(root, SOURCE_LOCALE))};`,
        `export const LOADERS = {\n${loaders.join('\n')}\n};`,
        '',
      ].join('\n');
    }
    const code = id.slice(`${RESOLVED}/`.length);
    return `export default ${JSON.stringify(readToolWords(root, code))};\n`;
  },
});
