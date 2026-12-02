/**
 * The tools' titles, summaries and history declarations in the page's language (D55): what this host shows of a tool
 * before it loads the tool's code — the Tools list, the frame of a tool's page, the sidebar, the History page. A tool
 * keeps these words in its own catalogues; the build gathers them into one area of this host, `tool-words`
 * (build/toolWords.ts: English with this module, another language a chunk of its own). A tool without catalogues, or a
 * word its catalogue lacks, is its definition's English.
 *
 * Read when drawn, never kept: the history's sources (src/history/sources.ts) read their titles through getters, so a
 * page that changes its language shows the new words on its next render.
 */
import { defineArea } from '@src/i18n/text';
import { EN, LOADERS } from 'virtual:tool-words';
import type { Catalogue } from '@src/i18n/text';
import type { Destination } from '@src/shared/destinations';
import type { HistoryDeclaration } from '@workspace/tools-host';

// The catalogue's English is the build's JSON: its shape is the engine's (messages and groups of messages).
const area = defineArea('tool-words', EN as unknown as Catalogue, code => {
  const load = LOADERS[code];
  return load ? load() : Promise.reject(new Error(`no tool words in ${code}`));
});

/** The word at `path` of a tool that has catalogues, in the page's language; otherwise `english`. */
const word = (id: string, path: string, english: string): string => {
  const entry = EN[id];
  if (!entry) return english;
  const full = `${id}.${path}`;
  const found = area.t(full);
  return found === full ? english : found;
};

/** A tool's title in the page's language. */
export const toolTitle = (tool: { id: string; title: string }): string => word(tool.id, 'definition.title', tool.title);

/**
 * A place's name as the shell shows it — the sidebar, the breadcrumb: a tool's in the page's language (its destination
 * carries the catalogue's English, src/shared/destinations.ts), a section's as it is (already in the page's language).
 */
export const destinationTitle = (place: Destination): string =>
  place.kind === 'tool' ? toolTitle({ id: place.id.slice('tools/'.length), title: place.title }) : place.title;

/** The line under a tool's title in the page's language. */
export const toolSummary = (tool: { id: string; summary: string }): string =>
  word(tool.id, 'definition.summary', tool.summary);

/**
 * A tool's history declaration whose words follow the page's language: the kinds' names, what is recorded and what
 * never is are read when drawn; ids, flags and the schema are the definition's.
 */
export const translatedDeclaration = (id: string, declaration: HistoryDeclaration): HistoryDeclaration => {
  if (!EN[id]) return declaration;
  return Object.freeze({
    ...declaration,
    kinds: declaration.kinds.map(kind =>
      Object.defineProperty({ ...kind }, 'title', {
        get: () => word(id, `history.kinds.${kind.id}`, kind.title),
        enumerable: true,
      }),
    ),
    get records() {
      return word(id, 'history.records', declaration.records);
    },
    get never() {
      return word(id, 'history.never', declaration.never);
    },
  });
};
