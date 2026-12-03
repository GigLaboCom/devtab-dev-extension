/**
 * Seam `CompletionSource` (decision D66; AGENTS.md, "Replaceable Behavior"; docs: research/code-navigation.md,
 * «Автодополнение»): what the editors complete from. Which source stands behind it is the page's setting «Code
 * completion» (./completion.ts); `completionSource`, the factory below, is the one place that maps the setting to a
 * source — a place with an editor receives the source and never branches on the choice.
 *
 *   off    nothing: the editor module is told `off` — no list, nothing computed, no question to anyone
 *   words  the default: level 1 in the editor module itself (the words of the open texts, the language's keywords) in
 *          every editor; level 2 — through the companion — only at a project's file, and only where the page has the
 *          companion's completion methods (`deps.project`: `welcome.methods` lists `completion.names` and
 *          `completion.paths`). A scratch, «Compare code», a file outside projects, an older companion: level 1 alone
 *
 * What the module completes and how is the editor's own (crates/review-view/src/completion.rs): the source says it as
 * data (`editorOptions`) with the words of the list in the page's language. Level 2 travels back through the module's
 * question (`completion-request`, after a pause in the typing; a stale one is cancelled): a project's names for the word
 * being typed (`projectNames`), or the files and folders that continue a path typed in a string (`projectPaths`). Both
 * never throw and ask nothing once their request is aborted; a refusal of the companion (its rate limit among them) is
 * no data, never an error in the person's face, and after one that names a time to wait (`retryAfterMs`) the source asks
 * nothing until it passed. A third source is kept out on purpose — see `COMPLETION_SOURCES`. All sources pass the same
 * suite (./completionSource.test.ts).
 */
import { CODE_COMPLETION_DEFAULT } from './completion';
import type { CodeCompletion } from './completion';
import type { CompletionLabels, CompletionOptions } from '@extension/review-wasm';
import type {
  CompletionNames,
  CompletionNamesParams,
  CompletionPaths,
  CompletionPathsParams,
} from '@src/projects/api/types.gen';

/** Where an editor stands: a project's file (`project` and its `path`), or anywhere else (none). */
export interface CompletionPlace {
  project?: string;
  path?: string;
}

/** A question of level 2: names that start with `prefix`, at a file of a project (its own declarations left out). */
export interface ProjectNamesQuery {
  project: string;
  path: string;
  /** The start of the word; in CSS with the class's `.` or the id's `#`. */
  prefix: string;
}

/** A question of level 2: the files and folders that continue the path `prefix` typed in a string of file `from`. */
export interface ProjectPathsQuery {
  project: string;
  from: string;
  prefix: string;
}

export type CompletionAnswer =
  /** The setting is Off: nothing was asked. */
  | { kind: 'off' }
  /** Nothing to say: no project, no companion methods, a refusal (a rate limit, an error) — never shown as an error. */
  | { kind: 'no-data' }
  /** What was found, in the companion's order; for paths, the entries' names, a folder's with `/` after it. */
  | { kind: 'names'; names: readonly string[] };

export interface CompletionSource {
  /** The setting's choice it stands for (for reports and tests). */
  readonly id: CodeCompletion;
  /** What the editor module is told at a place (`set_completion`). */
  editorOptions(place: CompletionPlace): CompletionOptions;
  /** Level 2: a project's names for the module's question. */
  projectNames(query: ProjectNamesQuery, signal?: AbortSignal): Promise<CompletionAnswer>;
  /** Level 2: the files and folders that continue a path typed in a string. */
  projectPaths(query: ProjectPathsQuery, signal?: AbortSignal): Promise<CompletionAnswer>;
}

/**
 * What a source may ask the companion: its completion methods, in the contract's shape (the companion's
 * `completion.names`, `completion.paths`; docs: tasks/companion-completion.done.md §0). An implementation rejects a
 * refusal as it gets it — a `CompanionError`, whose `data.retryAfterMs` (`rate-limited`, `server-restarting`) the source
 * reads; the companion's own is src/projects/completions.ts.
 */
export interface ProjectCompletions {
  names(params: CompletionNamesParams, signal?: AbortSignal): Promise<CompletionNames>;
  /** Paths inside strings: only inside the project, never `.git`, a secret or a link out of it. */
  paths(params: CompletionPathsParams, signal?: AbortSignal): Promise<CompletionPaths>;
}

/** What the factory makes a source with. */
export interface CompletionDeps {
  /** The companion's completion methods, where the page has a companion that lists them. */
  project?: ProjectCompletions;
  /** The small grey word beside each kind of candidate, in the page's language. */
  labels?: CompletionLabels;
  /** The clock a wait the companion asked for (`retryAfterMs`) runs on; the test's in tests. */
  now?: () => number;
}

export type CompletionSourceFactory = (choice: CodeCompletion, deps?: CompletionDeps) => CompletionSource;

/** How many names (or entries of a folder) one question asks the companion for (the list shows at most 50 in all). */
export const PROJECT_NAMES_LIMIT = 50;

/** The wait a refusal names (`retryAfterMs` of `rate-limited` or `server-restarting`); 0 for any other. */
const retryAfterOf = (error: unknown): number => {
  const value = (error as { data?: { retryAfterMs?: unknown } } | null)?.data?.retryAfterMs;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
};

const OFF: CompletionAnswer = { kind: 'off' };
const NO_DATA: CompletionAnswer = { kind: 'no-data' };

/** Off: the module is told `off`; nobody is asked anything. */
export const offCompletion: CompletionSource = {
  id: 'off',
  editorOptions: () => ({ level: 'off' }),
  projectNames: () => Promise.resolve(OFF),
  projectPaths: () => Promise.resolve(OFF),
};

/** Words, and a project's names and paths where the page has the companion's methods. */
export const wordsCompletion = (deps: CompletionDeps = {}): CompletionSource => {
  const { project, labels } = deps;
  const now = deps.now ?? Date.now;
  /** Until when the companion asked to be left alone (its rate limit; its server starting again). */
  let quietUntil = 0;
  /** One question to the companion, as data: no data when there is nothing to ask, it was aborted or refused. */
  const ask = async <T>(
    signal: AbortSignal | undefined,
    call: (project: ProjectCompletions) => Promise<T>,
    names: (answer: T) => readonly string[],
  ): Promise<CompletionAnswer> => {
    if (!project || signal?.aborted || now() < quietUntil) return NO_DATA;
    try {
      const answer = await call(project);
      if (signal?.aborted) return NO_DATA;
      return { kind: 'names', names: names(answer) };
    } catch (error) {
      // A rate limit, a lost connection, a refusal: the list simply has none of the project's this time.
      const wait = retryAfterOf(error);
      if (wait) quietUntil = Math.max(quietUntil, now() + wait);
      return NO_DATA;
    }
  };
  return {
    id: 'words',
    editorOptions: place => ({
      level: 'words',
      // Level 2 only at a project's file with something to ask: else the module never asks.
      host: !!(project && place.project && place.path),
      ...(labels && { labels }),
    }),
    projectNames: (query, signal) =>
      ask(
        signal,
        p => p.names({ ...query, limit: PROJECT_NAMES_LIMIT }, signal),
        answer => answer.items.map(item => item.name),
      ),
    projectPaths: (query, signal) =>
      ask(
        signal,
        p => p.paths({ ...query, limit: PROJECT_NAMES_LIMIT }, signal),
        answer => answer.items.map(item => (item.kind === 'dir' ? `${item.name}/` : item.name)),
      ),
  };
};

/** Each choice of the setting and the source it makes. */
const COMPLETION_SOURCES: Record<CodeCompletion, (deps: CompletionDeps) => CompletionSource> = {
  off: () => offCompletion,
  words: deps => wordsCompletion(deps),
  // precise: deps => preciseCompletion(deps),
  //   Members after a dot, signatures, imports, «ghost» text — through language servers (D64, D66: level 3): hidden —
  //   in the setting and here — because a language server needs a project the companion's code server trusts, which
  //   runs the project's own code; the same lock as «Code navigation»'s third way (docs:
  //   tasks/companion-nav-lsp-probe.md). When it is chosen: `'precise'` in `CodeCompletion` and `CODE_COMPLETION`
  //   (./completion.ts), its words in the catalogue `settings`, a level for it in the editor module
  //   (crates/review-view/src/completion.rs), and its source here, behind this same seam.
};

/** The source the setting names; a choice it does not know makes the default's. */
export const completionSource: CompletionSourceFactory = (choice, deps = {}) =>
  (COMPLETION_SOURCES[choice] ?? COMPLETION_SOURCES[CODE_COMPLETION_DEFAULT])(deps);
