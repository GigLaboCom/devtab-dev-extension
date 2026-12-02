import { defineConfig } from 'vitest/config';

// `growth` counts steps: V8's block counters, started before anything else is compiled (count-steps.mjs).
export default defineConfig({ test: { execArgv: ['--import', '@workspace/tools-shared/count-steps'] } });
