// The onboardings' e2e step (step `onboarding` of scripts/e2e-check.mjs): every module of scripts/e2e-onboarding/ but
// its kit — one an onboarding (companion.mjs, projects.mjs, terminal.mjs …); a new onboarding adds its file, nothing
// here. A module exports `run({ chromium, dist, check, shoot, sleep, openKit })` and opens its own browser through the
// kit (./e2e-onboarding/kit.mjs): a copy of the checks' build, whose onboardings show only on request unless the module
// turns the first visit on (`kit.autoShow(page, true)`), and the scripted companion.
//
// `--only=onboarding` runs them all; `--only=onboarding-<id>` one of them (e.g. `--only=onboarding-companion`).

import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openKit } from './e2e-onboarding/kit.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'e2e-onboarding');

/** The ids of the onboardings with a module, in name order. */
export const onboardingModules = () =>
  readdirSync(DIR)
    .filter(f => f.endsWith('.mjs') && f !== 'kit.mjs')
    .map(f => f.slice(0, -'.mjs'.length))
    .sort();

export const runOnboardingChecks = async ({ chromium, dist, check, shoot, sleep, want }) => {
  for (const id of onboardingModules()) {
    if (!want(id)) continue;
    const { run } = await import(pathToFileURL(join(DIR, `${id}.mjs`)).href);
    try {
      await run({ chromium, dist, check, shoot, sleep, openKit });
    } catch (error) {
      check(`onboarding ${id}: the module runs to its end`, false, String(error?.stack ?? error).slice(0, 2_000));
    }
  }
};
