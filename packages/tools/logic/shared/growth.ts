/**
 * A test of an algorithm's shape, counted in steps — never in milliseconds. A test that times a large input, or the
 * ratio of two timed runs, answers "was the machine fast enough": it fails on a slower or a loaded machine, and a
 * timeout raised to make it pass only hides that. `growth` answers "how much more work does one run on an input
 * `factor` times larger do than runs on `factor` small inputs of the same total size": about 1 for linear work, about
 * `factor` for quadratic work — the same number on every machine, free or loaded, every time.
 *
 * - **A step** is one execution of a JavaScript function or of a block inside one (a loop's body, a branch), as V8
 *   counts them for precise coverage (`Profiler.takePreciseCoverage` with call counts and block detail, through
 *   `node:inspector`). The count covers all JavaScript the run executes — the code under test and the libraries it
 *   calls (markdown-it, jsdom's parser) — and nothing else: no timer, no load, no collector's pause changes it. V8 adds
 *   the block counters when it compiles a function, so counting starts before anything else runs: the package's
 *   `vitest.config.ts` preloads count-steps.mjs (`test.execArgv`), and `growth` refuses to count without it.
 * - **Equal amounts of input** are compared: `factor` different small inputs, each run once, against the large input
 *   run once. Every input is built, and the code warmed up (lazy initialisation runs once), before any counting.
 * - **What it cannot see:** work done inside one built-in call — a regular expression's match, `indexOf`, `JSON.parse`,
 *   a native sort's own loop — counts as one step, however long it scans. So a run must take at least one counted step
 *   per unit of its input (`size × factor` for the large one), or `growth` throws: a test whose work happens in a
 *   regular expression would otherwise pass whatever the regular expression does. Such work needs a test of its own
 *   kind (`MIN_STEPS_PER_UNIT` below).
 *
 * With `factor` 8, linear work measures about 1 (less: the small runs repeat each call's fixed cost), n log n about
 * 1.2–1.5, quadratic work about 8: `toBeLessThan(GROWTH_BOUND)` (3) sits between them. Choose a size at which the work,
 * not the call's fixed cost, dominates. Node only (the unit tests run there); not for a page.
 */
import type { Session } from 'node:inspector';

/** Between linear (about 1) and quadratic (about `factor`, 8 by default) growth. */
export const GROWTH_BOUND = 3;

/**
 * The fewest counted steps per unit of input a measured run may take. Below it the work is not in counted code (a
 * regular expression, a built-in scan), and a ratio of step counts would say nothing about it.
 */
export const MIN_STEPS_PER_UNIT = 1;

export interface GrowthOptions {
  /** How much larger the large input is; 8 by default. */
  factor?: number;
  /**
   * The units of input in `make(n)` when they are not `n`: the large run must take at least
   * `units(size × factor) × MIN_STEPS_PER_UNIT` steps. `() => 0` for work that by design reads only part of its input.
   */
  units?: (size: number) => number;
}

interface CoverageRange {
  count: number;
}
interface Coverage {
  result: Array<{ url: string; functions: Array<{ ranges: CoverageRange[] }> }>;
}

/** The session count-steps.mjs opened before anything else was compiled; without it no loop would be counted. */
const session = (): Session => {
  const opened = (globalThis as Record<symbol, Session | undefined>)[Symbol.for('devtab.countSteps')];
  if (!opened)
    throw new Error(
      "growth counts steps only in a process started with `--import @workspace/tools-shared/count-steps` (the package's " +
        'vitest.config.ts: `test.execArgv`)',
    );
  return opened;
};

/** Posts one inspector command; on a session of this thread the answer arrives before `post` returns. */
const post = <T>(method: string): T => {
  let answered = false;
  let result: T | undefined;
  let failure: Error | null = null;
  session().post(method, (error, value) => {
    answered = true;
    failure = error;
    result = value as T;
  });
  if (!answered) throw new Error(`growth: the inspector did not answer ${method} at once`);
  if (failure) throw failure;
  return result as T;
};

/**
 * The steps counted since the last call: taking the coverage resets V8's counters. Node's own modules (the inspector's
 * messages among them) and this file (the sum below) are left out, so counting does not count itself.
 */
const takeSteps = (): number => {
  let steps = 0;
  for (const script of post<Coverage>('Profiler.takePreciseCoverage').result) {
    if (script.url.startsWith('node:') || script.url === import.meta.url) continue;
    for (const fn of script.functions) for (const range of fn.ranges) steps += range.count;
  }
  return steps;
};

/** The JavaScript steps `work` takes (see the module's comment). */
export const countSteps = (work: () => void): number => {
  takeSteps();
  work();
  return takeSteps();
};

/**
 * The steps of `run` on `make(size × factor)` over its steps on `factor` inputs `make(size)` — see the module's
 * comment. Every input is built before any counting.
 */
export const growth = <T>(
  run: (input: T) => unknown,
  make: (size: number) => T,
  size: number,
  { factor = 8, units = n => n }: GrowthOptions = {},
): number => {
  const smalls = Array.from({ length: factor }, () => make(size));
  const large = make(size * factor);
  // Lazy initialisation (a parser built on first use) is not the input's work.
  run(smalls[0]!);
  const small = countSteps(() => {
    for (const input of smalls) run(input);
  });
  const big = countSteps(() => run(large));
  const least = units(size * factor) * MIN_STEPS_PER_UNIT;
  if (big < least)
    throw new Error(
      `growth: the large run took ${big} counted steps for ${least / MIN_STEPS_PER_UNIT} units of input — its work is ` +
        'not in counted JavaScript (a regular expression, a built-in scan), so counting steps cannot measure it',
    );
  return big / Math.max(small, 1);
};
