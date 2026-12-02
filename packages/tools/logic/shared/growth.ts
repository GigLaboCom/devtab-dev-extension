/**
 * A test of an algorithm's shape, counted — never timed. A test that times a large input, or the ratio of two timed
 * runs, answers "was the machine fast enough": it fails on a slower or a loaded machine, and a timeout raised to make
 * it pass only hides that. `growth` answers "how much more work does one run on an input `factor` times larger do than
 * runs on `factor` small inputs of the same total size": about 1 for linear work, about `factor` for quadratic work —
 * the same number on every machine, free or loaded, every time.
 *
 * The work of a run is the sum of three counts, none of them a clock:
 *
 * - **Steps:** one execution of a JavaScript function or of a block inside one (a loop's body, a branch), as V8 counts
 *   them for precise coverage (`Profiler.takePreciseCoverage` with call counts and block detail, through
 *   `node:inspector`). The count covers all JavaScript the run executes — the code under test and the libraries it
 *   calls (markdown-it, jsdom's parser). V8 adds the block counters when it compiles a function, so counting starts
 *   before anything else runs: the package's `vitest.config.ts` preloads count-steps.mjs (`test.execArgv`), and
 *   `growth` refuses to count without it.
 * - **Characters a regular expression ran over.** V8 counts no steps inside a match, so during a counted run every
 *   match goes through `RegExp.prototype.exec` (`test`, `match`, `matchAll`, `replace`, `search` and `split` all call
 *   it once it is not the built-in one) and adds what it covered: from where it started to the end of the match, or to
 *   the end of the text when it found nothing (one character for a sticky attempt that failed — `split` tries each
 *   position). That is the cost of a match only when the expression cannot backtrack more than linearly, so **each
 *   regular expression that ran over a text growing with the input** (its longest text in the large run longer than in
 *   the small runs) is checked statically by recheck (`checkSync`, its pure JavaScript build in a worker thread: an
 *   automaton analysis, or for back-references a fuzzer with a fixed seed and limits counted in characters — every
 *   time limit is off, so the answer is the same on every machine). A polynomial or exponential expression, or one
 *   recheck cannot judge, fails the run with its attack string. A run on a slice of fixed length is bounded whatever
 *   the expression is, and is not checked.
 * - **Characters a built-in search scanned:** `String.prototype.indexOf`, `lastIndexOf` and `includes` (from where the
 *   search started to the find, or to the end) and `atob` (its whole input) — a search repeated from every position is
 *   the classic hidden quadratic loop.
 *
 * - **Equal amounts of input** are compared: `factor` different small inputs, each run once, against the large input
 *   run once. Every input is built, and the code warmed up (lazy initialisation runs once), before any counting.
 * - **What it cannot see:** other built-in calls (`JSON.parse`, a native sort's own loop, `TextDecoder`) count as one
 *   step, however long they work. So a run must take at least one counted unit of work per unit of its input
 *   (`size × factor` for the large one), or `growth` throws: a test whose work happens where nothing is counted would
 *   otherwise pass whatever that work does (`MIN_STEPS_PER_UNIT` below).
 *
 * With `factor` 8, linear work measures about 1 (less: the small runs repeat each call's fixed cost), n log n about
 * 1.2–1.5, quadratic work about 8: `toBeLessThan(GROWTH_BOUND)` (3) sits between them. Choose a size at which the work,
 * not the call's fixed cost, dominates. Node only (the unit tests run there); not for a page.
 */
import { checkSync } from 'recheck';
import type { Session } from 'node:inspector';
import type { Diagnostics } from 'recheck';

/** Between linear (about 1) and quadratic (about `factor`, 8 by default) growth. */
export const GROWTH_BOUND = 3;

/**
 * The fewest counted units of work (steps and characters, above) per unit of input a measured run may take. Below it
 * the work is somewhere nothing is counted, and a ratio would say nothing about it.
 */
export const MIN_STEPS_PER_UNIT = 1;

export interface GrowthOptions {
  /** How much larger the large input is; 8 by default. */
  factor?: number;
  /**
   * The units of input in `make(n)` when they are not `n`: the large run must take at least
   * `units(size × factor) × MIN_STEPS_PER_UNIT` units of work. `() => 0` for work that by design reads only part of
   * its input.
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
 * messages among them) and this file (the sum below, the meters) are left out, so counting does not count itself.
 */
const takeSteps = (): number => {
  let steps = 0;
  for (const script of post<Coverage>('Profiler.takePreciseCoverage').result) {
    if (script.url.startsWith('node:') || script.url === import.meta.url) continue;
    for (const fn of script.functions) for (const range of fn.ranges) steps += range.count;
  }
  return steps;
};

/** The JavaScript steps `work` takes (see the module's comment): steps only, no meters. */
export const countSteps = (work: () => void): number => {
  takeSteps();
  work();
  return takeSteps();
};

/** A regular expression that ran during a counted run, and the longest text it ran over. */
interface Ran {
  source: string;
  flags: string;
  longest: number;
}

interface Work {
  steps: number;
  /** Characters covered by regular expressions and built-in searches. */
  characters: number;
  /** By `/source/flags`. */
  regexps: Map<string, Ran>;
}

const clamp = (at: unknown, length: number, otherwise: number): number => {
  const n = at === undefined ? otherwise : Math.trunc(Number(at)) || 0;
  return Math.min(Math.max(n, 0), length);
};

/** Runs `work` with the meters of the module's comment in place, and counts its steps. */
const measure = (work: () => void): Work => {
  const counted: Work = { steps: 0, characters: 0, regexps: new Map() };
  const exec = RegExp.prototype.exec;
  const { indexOf, lastIndexOf, includes } = String.prototype;
  const decode = globalThis.atob;
  RegExp.prototype.exec = function (this: RegExp, input: string) {
    const text = String(input);
    const moving = this.global || this.sticky;
    const start = moving ? Math.min(this.lastIndex, text.length) : 0;
    const match = exec.call(this, text);
    counted.characters += match
      ? Math.max(match.index + match[0].length - start, 1)
      : this.sticky
        ? 1
        : text.length - start;
    const key = `/${this.source}/${this.flags}`;
    const ran = counted.regexps.get(key);
    if (ran) ran.longest = Math.max(ran.longest, text.length);
    else counted.regexps.set(key, { source: this.source, flags: this.flags, longest: text.length });
    return match;
  };
  String.prototype.indexOf = function (this: string, search: string, position?: number) {
    const text = String(this);
    const start = clamp(position, text.length, 0);
    const found = indexOf.call(text, search, position);
    counted.characters += Math.max(found < 0 ? text.length - start : found - start + String(search).length, 1);
    return found;
  };
  String.prototype.lastIndexOf = function (this: string, search: string, position?: number) {
    const text = String(this);
    const start = clamp(position, text.length, text.length);
    const found = lastIndexOf.call(text, search, position);
    counted.characters += Math.max(found < 0 ? start : start - found + String(search).length, 1);
    return found;
  };
  String.prototype.includes = function (this: string, search: string, position?: number) {
    const text = String(this);
    const start = clamp(position, text.length, 0);
    const found = indexOf.call(text, search, start);
    counted.characters += Math.max(found < 0 ? text.length - start : found - start + String(search).length, 1);
    return includes.call(text, search, position);
  };
  if (decode)
    globalThis.atob = (data: string): string => {
      counted.characters += Math.max(String(data).length, 1);
      return decode(data);
    };
  try {
    takeSteps();
    work();
    counted.steps = takeSteps();
  } finally {
    RegExp.prototype.exec = exec;
    Object.assign(String.prototype, { indexOf, lastIndexOf, includes });
    if (decode) globalThis.atob = decode;
  }
  return counted;
};

/**
 * The work of `work` as `growth` counts it — its steps and the characters its regular expressions and built-in
 * searches cover — for a bound that must not grow with the input ("a long text is refused by its length, at once": a
 * few hundred units for 300,000 characters, none per character). One count says nothing of a shape, so no expression
 * is judged here.
 */
export const countWork = (work: () => void): number => {
  const counted = measure(work);
  return counted.steps + counted.characters;
};

/**
 * recheck's parameters: every time limit off (`null`; a negative recall timeout skips the recall, which runs the
 * attack), so the answer never depends on the machine. The automaton analysis is exact and quick when its size limits
 * are lifted (by default a bounded repetition such as `{0,256}` sends the expression to the fuzzer, which takes minutes
 * on it); recheck counts a bounded repetition as a constant amount of work at each position — linear in the text.
 * Back-references the automaton cannot read: those go to the fuzzer, with its seed fixed and its other limits counted
 * in characters.
 */
const TIMELESS = {
  timeout: null,
  attackTimeout: null,
  incubationTimeout: null,
  seedingTimeout: null,
  recallTimeout: -1,
};
const AUTOMATON = {
  ...TIMELESS,
  checker: 'automaton',
  maxRepeatCount: 1_000_000,
  maxNFASize: 100_000_000,
  maxPatternSize: 1_000_000,
} as const;
const FUZZ = { ...TIMELESS, checker: 'fuzz', randomSeed: 0 } as const;

const judged = new Map<string, Diagnostics>();

/**
 * recheck's diagnosis of one expression, once per process. Sticky is dropped (an attempt at each position is the
 * unanchored search, which recheck judges), as are `g` and `d`, which change no match.
 */
const judge = (source: string, flags: string): Diagnostics => {
  const checked = flags.replace(/[gyd]/g, '');
  const key = `/${source}/${checked}`;
  let diagnosis = judged.get(key);
  if (!diagnosis) {
    // recheck's pure JavaScript build, in a worker thread of its own (synckit waits for it): the step counters of this
    // thread would slow the analysis about five times. Its native and Java builds are not installed.
    process.env['RECHECK_SYNC_BACKEND'] = 'synckit';
    process.env['RECHECK_BACKEND'] = 'pure';
    diagnosis = checkSync(source, checked, AUTOMATON);
    if (diagnosis.status === 'unknown' && diagnosis.error.kind === 'unsupported')
      diagnosis = checkSync(source, checked, FUZZ);
    judged.set(key, diagnosis);
  }
  return diagnosis;
};

/**
 * recheck's verdict on one regular expression, for code whose only work on a long text is that expression (a test
 * that cannot count steps — a component's, in jsdom): `safe` (linear, or a bounded amount of work at each position),
 * `vulnerable` with its attack, or `unknown`. The same analysis `growth` runs, with every time limit off.
 */
export const judgeRegExp = (pattern: RegExp): Diagnostics => judge(pattern.source, pattern.flags);

/** Throws for a regular expression that ran over a growing text and is not linear (see the module's comment). */
const requireLinear = (small: Work, large: Work): void => {
  for (const [key, ran] of large.regexps) {
    if (ran.longest <= (small.regexps.get(key)?.longest ?? 0)) continue;
    const diagnosis = judge(ran.source, ran.flags);
    if (diagnosis.status === 'safe') continue;
    if (diagnosis.status === 'vulnerable')
      throw new Error(
        `growth: ${key} runs over a text that grows with the input, and recheck finds it ${diagnosis.complexity.summary}` +
          ` — attack ${JSON.stringify(diagnosis.attack.pattern)}`,
      );
    const { error } = diagnosis;
    throw new Error(
      `growth: ${key} runs over a text that grows with the input, and recheck cannot tell whether it is linear ` +
        `(${error.kind}${'message' in error ? `: ${error.message}` : ''})`,
    );
  }
};

/**
 * The work of `run` on `make(size × factor)` over its work on `factor` inputs `make(size)` — see the module's comment.
 * Every input is built before any counting.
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
  const small = measure(() => {
    for (const input of smalls) run(input);
  });
  const big = measure(() => run(large));
  const least = units(size * factor) * MIN_STEPS_PER_UNIT;
  if (big.steps + big.characters < least)
    throw new Error(
      `growth: the large run took ${big.steps} counted steps and ${big.characters} counted characters for ` +
        `${least / MIN_STEPS_PER_UNIT} units of input — its work is in built-in calls nothing counts, so counting cannot ` +
        'measure it',
    );
  requireLinear(small, big);
  return (big.steps + big.characters) / Math.max(small.steps + small.characters, 1);
};
