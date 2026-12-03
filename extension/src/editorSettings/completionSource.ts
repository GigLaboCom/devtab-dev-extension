/**
 * Seam `CompletionSource` (decision D66; AGENTS.md, "Replaceable Behavior"; docs: research/code-navigation.md,
 * «Автодополнение»): what the editors complete from. Which source stands behind it is the page's setting «Code
 * completion» (./completion.ts); `completionSource`, the factory below, is the one place that maps the setting to a
 * source — a place with an editor receives the source and never branches on the choice.
 *
 *   off    nothing: the editor module is told `off` — no list, nothing computed, no question to anyone
 *   words  the default: level 1 in the editor module itself (the words of the open texts, the language's keywords) in
 *          every editor; level 2 — a project's names through the companion — only at a project's file, and only where
 *          the page has the companion's completion methods (`deps.project`). Until the companion lists them (docs:
 *          tasks/companion-completion.md) nothing provides them, so the module is never told to ask: level 1 alone
 *
 * What the module completes and how is the editor's own (crates/review-view/src/completion.rs): the source says it as
 * data (`editorOptions`) with the words of the list in the page's language. Level 2 travels back through the module's
 * question (`completion-request`, after a pause in the typing; a stale one is cancelled): the page answers it with
 * `projectNames`, which never throws and asks nothing once its request is aborted. A third source is kept out on
 * purpose — see `COMPLETION_SOURCES`. All sources pass the same suite (./completionSource.test.ts).
 */
import { CODE_COMPLETION_DEFAULT } from './completion';
import type { CodeCompletion } from './completion';
import type { CompletionLabels, CompletionOptions } from '@extension/review-wasm';

/** Where an editor stands: a project's file (`project` and its `path`), or anywhere else (none). */
export interface CompletionPlace {
  project?: string;
  path?: string;
}

/** A question of level 2: names that start with `prefix`, at a file of a project. */
export interface ProjectNamesQuery {
  project: string;
  path: string;
  prefix: string;
}

export type CompletionAnswer =
  /** The setting is Off: nothing was asked. */
  | { kind: 'off' }
  /** Nothing to say: no project, no companion methods, a refusal (a rate limit, an error) — never shown as an error. */
  | { kind: 'no-data' }
  /** What was found, in the companion's order. */
  | { kind: 'names'; names: readonly string[] };

export interface CompletionSource {
  /** The setting's choice it stands for (for reports and tests). */
  readonly id: CodeCompletion;
  /** What the editor module is told at a place (`set_completion`). */
  editorOptions(place: CompletionPlace): CompletionOptions;
  /** Level 2: a project's names for the module's question. */
  projectNames(query: ProjectNamesQuery, signal?: AbortSignal): Promise<CompletionAnswer>;
}

/**
 * What a source may ask the companion: its completion methods. A DRAFT — the shape follows the methods the companion's
 * task proposes (docs: tasks/companion-completion.md, «Методы контракта»: `completion.names`, `completion.paths`) and
 * stands in until the companion's contract has them; the task that builds level 2 adapts it to the generated types
 * (`completion.done.md` of the companion names the final form) and wires it into `CompletionDeps`.
 */
export interface ProjectCompletions {
  names(
    query: { project: string; prefix: string; path: string; limit: number },
    signal?: AbortSignal,
  ): Promise<{
    items: readonly { name: string; kind: string; container?: string; path?: string }[];
    complete: boolean;
  }>;
  /** Paths inside strings (level 2, the second half): only inside the project, nothing hidden or secret. */
  paths(
    query: { project: string; from: string; prefix: string; limit: number },
    signal?: AbortSignal,
  ): Promise<{ items: readonly { name: string; kind: 'file' | 'dir' }[] }>;
}

/** What the factory makes a source with. */
export interface CompletionDeps {
  /** The companion's completion methods, where the page has a companion that lists them. */
  project?: ProjectCompletions;
  /** The small grey word beside each kind of candidate, in the page's language. */
  labels?: CompletionLabels;
}

export type CompletionSourceFactory = (choice: CodeCompletion, deps?: CompletionDeps) => CompletionSource;

/** How many names one question asks the companion for (the list shows at most 50 in all). */
export const PROJECT_NAMES_LIMIT = 50;

const OFF: CompletionAnswer = { kind: 'off' };
const NO_DATA: CompletionAnswer = { kind: 'no-data' };

/** Off: the module is told `off`; nobody is asked anything. */
export const offCompletion: CompletionSource = {
  id: 'off',
  editorOptions: () => ({ level: 'off' }),
  projectNames: () => Promise.resolve(OFF),
};

/** Words, and a project's names where the page has the companion's methods. */
export const wordsCompletion = (deps: CompletionDeps = {}): CompletionSource => {
  const { project, labels } = deps;
  return {
    id: 'words',
    editorOptions: place => ({
      level: 'words',
      // Level 2 only where there is a project and something to ask: else the module never asks.
      host: !!(project && place.project),
      ...(labels && { labels }),
    }),
    async projectNames(query, signal) {
      if (!project || signal?.aborted) return NO_DATA;
      try {
        const answer = await project.names({ ...query, limit: PROJECT_NAMES_LIMIT }, signal);
        if (signal?.aborted) return NO_DATA;
        return { kind: 'names', names: answer.items.map(item => item.name) };
      } catch {
        // A rate limit, a lost connection, a refusal: the list simply has no project names this time.
        return NO_DATA;
      }
    },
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
