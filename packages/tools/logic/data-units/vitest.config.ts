import { defineConfig } from 'vitest/config';

// The properties run over generated values and take as long as the machine needs; the limit only stops a hang.
export default defineConfig({ test: { testTimeout: 120_000 } });
