/**
 * Where the onboardings' outcomes are kept — seam `OnboardingStore` (AGENTS.md, "Replaceable Behavior": where a choice
 * is stored is the shell's). One key of chrome.storage.local, `onboarding`, an object by onboarding:
 *
 *   { "<id>": { "outcome": "finished" | "skipped", "step": <0-based card>, "card": "<card's id>", "version": "<the
 *     extension's version>", "at": <ms since the epoch> } }
 *
 * Finished (the last card's own button, or a path on it) and skipped (Skip, Escape, a path on an earlier card) are
 * written apart, with the card the person was on and the version that showed it. A record is written when an
 * onboarding ends, never when it starts: one closed in the middle — the tab closed — shows again at the next first
 * visit. Local, not synced: another computer has its own companion to set up. Removing the extension removes it;
 * updating keeps it. The memory store is the tests'.
 */

/** The key in chrome.storage.local (e2e checks read and write it as it is). */
export const ONBOARDING_KEY = 'onboarding';

export type OnboardingOutcome = 'finished' | 'skipped';

export interface OnboardingRecord {
  outcome: OnboardingOutcome;
  /** The card shown when it ended, 0-based. */
  step: number;
  /** That card's id (the cards an onboarding shows may differ by purpose: the index alone could mislead). */
  card?: string;
  /** The extension's version that showed it. */
  version: string;
  /** When it ended, in ms since the epoch. */
  at: number;
}

export type OnboardingRecords = Readonly<Partial<Record<string, OnboardingRecord>>>;

export interface OnboardingStore {
  read(): Promise<OnboardingRecords>;
  /** Writes one onboarding's record; the others stay as they are. */
  write(id: string, record: OnboardingRecord): Promise<void>;
  /** Every later change of the records (this page's and other pages'); returns the undo. */
  subscribe(listener: (records: OnboardingRecords) => void): () => void;
  /** The version a record is written with. */
  version(): string;
}

const OUTCOMES: ReadonlySet<string> = new Set(['finished', 'skipped']);

/** A record as stored, or undefined for anything else (a hand-edited or older value is no record). */
const recordOf = (value: unknown): OnboardingRecord | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const r = value as Record<string, unknown>;
  if (typeof r.outcome !== 'string' || !OUTCOMES.has(r.outcome)) return undefined;
  if (typeof r.step !== 'number' || !Number.isInteger(r.step) || r.step < 0) return undefined;
  return {
    outcome: r.outcome as OnboardingOutcome,
    step: r.step,
    ...(typeof r.card === 'string' && { card: r.card }),
    version: typeof r.version === 'string' ? r.version : '',
    at: typeof r.at === 'number' ? r.at : 0,
  };
};

/** The records of a stored value: each valid one, nothing else. */
export const recordsOf = (value: unknown): OnboardingRecords => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: Record<string, OnboardingRecord> = {};
  for (const [id, raw] of Object.entries(value)) {
    const record = recordOf(raw);
    if (record) out[id] = record;
  }
  return out;
};

export interface ChromeOnboardingDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  onChanged: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
  version: () => string;
}

const chromeDeps = (): ChromeOnboardingDeps => ({
  area: chrome.storage.local,
  onChanged: chrome.storage.onChanged,
  version: () => chrome.runtime.getManifest().version,
});

/** chrome.storage.local, key `onboarding`. */
export const chromeOnboardingStore = (given?: ChromeOnboardingDeps): OnboardingStore => {
  let deps: ChromeOnboardingDeps | undefined = given;
  const d = (): ChromeOnboardingDeps => (deps ??= chromeDeps());
  // Writes one after another, so two onboardings ending at once never lose one another's record.
  let queue: Promise<void> = Promise.resolve();
  const read = async (): Promise<OnboardingRecords> => {
    try {
      return recordsOf((await d().area.get(ONBOARDING_KEY))[ONBOARDING_KEY]);
    } catch {
      return {};
    }
  };
  return {
    read,
    write: (id, record) =>
      (queue = queue.then(async () => {
        const now = await read();
        await d().area.set({ [ONBOARDING_KEY]: { ...now, [id]: record } });
      })).catch(() => undefined),
    subscribe(listener) {
      const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
        if (name === 'local' && ONBOARDING_KEY in changes) listener(recordsOf(changes[ONBOARDING_KEY]!.newValue));
      };
      d().onChanged.addListener(on);
      return () => d().onChanged.removeListener(on);
    },
    version: () => {
      try {
        return d().version();
      } catch {
        return '';
      }
    },
  };
};

/** In memory: the tests', and a page without chrome.storage. */
export const memoryOnboardingStore = (initial: OnboardingRecords = {}, version = '0.0.0-test'): OnboardingStore => {
  let records: OnboardingRecords = { ...initial };
  const listeners = new Set<(records: OnboardingRecords) => void>();
  return {
    read: () => Promise.resolve(records),
    write: (id, record) => {
      records = { ...records, [id]: record };
      for (const listener of [...listeners]) listener(records);
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    version: () => version,
  };
};

let shared: OnboardingStore | undefined;
/** The page's store: chrome.storage.local where there is one, else memory (a test without `chrome`). */
export const pageOnboardingStore = (): OnboardingStore =>
  (shared ??= globalThis.chrome?.storage?.local ? chromeOnboardingStore() : memoryOnboardingStore());
