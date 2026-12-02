/**
 * Waits for the page to reach a state in turns, not milliseconds. Testing Library's `waitFor` and `findBy…` poll until a
 * deadline on the wall clock: on a slow or loaded machine a page that is right but late misses it, and raising the
 * deadline only hides that. Here each turn lets React finish what it has (`act`) and the promises that were waiting
 * resolve — and, when the test runs on fake timers, moves the test's clock on by `TURN_MS`, so a pause of the page (an
 * autosave's, a fake companion's answer) ends after a known number of turns. With real timers a turn is one task of
 * the event loop (`setTimeout(0)`, at least a millisecond in Node): what the page queued as a task (a message, a fake
 * database's answer, a timer of no delay) has run by the next turn. The check is tried after every turn and fails
 * after `turns` of them: a count, never a deadline — a loaded machine makes each turn slower, not more of them are
 * needed. A test whose page waits on a timer with a delay runs on fake timers.
 */
import { act } from '@testing-library/react';
import { expect, vi } from 'vitest';

/** Enough turns for a click to reach a store through a few promises and come back as a render. */
const TURNS = 50;
/** How far one turn moves a fake clock. */
export const TURN_MS = 10;

/** One turn: React's work and the waiting promises, then the fake clock moved on or one task of the event loop. */
const turn = () =>
  act(async () => {
    if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(TURN_MS);
    else await new Promise(next => setTimeout(next, 0));
  });

export const settle = async <T>(check: () => T | Promise<T>, turns = TURNS): Promise<T> => {
  let failure: unknown;
  for (let done = 0; done <= turns; done++) {
    try {
      return await check();
    } catch (error) {
      failure = error;
    }
    await turn();
  }
  throw failure;
};

/**
 * Lets the page run for `turns` turns with nothing to wait for — before a check that something did not happen ("no
 * request was sent"). A count of turns, as `settle` takes them, instead of a pause on the wall clock.
 */
export const idle = async (turns = TURNS): Promise<void> => {
  for (let done = 0; done < turns; done++) await turn();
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
