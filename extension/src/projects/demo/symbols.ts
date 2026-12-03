/**
 * The demo's `symbols.find`, `symbols.outline` and `symbols.status` (decision D64, «by name»): what the companion
 * answers, by the contract's rules (docs: tasks/companion-nav-index.done.md §0), over the demo's files held in memory.
 * The demo's "index" is the one completion uses (./completions.ts): the declarations a few patterns find in its text
 * files — enough for the page to show a jump, a list and a file's structure as the companion would, never a parser.
 *
 * - Find: every declaration whose name equals the name, case and all (`exact`, the default), or whose name has it in it
 *   without case (`exact: false`); the paths in order, a file's declarations in the text's order; `.git` and secret
 *   files left out; `range` is the name's.
 * - Outline: the file's declarations in the text's order, all at the top (the patterns know no nesting); a secret file
 *   has none; `not-found` for a path that is not a file.
 * - Status: the index is always built.
 */
import { declarationsOf } from './completions';
import { CompanionError } from '../types';
import type { Params, SymbolItem, SymbolsFound, SymbolsOutline, SymbolsStatus, TextPos } from '../types';
import type { CompletionFiles } from './completions';

/** The most items of one answer, and the largest `limit` (`welcome.limits.maxSymbolItems`). */
export const MAX_SYMBOL_ITEMS = 200;
const DEFAULT_LIMIT = 50;
const NAME = /^[.#]?[\p{L}\p{N}_$-]{1,256}$/u;

const isGit = (path: string): boolean => path === '.git' || path.startsWith('.git/');

/** The 0-based line and UTF-16 column of an index of `text`. */
const positionOf = (text: string, at: number): TextPos => {
  const before = text.slice(0, at);
  const line = before.split('\n').length - 1;
  return { line, col: at - (before.lastIndexOf('\n') + 1) };
};

const declared = (path: string, text: string) =>
  declarationsOf(path, text)
    .sort((a, b) => a.at - b.at)
    .map(d => {
      const start = positionOf(text, d.at);
      return {
        name: d.name,
        kind: d.kind,
        range: { start, end: { line: start.line, col: start.col + d.name.length } },
      };
    });

export const findSymbols = (files: CompletionFiles, params: Params<'symbols.find'>): SymbolsFound => {
  const { name, exact, kinds, limit } = params;
  if (typeof name !== 'string' || !NAME.test(name))
    throw new CompanionError('invalid-params', 'the name must be letters, digits, _, $ or -', { field: 'name' });
  const most = Math.min(Math.max(1, Math.floor(limit ?? DEFAULT_LIMIT)), MAX_SYMBOL_ITEMS);
  const wanted = name.toLowerCase();
  const items: SymbolItem[] = [];
  const sorted = [...files.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  for (const [path, text] of sorted) {
    if (text === null || isGit(path) || files.secret(path)) continue;
    for (const d of declared(path, text)) {
      const matches = exact === false ? d.name.toLowerCase().includes(wanted) : d.name === name;
      if (matches && (!kinds?.length || kinds.includes(d.kind))) items.push({ ...d, path });
    }
  }
  return { items: items.slice(0, most), indexing: false, complete: items.length <= most };
};

export const outlineSymbols = (files: CompletionFiles, path: string): SymbolsOutline => {
  const text = new Map(files.entries()).get(path);
  if (text === undefined) throw new CompanionError('not-found', `no file ${path}`);
  if (text === null || files.secret(path)) return { items: [], complete: true };
  return {
    items: declared(path, text).map(d => ({ ...d, selectionRange: d.range, children: [] })),
    complete: true,
  };
};

export const symbolStatus = (files: CompletionFiles): SymbolsStatus => {
  let count = 0;
  let symbols = 0;
  for (const [path, text] of files.entries()) {
    if (text === null || isGit(path) || files.secret(path)) continue;
    count++;
    symbols += declarationsOf(path, text).length;
  }
  return { indexing: false, files: count, symbols };
};
