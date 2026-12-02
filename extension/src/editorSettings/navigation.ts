/**
 * The page's own setting «Code navigation» (Settings → Editor → In a project; decision D64): how a project's editor
 * finds where a name is declared — `off`, or `byName`, the default: by the name, from the symbol index of the
 * companion's code server. One key in `chrome.storage.local`, the page's memory where there is none. The choice reaches
 * the editor through seam `NavigationSource` (src/projects/navigation.ts), whose factory makes the source the setting
 * names; nothing else branches on it.
 *
 * The setting is new: no earlier record is read for it.
 */

/** chrome.storage.local key. */
export const CODE_NAVIGATION_KEY = 'codeNavigation';

/**
 * How declarations are found: not at all, or by name through the companion's symbol index.
 *
 * A third way is kept out on purpose (D64, the owner: only Off and By name for now, the third hidden with a comment in
 * the code): `precise` — through language servers, which need a project the companion's code server trusts, so the
 * project's own code runs. It waits for the probe (docs: tasks/companion-nav-lsp-probe.md) and the owner's choice
 * among its variants. When it is chosen: add `'precise'` here and to `CODE_NAVIGATION` below (the setting then lists
 * it, with its words in the catalogue `settings`, `codeNavigation.precise`), and its source to
 * `NAVIGATION_SOURCES` in src/projects/navigation.ts — the page around them does not change.
 */
export type CodeNavigation = 'off' | 'byName'; // | 'precise' — hidden until the probe and the owner's choice (D64)

/** The choices, in the order the setting lists them. */
export const CODE_NAVIGATION: readonly CodeNavigation[] = [
  'off',
  'byName',
  // 'precise', — language servers: hidden until the probe and the owner's choice (D64, see `CodeNavigation`)
];

/** The default (D64, the owner: «Method 1 is the default»). */
export const CODE_NAVIGATION_DEFAULT: CodeNavigation = 'byName';

export const isCodeNavigation = (value: unknown): value is CodeNavigation =>
  typeof value === 'string' && (CODE_NAVIGATION as readonly string[]).includes(value);

export interface CodeNavigationSetting {
  get(): Promise<CodeNavigation>;
  set(choice: CodeNavigation): Promise<void>;
  /** Each change, from this page or another; the undo. */
  subscribe?(listener: (choice: CodeNavigation) => void): () => void;
}

type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/**
 * Over an area of the extension's storage (or none: the default, nothing kept), and its change event. A value it does
 * not know — a later build's choice, a hand-edited record — reads as the default and is not overwritten for it.
 */
export const storedCodeNavigation = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
  events?: () => StorageEvents | null,
): CodeNavigationSetting => {
  const get = async (): Promise<CodeNavigation> => {
    try {
      const value = (await area()?.get(CODE_NAVIGATION_KEY))?.[CODE_NAVIGATION_KEY];
      return isCodeNavigation(value) ? value : CODE_NAVIGATION_DEFAULT;
    } catch {
      return CODE_NAVIGATION_DEFAULT;
    }
  };
  return {
    get,
    async set(choice) {
      if (!isCodeNavigation(choice)) return;
      try {
        await area()?.set({ [CODE_NAVIGATION_KEY]: choice });
      } catch {
        // the memory only
      }
    },
    subscribe(listener) {
      const target = events?.();
      if (!target) return () => undefined;
      const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
        if (name === 'local' && CODE_NAVIGATION_KEY in changes) void get().then(listener);
      };
      target.addListener(on);
      return () => target.removeListener(on);
    },
  };
};

export const chromeCodeNavigation = (): CodeNavigationSetting =>
  storedCodeNavigation(
    () => (typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null),
    () => (typeof chrome !== 'undefined' && chrome.storage?.onChanged ? chrome.storage.onChanged : null),
  );

/** For the page's life only: tests, and a host without storage. */
export const memoryCodeNavigation = (
  start: CodeNavigation = CODE_NAVIGATION_DEFAULT,
): CodeNavigationSetting & { readonly choice: CodeNavigation } => {
  let choice = start;
  const listeners = new Set<(choice: CodeNavigation) => void>();
  return {
    get choice() {
      return choice;
    },
    get: () => Promise.resolve(choice),
    set(next) {
      if (!isCodeNavigation(next)) return Promise.resolve();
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
