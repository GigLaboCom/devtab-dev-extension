import { defineConfig } from 'vitest/config';

// The tests do a fixed amount of work (hashes through hundreds of megabytes, a million draws, megabytes of images): the
// limit only stops a hang, it is not what they check.
export default defineConfig({ test: { testTimeout: 120_000 } });
