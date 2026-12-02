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
 *           `symbols.find`, `symbols.outline`). For now a stand-in that answers «no data» and asks nothing; the jump
 *           itself — the requests, the list of places, the way back — is the task that builds navigation
 *           (docs: tasks/ext-nav-index.md), after the companion lists those methods (docs: tasks/companion-nav-index.md)
 *
 * A third source is kept out on purpose — see `NAVIGATION_SOURCES`. Every source answers with data, never an exception,
 * and asks nothing once its request is aborted; all of them pass the same suite (./navigation.test.ts).
 */
import { CODE_NAVIGATION_DEFAULT } from '../editorSettings/navigation';
import type { CodeNavigation } from '../editorSettings/navigation';

/** A declaration: where it is (a path in the project, 1-based line and column) and what it is. */
export interface NavigationPlace {
  path: string;
  line: number;
  column: number;
  name: string;
  /** What the index calls it (`function`, `class`, `method`, …), when it says. */
  kind?: string;
  /** What it is declared in (a class, a module), when the index says. */
  container?: string;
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
  /** The source has nothing to say (for now: the stand-in of `byName`, which asks nothing). */
  | { kind: 'no-data' }
  /** What was found; one place is a jump, several a list, none «not found». */
  | { kind: 'found'; places: readonly NavigationPlace[] };

export interface NavigationSource {
  /** The setting's choice it stands for (for reports and tests). */
  readonly id: CodeNavigation;
  /** Whether the editor offers the jump at all: ⌘-click (Ctrl-click), the underline under the pointer, the keys. */
  readonly offers: boolean;
  /** Where the name is declared. */
  declarations(query: NavigationQuery, signal?: AbortSignal): Promise<NavigationAnswer>;
  /** What the file declares. */
  outline(file: NavigationFile, signal?: AbortSignal): Promise<NavigationAnswer>;
}

/**
 * What a source may ask the companion: its symbol methods. The shape stands in until the companion's contract has them
 * (docs: tasks/companion-nav-index.md) — the task that builds navigation adapts it to the generated types.
 */
export interface SymbolQueries {
  find(query: { project: string; name: string }, signal?: AbortSignal): Promise<readonly NavigationPlace[]>;
  outline(file: NavigationFile, signal?: AbortSignal): Promise<readonly NavigationPlace[]>;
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
  declarations: () => Promise.resolve(OFF),
  outline: () => Promise.resolve(OFF),
};

/**
 * By name, through the companion's symbol index — for now the stand-in: «no data», nothing asked. The task that builds
 * navigation (docs: tasks/ext-nav-index.md) makes it ask `deps.symbols` and keeps the rest of the page as it is.
 */
export const byNameNavigation = (): NavigationSource => ({
  id: 'byName',
  offers: true,
  declarations: () => Promise.resolve(NO_DATA),
  outline: () => Promise.resolve(NO_DATA),
});

/** Each choice of the setting and the source it makes. */
const NAVIGATION_SOURCES: Record<CodeNavigation, (deps: NavigationDeps) => NavigationSource> = {
  off: () => offNavigation,
  byName: () => byNameNavigation(),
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
