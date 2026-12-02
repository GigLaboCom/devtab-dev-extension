import { defineConfig } from 'vitest/config';

// `growth` counts steps: V8's block counters, started before anything else is compiled (count-steps.mjs). The tests
// do a fixed amount of work (hashes through hundreds of megabytes, a million draws, megabytes of images), and counting
// slows the code, never changes it: the limit only stops a hang — what the tests check is counted, not timed.
export default defineConfig({
  test: { execArgv: ['--import', '@workspace/tools-shared/count-steps'], testTimeout: 120_000 },
});
