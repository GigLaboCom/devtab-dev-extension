/**
 * Seam `ProjectMarks` — the marks the person chose (./projectMark.ts): a project's colour, its letter or both, kept for
 * the Chrome profile. The default keeps them in chrome.storage.local, one key per project, `projects.mark.<id>`:
 * `{ version: 1, colour?, letter? }` — only the parts chosen; no key is the mark the project gives itself. Nothing of
 * the project's name, path or address, nothing in chrome.storage.sync. A change made on any page reaches every page and
 * the service worker through chrome.storage.onChanged (`watch`): a mark has no message or event of its own. The key
 * goes with the project's other records (./projectRecords.ts). The next implementation — the companion keeping them,
 * one for every profile — is another of this interface.
 *
 * Never rejects: what cannot be read is no choice, what cannot be written is not. No DOM and no React: the service
 * worker may read it.
 */
import { PROJECT_MARK_VERSION, chosenProjectMark } from './projectMark';
import type { ChosenProjectMark } from './projectMark';

export { PROJECT_MARK_VERSION } from './projectMark';

/** chrome.storage.local prefix of a project's chosen mark, followed by the project's id. */
export const PROJECT_MARK_PREFIX = 'projects.mark.';

export interface ProjectMarks {
  /** The project's chosen mark; null: none (or not readable). */
  get(id: string): Promise<ChosenProjectMark | null>;
  /** The chosen marks of these projects; a project with none is not in the answer. */
  getMany(ids: readonly string[]): Promise<ReadonlyMap<string, ChosenProjectMark>>;
  /** Keeps the choice — whole, its parts checked; nothing chosen removes it. */
  set(id: string, chosen: ChosenProjectMark): Promise<void>;
  /** Calls `listener` with the project and its choice (null: removed) whenever one changes on any page; the undo. */
  watch(listener: (id: string, chosen: ChosenProjectMark | null) => void): () => void;
}

const PROJECT_ID = /^p_[a-z0-9]{1,32}$/;

/** The choice as it is kept: its good parts, or null when none is left. */
const keptOf = (chosen: ChosenProjectMark): ChosenProjectMark | null =>
  chosenProjectMark({ version: PROJECT_MARK_VERSION, colour: chosen.colour, letter: chosen.letter });

export interface ProjectMarksDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'>;
  onChanged?: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
}

export const storedProjectMarks = (deps: () => ProjectMarksDeps | null): ProjectMarks => {
  // One write at a time: two choices of the same page never land in the other order.
  let queue: Promise<unknown> = Promise.resolve();
  const getMany = async (ids: readonly string[]): Promise<ReadonlyMap<string, ChosenProjectMark>> => {
    const found = deps();
    const wanted = ids.filter(id => PROJECT_ID.test(id));
    if (!found || wanted.length === 0) return new Map();
    try {
      const rows = await found.area.get(wanted.map(id => PROJECT_MARK_PREFIX + id));
      const out = new Map<string, ChosenProjectMark>();
      for (const id of wanted) {
        const chosen = chosenProjectMark(rows[PROJECT_MARK_PREFIX + id]);
        if (chosen) out.set(id, chosen);
      }
      return out;
    } catch {
      return new Map();
    }
  };
  return {
    get: async id => (await getMany([id])).get(id) ?? null,
    getMany,
    set(id, chosen) {
      const next = queue.then(async () => {
        const found = deps();
        if (!found || !PROJECT_ID.test(id)) return;
        const kept = keptOf(chosen);
        const key = PROJECT_MARK_PREFIX + id;
        if (kept) await found.area.set({ [key]: { version: PROJECT_MARK_VERSION, ...kept } });
        else await found.area.remove(key);
      });
      queue = next.catch(() => undefined);
      return next.catch(() => undefined);
    },
    watch(listener) {
      const found = deps();
      if (!found?.onChanged) return () => undefined;
      const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area?: string): void => {
        if (area !== undefined && area !== 'local') return;
        for (const [key, change] of Object.entries(changes)) {
          if (!key.startsWith(PROJECT_MARK_PREFIX)) continue;
          const id = key.slice(PROJECT_MARK_PREFIX.length);
          if (PROJECT_ID.test(id)) listener(id, chosenProjectMark(change.newValue));
        }
      };
      found.onChanged.addListener(onChanged);
      return () => found.onChanged?.removeListener(onChanged);
    },
  };
};

/** For the page's life only: a host without storage, and tests. */
export const memoryProjectMarks = (
  start: Iterable<readonly [string, ChosenProjectMark]> = [],
): ProjectMarks & { kept: Map<string, ChosenProjectMark> } => {
  const listeners = new Set<(id: string, chosen: ChosenProjectMark | null) => void>();
  const kept = new Map<string, ChosenProjectMark>();
  for (const [id, chosen] of start) {
    const good = PROJECT_ID.test(id) ? keptOf(chosen) : null;
    if (good) kept.set(id, good);
  }
  return {
    kept,
    get: id => Promise.resolve(kept.get(id) ?? null),
    getMany: ids => Promise.resolve(new Map(ids.flatMap(id => (kept.has(id) ? [[id, kept.get(id)!] as const] : [])))),
    set(id, chosen) {
      if (!PROJECT_ID.test(id)) return Promise.resolve();
      const good = keptOf(chosen);
      if (good) kept.set(id, good);
      else if (!kept.delete(id)) return Promise.resolve();
      for (const listener of listeners) listener(id, good);
      return Promise.resolve();
    },
    watch(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};

const chromeDeps = (): ProjectMarksDeps | null =>
  typeof chrome !== 'undefined' && chrome.storage?.local
    ? { area: chrome.storage.local, onChanged: chrome.storage.onChanged }
    : null;

/**
 * chrome.storage.local of the page, when there is one; without it, the page's memory — the editor of the mark then
 * still shows what was chosen until the page goes.
 */
export const chromeProjectMarks = (): ProjectMarks => {
  const stored = storedProjectMarks(chromeDeps);
  const memory = memoryProjectMarks();
  const now = (): ProjectMarks => (chromeDeps() ? stored : memory);
  return {
    get: id => now().get(id),
    getMany: ids => now().getMany(ids),
    set: (id, chosen) => now().set(id, chosen),
    watch: listener => now().watch(listener),
  };
};
