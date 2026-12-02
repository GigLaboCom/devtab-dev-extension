/**
 * Preloaded into a test process (`node --import`, through the package's `vitest.config.ts`) before any other code
 * runs: starts V8's precise coverage with call counts and block detail, so every function compiled from here on counts
 * the executions of its blocks — the steps `growth` (growth.ts) compares. V8 adds the counters when it compiles a
 * function: a function compiled before this module (the jsdom environment's parser, a library's first call) would
 * count its calls only, never its loops. Nothing is written anywhere; the counters live as long as the process.
 */
import { Session } from 'node:inspector';

const session = new Session();
session.connect();
session.post('Profiler.enable');
session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
globalThis[Symbol.for('devtab.countSteps')] = session;
