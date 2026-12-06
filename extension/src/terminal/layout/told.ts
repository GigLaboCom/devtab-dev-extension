/**
 * Whether the person closed the line that says how long the terminal's sessions live (they run in the companion: a
 * closed tab leaves them running, the companion's stop ends them). Once per profile: chrome.storage.local, key
 * `terminalToldLifetime`; closed on one page, it goes from every open page.
 */

/** chrome.storage.local key. */
export const TOLD_LIFETIME_KEY = 'terminalToldLifetime';

export interface ToldLifetime {
  /** Null until it is read. */
  current(): boolean | null;
  subscribe(listener: () => void): () => void;
  /** The person closed the line. */
  dismiss(): void;
}

export interface ToldLifetimeDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  onChanged: Pick<chrome.storage.StorageChangedEvent, 'addListener'>;
  warn?: (what: string, error: unknown) => void;
}

export const toldLifetime = ({ area, onChanged, warn = () => undefined }: ToldLifetimeDeps): ToldLifetime => {
  let told: boolean | null = null;
  const listeners = new Set<() => void>();
  const set = (next: boolean): void => {
    if (next === told) return;
    told = next;
    for (const listener of [...listeners]) listener();
  };
  // Listened before it is read: a change on the way is not lost.
  onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && TOLD_LIFETIME_KEY in changes) set(changes[TOLD_LIFETIME_KEY]?.newValue === true);
  });
  area.get(TOLD_LIFETIME_KEY).then(
    stored => {
      if (told === null) set(stored[TOLD_LIFETIME_KEY] === true);
    },
    error => warn('read whether the lifetime was told', error),
  );
  return {
    current: () => told,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dismiss() {
      set(true);
      area.set({ [TOLD_LIFETIME_KEY]: true }).catch(error => warn('keep that the lifetime was told', error));
    },
  };
};
