/**
 * The demo's `completion.names` and `completion.paths` (decision D66, level 2): what the companion answers, by the
 * contract's rules (docs: tasks/companion-completion.done.md §0), over the demo's files held in memory. The demo has no
 * server and no index: its "index" is the declarations a few patterns find in the text files — enough for the page to
 * show the project's names as the companion would, never a parser.
 *
 * - Names: longer than the prefix and starting with it without case; one name, one item (the first file in the order of
 *   the paths); the edited file's own declarations, secret files and `.git` left out.
 * - Paths: the entries of the folder before the last `/` of what was typed, whose names start with what follows it
 *   without case; from the folder of `from`, and from the root unless the path starts with `.` (only from the root with a
 *   leading `/`); folders first, then by name; never `.git` or a secret; a name starting with `.` only when what follows
 *   the last `/` does.
 */
import { CompanionError } from '../types';
import type { CompletionNames, CompletionPaths, Params, PathItem, SymbolKind } from '../types';

/** The demo project's files as completion reads them: a path and its text (null: not text). */
export interface CompletionFiles {
  entries(): Iterable<readonly [path: string, text: string | null]>;
  /** A secret file by its name (`.env`, a key, …). */
  secret(path: string): boolean;
}

/** The most items of one answer, and the largest `limit` (`welcome.limits.maxCompletionItems`). */
export const MAX_COMPLETION_ITEMS = 100;
const DEFAULT_LIMIT = 50;

const fail = (code: 'invalid-params' | 'not-found', message: string, data?: Record<string, unknown>): never => {
  throw new CompanionError(code, message, data);
};

const limitOf = (limit: number | null | undefined): number =>
  Math.min(Math.max(1, Math.floor(limit ?? DEFAULT_LIMIT)), MAX_COMPLETION_ITEMS);

const isGit = (path: string): boolean => path === '.git' || path.startsWith('.git/');

/** What the patterns read as declarations, with the kind each one names; each match ends with the name. */
const DECLARATIONS: readonly [RegExp, SymbolKind][] = [
  [/\b(?:async\s+)?function\s*\*?\s+([A-Za-z_$][\w$]*)/g, 'function'],
  [/\b(?:fn|def|func)\s+([A-Za-z_][\w]*)/g, 'function'],
  [/\bclass\s+([A-Za-z_$][\w$]*)/g, 'class'],
  [/\binterface\s+([A-Za-z_$][\w$]*)/g, 'interface'],
  [/\b(?:struct)\s+([A-Za-z_][\w]*)/g, 'struct'],
  [/\benum\s+([A-Za-z_$][\w$]*)/g, 'enum'],
  [/\btrait\s+([A-Za-z_][\w]*)/g, 'trait'],
  [/\btype\s+([A-Za-z_$][\w$]*)(?=\s*[=<])/g, 'type-alias'],
  [/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g, 'variable'],
  [/\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?([A-Za-z_][\w]*)/gi, 'struct'],
];
/** A CSS class or id at the start of a selector. */
const CSS_SELECTOR = /(?:^|[\s,{}>+~])([.#][A-Za-z_-][\w-]*)(?=[^{};]*\{)/gm;

/** A declaration the patterns found: its name, kind and where the name starts in the text (UTF-16 index). */
export interface DemoDeclaration {
  name: string;
  kind: SymbolKind;
  at: number;
}

/** Where the captured name starts: the match's end minus the name (every pattern ends with its name). */
const nameStart = (m: RegExpMatchArray): number => m.index! + m[0].length - m[1]!.length;

export const declarationsOf = (path: string, text: string): DemoDeclaration[] => {
  const found: DemoDeclaration[] = [];
  if (/\.(css|scss)$/.test(path)) {
    for (const m of text.matchAll(CSS_SELECTOR)) found.push({ name: m[1]!, kind: 'class', at: nameStart(m) });
    return found;
  }
  for (const [pattern, kind] of DECLARATIONS)
    for (const m of text.matchAll(pattern)) found.push({ name: m[1]!, kind, at: nameStart(m) });
  return found;
};

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;
const PREFIX = /^[.#]?[\p{L}\p{N}_$-]{1,64}$/u;

export const completeNames = (files: CompletionFiles, params: Params<'completion.names'>): CompletionNames => {
  const { prefix, path, limit } = params;
  if (typeof prefix !== 'string' || !PREFIX.test(prefix))
    fail('invalid-params', 'the prefix must be 1 to 64 letters, digits, _, $ or -, after at most one leading . or #', {
      field: 'prefix',
    });
  const wanted = prefix.toLowerCase();
  const most = limitOf(limit);
  const seen = new Set<string>();
  const items: CompletionNames['items'] = [];
  const sorted = [...files.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  for (const [file, text] of sorted) {
    if (text === null || file === path || isGit(file) || files.secret(file)) continue;
    for (const { name, kind } of declarationsOf(file, text)) {
      if (name.length <= prefix.length || !name.toLowerCase().startsWith(wanted) || seen.has(name)) continue;
      seen.add(name);
      items.push({ name, kind, path: file });
    }
  }
  return { items: items.slice(0, most), complete: items.length <= most };
};

/** `base` and the folder `typed` names from it, `..` climbing; null above the root. */
const folderOf = (base: string, typed: string): string | null => {
  const parts = base ? base.split('/') : [];
  for (const segment of typed.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(segment);
  }
  return parts.join('/');
};

export const completePaths = (files: CompletionFiles, params: Params<'completion.paths'>): CompletionPaths => {
  const { from, prefix, limit } = params;
  if (typeof from !== 'string' || from === '')
    fail('invalid-params', 'from must name a file of the project', { field: 'from' });
  if (typeof prefix !== 'string' || prefix.includes('\\') || CONTROL.test(prefix))
    fail('invalid-params', 'the prefix must be a path with / between its names', { field: 'prefix' });
  const all = [...files.entries()].map(([path]) => path);
  const fromDir = from.includes('/') ? from.slice(0, from.lastIndexOf('/')) : '';
  if (fromDir && !all.some(path => path.startsWith(`${fromDir}/`))) fail('not-found', `no folder ${fromDir}`);
  const slash = prefix.lastIndexOf('/');
  const typedDir = slash < 0 ? '' : prefix.slice(0, slash);
  const rest = prefix.slice(slash + 1).toLowerCase();
  const bases = prefix.startsWith('/') ? [''] : prefix.startsWith('.') ? [fromDir] : [fromDir, ''];
  const found = new Map<string, PathItem['kind']>();
  for (const base of bases) {
    const dir = folderOf(base, typedDir);
    if (dir === null) continue;
    const under = dir ? `${dir}/` : '';
    for (const path of all) {
      if (!path.startsWith(under) || isGit(path)) continue;
      const tail = path.slice(under.length);
      const name = tail.split('/')[0]!;
      const kind = tail.includes('/') ? 'dir' : 'file';
      if (found.has(name) || isGit(name) || (kind === 'file' && files.secret(path))) continue;
      if (name.startsWith('.') && !rest.startsWith('.')) continue;
      if (!name.toLowerCase().startsWith(rest)) continue;
      found.set(name, kind);
    }
  }
  const items = [...found]
    .map(([name, kind]) => ({ name, kind }))
    .sort(
      (a, b) =>
        Number(b.kind === 'dir') - Number(a.kind === 'dir') || a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
    );
  const most = limitOf(limit);
  return { items: items.slice(0, most), complete: items.length <= most };
};
