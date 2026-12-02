/**
 * Waits for the page to reach a state in turns, not milliseconds. Testing Library's `waitFor` and `findBy…` poll until a
 * deadline on the wall clock: on a slow or loaded machine a page that is right but late misses it, and raising the
 * deadline only hides that. Here each turn lets React finish what it has (`act`) and the promises that were waiting
 * resolve — and, when the test runs on fake timers, moves the test's clock on by `TURN_MS`, so a pause of the page (an
 * autosave's, a fake companion's answer) ends after a known number of turns. The check is tried after every turn and
 * fails after `turns` of them: a count, the same on every machine. A test whose page waits on a real timer runs on
 * fake timers; with real ones a timer would end after a number of turns that depends on the machine.
 */
import { act } from '@testing-library/react';
import { expect, vi } from 'vitest';

/** Enough turns for a click to reach a store through a few promises and come back as a render. */
const TURNS = 50;
/** How far one turn moves a fake clock. */
export const TURN_MS = 10;

export const settle = async <T>(check: () => T | Promise<T>, turns = TURNS): Promise<T> => {
  let failure: unknown;
  for (let turn = 0; turn <= turns; turn++) {
    try {
      return await check();
    } catch (error) {
      failure = error;
    }
    await act(async () => {
      if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(TURN_MS);
      else await Promise.resolve();
    });
  }
  throw failure;
};

/** A promise of the page's code (a fake companion's answer) awaited in the same turns: its pauses end on the test's clock. */
export const resolved = async <T>(promise: Promise<T>, turns = TURNS): Promise<T> => {
  let done = false;
  void promise.then(
    () => (done = true),
    () => (done = true),
  );
  await settle(() => expect(done).toBe(true), turns);
  return promise;
};
