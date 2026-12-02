/**
 * The clock the companion's code waits on, apart from ./client.ts: pages take it from here without loading the Native
 * Messaging port, which only the service worker holds (src/background/companion). The tests give their own.
 */

export interface Timers {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export const realTimers: Timers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
};
