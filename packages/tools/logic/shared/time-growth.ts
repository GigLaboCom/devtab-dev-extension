/**
 * The one test of shape that still reads a clock, kept only for work `growth` (growth.ts) cannot count: work done
 * inside one built-in call — a regular expression's match over the whole input, `indexOf`, `atob`. V8 counts no steps
 * inside them, so a ratio of step counts would pass whatever they do; `growth` refuses such a run, and the test says
 * so by calling this instead.
 *
 * It is a ratio, never milliseconds: `factor` different small inputs, each run once, against the large input run once,
 * timed in alternation round after round, the fastest of `rounds` kept for each — a busy machine stretches both sides
 * alike. It still depends on the machine more than a count does (a burst of load on one side only), so it is the
 * exception: a test that can be counted uses `growth`, and no test bounds milliseconds or raises a timeout to pass.
 * Pure: no DOM, no Node API.
 */
import { GROWTH_BOUND } from './growth';

export { GROWTH_BOUND };

export interface TimeGrowthOptions {
  /** How much larger the large input is; 8 by default. */
  factor?: number;
  /** How many alternating rounds; the fastest of each side is kept. 5 by default. */
  rounds?: number;
}

/**
 * The time of `run` on `make(size × factor)` over its time on `factor` inputs `make(size)`: about 1 for linear work,
 * about `factor` for quadratic. Every input is built before any timing.
 */
export const timeGrowth = <T>(
  run: (input: T) => unknown,
  make: (size: number) => T,
  size: number,
  { factor = 8, rounds = 5 }: TimeGrowthOptions = {},
): number => {
  const smalls = Array.from({ length: factor }, () => make(size));
  const large = make(size * factor);
  // Warm-up: the first runs compile the code.
  run(smalls[0]!);
  run(large);
  let bestSmall = Infinity;
  let bestLarge = Infinity;
  for (let round = 0; round < rounds; round++) {
    let started = performance.now();
    for (const small of smalls) run(small);
    bestSmall = Math.min(bestSmall, performance.now() - started);
    started = performance.now();
    run(large);
    bestLarge = Math.min(bestLarge, performance.now() - started);
  }
  return bestLarge / Math.max(bestSmall, 0.001);
};
