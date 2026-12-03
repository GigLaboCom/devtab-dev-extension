/**
 * The page's own setting «Code completion» (Settings → Editor, among the general rows; decision D66): whether the
 * editors offer a list of completions while typing — `off`, or `words`, the default: the words of the open texts and
 * the language's keywords in every editor (a project's file, a file outside projects, a scratch, both sides of «Compare
 * code»), and in a project also the project's names through the companion, where it offers them. One key in
 * `chrome.storage.local`, the page's memory where there is none. The choice reaches the editors through seam
 * `CompletionSource` (./completionSource.ts), whose factory makes the source the setting names; nothing else branches
 * on it.
 *
 * The setting is new: no earlier record is read for it.
 */

/** chrome.storage.local key. */
export const CODE_COMPLETION_KEY = 'codeCompletion';

/**
 * What the editors complete from: nothing, or the words of the texts and a project's names.
 *
 * A third way is kept out on purpose (D64, D66: level 3, not built): `precise` — members after a dot, signatures,
 * imports — through language servers, which need a project the companion's code server trusts, so the project's own
 * code runs; the same lock as «Code navigation»'s third way (docs: tasks/companion-nav-lsp-probe.md). When it is chosen:
 * add `'precise'` here and to `CODE_COMPLETION` below (the setting then lists it, with its words in the catalogue
 * `settings`, `editorCompletion.precise`), and its source to `COMPLETION_SOURCES` in ./completionSource.ts —
 * the page around them does not change.
 */
export type CodeCompletion = 'off' | 'words'; // | 'precise' — hidden: language servers run the project's code (D64, D66)

/** The choices, in the order the setting lists them. */
export const CODE_COMPLETION: readonly CodeCompletion[] = [
  'off',
  'words',
  // 'precise', — language servers: hidden (D64, D66, see `CodeCompletion`)
];

/**
 * The default (D66). The setting calls it «Words» while there is no level 2 — return «Words and project names» when
 * level 2 appears (D66, «Умолчания по вопросам части 1–2»; the words are in app/settings/CodeCompletionRow.tsx). The
 * key and the stored value `words` stay as they are: only the words change.
 */
export const CODE_COMPLETION_DEFAULT: CodeCompletion = 'words';

export const isCodeCompletion = (value: unknown): value is CodeCompletion =>
  typeof value === 'string' && (CODE_COMPLETION as readonly string[]).includes(value);

export interface CodeCompletionSetting {
  get(): Promise<CodeCompletion>;
  set(choice: CodeCompletion): Promise<void>;
  /** Each change, from this page or another; the undo. */
  subscribe?(listener: (choice: CodeCompletion) => void): () => void;
}

type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/**
 * Over an area of the extension's storage (or none: the default, nothing kept), and its change event. A value it does
 * not know — a later build's choice, a hand-edited record — reads as the default and is not overwritten for it.
 */
export const storedCodeCompletion = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
  events?: () => StorageEvents | null,
): CodeCompletionSetting => {
  const get = async (): Promise<CodeCompletion> => {
    try {
      const value = (await area()?.get(CODE_COMPLETION_KEY))?.[CODE_COMPLETION_KEY];
      return isCodeCompletion(value) ? value : CODE_COMPLETION_DEFAULT;
    } catch {
      return CODE_COMPLETION_DEFAULT;
    }
  };
  return {
    get,
    async set(choice) {
      if (!isCodeCompletion(choice)) return;
      try {
        await area()?.set({ [CODE_COMPLETION_KEY]: choice });
      } catch {
        // the memory only
      }
    },
    subscribe(listener) {
      const target = events?.();
      if (!target) return () => undefined;
      const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
        if (name === 'local' && CODE_COMPLETION_KEY in changes) void get().then(listener);
      };
      target.addListener(on);
      return () => target.removeListener(on);
    },
  };
};

export const chromeCodeCompletion = (): CodeCompletionSetting =>
  storedCodeCompletion(
    () => (typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null),
    () => (typeof chrome !== 'undefined' && chrome.storage?.onChanged ? chrome.storage.onChanged : null),
  );

/** For the page's life only: tests, and a host without storage. */
export const memoryCodeCompletion = (
  start: CodeCompletion = CODE_COMPLETION_DEFAULT,
): CodeCompletionSetting & { readonly choice: CodeCompletion } => {
  let choice = start;
  const listeners = new Set<(choice: CodeCompletion) => void>();
  return {
    get choice() {
      return choice;
    },
    get: () => Promise.resolve(choice),
    set(next) {
      if (!isCodeCompletion(next)) return Promise.resolve();
      choice = next;
      for (const listener of [...listeners]) listener(next);
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
