/**
 * Whether the person closed the first line of the terminal's help («Press ? or ⌘/ for the terminal's keys»): once per
 * profile, chrome.storage.local, key `terminalToldHelp` — as the sessions' lifetime (../layout/told.ts, step 16);
 * closed on one page, it goes from every open page.
 */
import type { ToldLifetime, ToldLifetimeDeps } from '../layout/told';

/** chrome.storage.local key. */
export const TOLD_HELP_KEY = 'terminalToldHelp';

/** The same contract as the lifetime's line: null until read, then whether it was closed. */
export type ToldHelp = ToldLifetime;

export const toldHelp = ({ area, onChanged, warn = () => undefined }: ToldLifetimeDeps): ToldHelp => {
  let told: boolean | null = null;
  const listeners = new Set<() => void>();
  const set = (next: boolean): void => {
    if (next === told) return;
    told = next;
    for (const listener of [...listeners]) listener();
  };
  // Listened before it is read: a change on the way is not lost.
  onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && TOLD_HELP_KEY in changes) set(changes[TOLD_HELP_KEY]?.newValue === true);
  });
  area.get(TOLD_HELP_KEY).then(
    stored => {
      if (told === null) set(stored[TOLD_HELP_KEY] === true);
    },
    error => warn('read whether the help was told', error),
  );
  return {
    current: () => told,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dismiss() {
      set(true);
      area.set({ [TOLD_HELP_KEY]: true }).catch(error => warn('keep that the help was told', error));
    },
  };
};
