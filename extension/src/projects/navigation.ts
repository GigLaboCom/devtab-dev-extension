/**
 * Seam `NavigationSource` (decision D64; AGENTS.md, "Replaceable Behavior"; docs: research/code-navigation.md): where
 * a project's editor learns where a name is declared, and what a file declares (its outline). Which source stands
 * behind it is the page's setting «Code navigation» (src/editorSettings/navigation.ts); `navigationSource`, the factory
 * below, is the one place that maps the setting to a source — the editor receives the source and never branches on the
 * choice.
 *
 *   off     nothing: the editor offers no jump — no ⌘-click (Ctrl-click), no underline under the pointer, no key — and
 *           the source asks nothing of anyone
 *   byName  the default: by the name, from the symbol index of the companion's code server (the companion's
 *           `symbols.find` with the exact name, `symbols.outline`; docs: tasks/companion-nav-index.done.md §0). By the
 *           name, not by types: every declaration of the name in the project comes back, and the editor shows a list
 *           when there are several. Without the companion's methods (`deps.symbols` absent: no companion, an older
 *           one) it offers no jump and asks nothing
 *
 * A third source is kept out on purpose — see `NAVIGATION_SOURCES`. Every source answers with data, never an exception
 * — a refusal of the companion (its rate limit, a file it does not read) is «no data» —, and asks nothing once its
 * request is aborted; all of them pass the same suite (./navigation.test.ts).
 */
import { CODE_NAVIGATION_DEFAULT } from '../editorSettings/navigation';
import type { CodeNavigation } from '../editorSettings/navigation';
import type { OutlineItem, SymbolKind, SymbolsFound, SymbolsOutline } from './types';

/**
 * A declaration: where it is (a path in the project; the 0-based line and the UTF-16 column of its name, where a jump
 * puts the caret) and what it is.
 */
export interface NavigationPlace {
  path: string;
  line: number;
  column: number;
  name: string;
  /** What the index calls it (`function`, `class`, `method`, …). */
  kind: SymbolKind;
  /** What it is declared in (a class, a module), when the index says. */
  container?: string;
  /** In an outline: how deep in the file's tree (0 at the top). */
  depth?: number;
}

/** A name at a file of a project: what the jump asks about. */
export interface NavigationQuery {
  project: string;
  /** The file the name stands in. */
  path: string;
  name: string;
}

/** A file of a project: what the outline asks about. */
export interface NavigationFile {
  project: string;
  path: string;
}

export type NavigationAnswer =
  /** The setting is Off: nothing was asked. */
  | { kind: 'off' }
  /** The source has nothing to say: no companion with the methods, or it refused (its rate limit, a file it won't read). */
  | { kind: 'no-data' }
  /**
   * What was found; one place is a jump, several a list, none «not found» — unless the index is still being built
   * (`indexing`): then the name may yet be found.
   */
  | { kind: 'found'; places: readonly NavigationPlace[]; indexing: boolean };

export interface NavigationSource {
  /** The setting's choice it stands for (for reports and tests). */
  readonly id: CodeNavigation;
  /** Whether the editor offers the jump at all: ⌘-click (Ctrl-click), the underline under the pointer, the keys. */
  readonly offers: boolean;
  /**
   * The setting asks for the jump, but this page cannot give it (no companion that lists the methods): the keys say so
   * in one line and nothing is asked. False for Off, which says nothing at all.
   */
  readonly unavailable: boolean;
  /** Where the name is declared. */
  declarations(query: NavigationQuery, signal?: AbortSignal): Promise<NavigationAnswer>;
  /** What the file declares, in the file's order, each with its depth. */
  outline(file: NavigationFile, signal?: AbortSignal): Promise<NavigationAnswer>;
}

/** What a source asks the companion: its symbol methods, in the contract's shapes (./symbols.ts makes them). */
export interface SymbolQueries {
  find(query: { project: string; name: string }, signal?: AbortSignal): Promise<SymbolsFound>;
  outline(file: NavigationFile, signal?: AbortSignal): Promise<SymbolsOutline>;
}

/** What the factory makes a source with. */
export interface NavigationDeps {
  /** The companion's symbol methods, where the page has a companion that lists them. */
  symbols?: SymbolQueries;
}

export type NavigationSourceFactory = (choice: CodeNavigation, deps?: NavigationDeps) => NavigationSource;

const OFF: NavigationAnswer = { kind: 'off' };
const NO_DATA: NavigationAnswer = { kind: 'no-data' };

/** Off: no jump offered, nothing asked. */
export const offNavigation: NavigationSource = {
  id: 'off',
  offers: false,
  unavailable: false,
  declarations: () => Promise.resolve(OFF),
  outline: () => Promise.resolve(OFF),
};

/** The outline's tree as one list in the file's order, each node with its depth. */
export const flattenOutline = (items: readonly OutlineItem[], path: string, depth = 0): NavigationPlace[] =>
  items.flatMap(item => [
    {
      path,
      line: item.selectionRange.start.line,
      column: item.selectionRange.start.col,
      name: item.name,
      kind: item.kind,
      depth,
    },
    ...flattenOutline(item.children, path, depth + 1),
  ]);

/** Asks, unless the request was aborted before; a refusal is «no data», never an exception. */
const asking = async <T>(
  signal: AbortSignal | undefined,
  ask: () => Promise<T>,
  answer: (result: T) => NavigationAnswer,
): Promise<NavigationAnswer> => {
  if (signal?.aborted) return NO_DATA;
  try {
    const result = await ask();
    return signal?.aborted ? NO_DATA : answer(result);
  } catch {
    return NO_DATA;
  }
};

/**
 * By name, through the companion's symbol index (`symbols.find` with the exact name — the companion keeps only the
 * declarations named so, case and all —, and `symbols.outline`). Without `symbols` — no companion that lists them — it
 * offers no jump and asks nothing.
 */
export const byNameNavigation = (deps: NavigationDeps = {}): NavigationSource => {
  const { symbols } = deps;
  if (!symbols)
    return {
      id: 'byName',
      offers: false,
      unavailable: true,
      declarations: () => Promise.resolve(NO_DATA),
      outline: () => Promise.resolve(NO_DATA),
    };
  return {
    id: 'byName',
    offers: true,
    unavailable: false,
    declarations: ({ project, name }, signal) =>
      asking(
        signal,
        () => symbols.find({ project, name }, signal),
        found => ({
          kind: 'found',
          indexing: found.indexing,
          places: found.items.map(item => ({
            path: item.path,
            line: item.range.start.line,
            column: item.range.start.col,
            name: item.name,
            kind: item.kind,
            ...(item.container ? { container: item.container } : {}),
          })),
        }),
      ),
    outline: (file, signal) =>
      asking(
        signal,
        () => symbols.outline(file, signal),
        outline => ({ kind: 'found', indexing: false, places: flattenOutline(outline.items, file.path) }),
      ),
  };
};

/** Each choice of the setting and the source it makes. */
const NAVIGATION_SOURCES: Record<CodeNavigation, (deps: NavigationDeps) => NavigationSource> = {
  off: () => offNavigation,
  byName: deps => byNameNavigation(deps),
  // precise: deps => preciseNavigation(deps),
  //   Through language servers (D64, «Method 2»): hidden — in the setting and here — until the probe with measurements
  //   (docs: tasks/companion-nav-lsp-probe.md) and the owner's choice among its variants: a language server needs a
  //   project the companion's code server trusts, which runs the project's own code. When it is chosen: `'precise'` in
  //   `CodeNavigation` and `CODE_NAVIGATION` (src/editorSettings/navigation.ts), its words in the catalogue `settings`,
  //   and its source here, behind this same seam.
};

/** The source the setting names; a choice it does not know makes the default's. */
export const navigationSource: NavigationSourceFactory = (choice, deps = {}) =>
  (NAVIGATION_SOURCES[choice] ?? NAVIGATION_SOURCES[CODE_NAVIGATION_DEFAULT])(deps);
