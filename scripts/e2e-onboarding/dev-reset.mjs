// The onboardings' development panel (seam `OnboardingReset`, extension/src/onboardingReset; run by
// scripts/e2e-onboarding.mjs, `--only=onboarding-dev-reset`) in a build that carries it — the dist under test when it
// does (a development build, which reads the panel by itself: `node scripts/e2e-check.mjs <its dist>
// --only=onboarding-dev-reset`), else a build of its own, DEVTAB_VARIANT=onboardingReset:devPanel with the checks'
// variant — in a browser of its own (./kit.mjs), as whoever works on the onboardings meets it:
//   - a build without it (the dist under test, then) holds none of its words (build Check 24's other half);
//   - Settings → About: the panel under Introductions, a row for every onboarding listed there, each without a record in
//     a fresh profile, Reset and Reset all disabled;
//   - the checks' switch `onboarding.autoShow` turned on and off from it (the build's variant named);
//   - real records: Projects' first visit shows its onboarding by itself, Skip records it; the companion's shown again
//     from About and skipped — the panel shows both as they were written (outcome, card, step, version, time);
//   - «Reset» on Projects removes its record alone, and the next visit to Projects shows the onboarding by itself again;
//   - «Reset all» removes every record (the key gone), the switch stays; Projects shows its onboarding again;
//   - shots of the panel with records, light and dark (onboarding-dev-reset/records-{light,dark}.png);
//   - not one console error.
// Waits are limited only against a hang; what passes is the behaviour.

/* global document, chrome, Node -- page.evaluate callbacks run in the pages */

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksVariant } from '../e2e-helpers.mjs';
import { AUTO_SHOW_KEY, ONBOARDING_KEY } from './kit.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const STATE = join(ROOT, '.state/e2e');
const OWN_DIST = join(STATE, 'dist-onboarding-dev-reset');
/** The build of its own: the development panel with the checks' variant (the first visit on the checks' switch). */
const VARIANT = checksVariant('onboardingReset:devPanel');
/** Only against a hang: the page's own work after a press. */
const LIMIT = 15_000;

/** The text of every file of a build that can hold words (scripts, pages, styles, data). */
const textOf = dir =>
  readdirSync(dir)
    .flatMap(name => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return [textOf(path)];
      return /\.(m?js|html|css|json)$/.test(name) ? [readFileSync(path, 'utf8')] : [];
    })
    .join('\n');

export const run = async ({ chromium, dist, check, shoot, sleep, openKit }) => {
  const T = 'onboarding dev-reset';
  const say = (name, ok, detail = '') => check(`${T}: ${name}`, ok, detail);
  const config = JSON.parse(
    execFileSync(process.execPath, [join(ROOT, 'scripts/onboarding-reset-config.mjs')], { encoding: 'utf8' }),
  );
  const holds = text => config.markers.filter(m => text.includes(m));

  // ---- the build: the dist under test when it carries the panel, else one of its own ------------------------------
  let target = dist;
  if (holds(textOf(dist)).length === 0) {
    say(
      `the build under test holds none of the panel's ${config.markers.length} words (build Check 24)`,
      true,
      'a build of its own follows',
    );
    mkdirSync(STATE, { recursive: true });
    const built = spawnSync('pnpm', ['exec', 'vite', 'build'], {
      cwd: join(ROOT, 'extension'),
      env: { ...process.env, CLI_CEB_DEV: 'false', DEVTAB_VARIANT: VARIANT, DEVTAB_OUT_DIR: OWN_DIST },
      encoding: 'utf8',
      timeout: 600_000,
    });
    writeFileSync(join(STATE, 'onboarding-dev-reset-build.log'), `${built.stdout ?? ''}\n${built.stderr ?? ''}`);
    if (!say(`the build DEVTAB_VARIANT=${VARIANT} is made`, built.status === 0, `exit ${built.status}`)) return;
    target = OWN_DIST;
  }
  const words = holds(textOf(target));
  say(
    `the build with the panel holds all of its ${config.markers.length} words (${target === dist ? 'the dist under test' : 'its own build'})`,
    existsSync(join(target, 'manifest.json')) && words.length === config.markers.length,
    `${words.length}`,
  );

  const kit = await openKit({ chromium, dist: target, name: 'dev-reset', granted: false });
  try {
    const page = await kit.open('#/settings/about');
    const frame = kit.frame(page);
    const panel = page.locator('[data-onboarding-records="read"]');
    const about = async () => {
      await page.goto(`${kit.base}#/settings/about`);
      await panel.waitFor({ timeout: LIMIT });
    };
    await panel.waitFor({ timeout: LIMIT });
    const version = await page.evaluate(() => chrome.runtime.getManifest().version);
    /** Every row of the panel: its onboarding, the outcome it shows, its line, whether its Reset can be pressed. */
    const rows = () =>
      panel.locator('[data-onboarding-record]').evaluateAll(rs =>
        rs.map(r => ({
          id: r.dataset.onboardingRecord,
          outcome: r.dataset.outcome,
          line: r.querySelector('[data-onboarding-record-line]')?.textContent ?? '',
          reset: !r.querySelector('[data-onboarding-reset]')?.disabled,
        })),
      );
    const rowOf = async id => (await rows()).find(r => r.id === id);
    const resetAll = panel.locator('[data-onboarding-reset-all] button');
    const toggle = panel.locator('[data-onboarding-auto-show] [role="switch"]');
    /** Waits until the row of `id` shows `outcome` ('none': no record); whether it did. */
    const shows = (id, outcome) =>
      page
        .waitForFunction(
          ([i, o]) => document.querySelector(`[data-onboarding-record="${i}"]`)?.dataset.outcome === o,
          [id, outcome],
          { timeout: LIMIT },
        )
        .then(() => true)
        .catch(() => false);
    /** Waits until the stored value of `key` is `value` (undefined: absent); what it was last. */
    const stored = async (key, value) => {
      let now;
      for (let i = 0; i < 50; i++) {
        now = await kit.storage.get(page, key);
        if (JSON.stringify(now) === JSON.stringify(value)) break;
        await sleep(100);
      }
      return now;
    };
    /** Waits until the switch shows `on`; whether it did (the panel reads the storage again after a change). */
    const checked = on =>
      page
        .waitForFunction(
          want =>
            document.querySelector('[data-onboarding-auto-show] [role="switch"]')?.getAttribute('aria-checked') ===
            String(want),
          on,
          { timeout: LIMIT },
        )
        .then(() => true)
        .catch(() => false);
    /** Projects opened at its home; whether its onboarding showed by itself within `wait`. */
    const visitProjects = async (wait = LIMIT) => {
      await page.goto(`${kit.base}#/projects`);
      await page.locator('#projects-title').waitFor({ state: 'attached', timeout: LIMIT });
      return (await frame.open(true, wait)) && (await frame.id()) === 'projects';
    };
    const skip = async () => {
      await frame.press('skip');
      await frame.open(false);
    };

    // ---- the panel in a fresh profile ------------------------------------------------------------------------------
    const listed = await page
      .locator('[data-setting="about-introductions"] [data-introduction]')
      .evaluateAll(rs => rs.map(r => r.dataset.introduction));
    const fresh = await rows();
    const below = await page.evaluate(() => {
      const intro = document.querySelector('[data-setting="about-introductions"]');
      const records = document.querySelector('[data-onboarding-records]');
      return !!intro && !!records && !!(intro.compareDocumentPosition(records) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    say(
      'Settings → About: the panel under Introductions, a row for each onboarding listed there, none with a record, Reset and Reset all disabled',
      below &&
        listed.length >= 3 &&
        fresh.map(r => r.id).join() === listed.join() &&
        fresh.every(r => r.outcome === 'none' && !r.reset) &&
        (await resetAll.isDisabled()),
      JSON.stringify({ listed, fresh }),
    );

    // ---- the checks' switch ----------------------------------------------------------------------------------------
    const variant = await page.locator('#dev-onboarding-auto-show-hint').innerText();
    await toggle.click();
    const on = await stored(AUTO_SHOW_KEY, true);
    say(
      `the switch ${AUTO_SHOW_KEY} turns on from the panel; its hint names this build's variant`,
      on === true && (await checked(true)) && /This build: \w+\.$/.test(variant),
      `${JSON.stringify(on)}; ${variant}`,
    );

    // ---- real records ----------------------------------------------------------------------------------------------
    const firstShown = await visitProjects();
    if (firstShown) await skip();
    const skipped = (await kit.records(page)).projects;
    say(
      'the first visit to Projects shows its onboarding by itself; Skip records it',
      firstShown && skipped?.outcome === 'skipped',
      JSON.stringify(skipped),
    );
    say('with the record, the next visit to Projects does not show it', !(await visitProjects(1_500)));
    await about();
    await page.locator('[data-setting="about-introductions"] [data-introduction="companion"] button').click();
    const companionShown = await frame.open();
    if (companionShown) await skip();
    await panel.waitFor({ timeout: LIMIT });
    const both = (await shows('projects', 'skipped')) && (await shows('companion', 'skipped'));
    const records = await kit.records(page);
    const projectsRow = await rowOf('projects');
    const companionRow = await rowOf('companion');
    const expected = r => `${r.outcome}, card ${r.card} (step ${r.step + 1}), version ${version}, `;
    say(
      'the panel shows the records as they were written — outcome, card, step, version, time — and «No record» for the rest',
      both &&
        companionShown &&
        projectsRow?.line.startsWith(expected(records.projects)) &&
        companionRow?.line.startsWith(expected(records.companion)) &&
        /\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(projectsRow?.line ?? '') &&
        projectsRow?.reset &&
        (await rows()).filter(r => r.id !== 'projects' && r.id !== 'companion').every(r => r.outcome === 'none'),
      JSON.stringify({ records, rows: await rows() }),
    );
    // Shots of the whole of About: a page as tall as it, then back.
    const section = page.locator('[data-settings="about"]');
    const viewport = page.viewportSize();
    await page.setViewportSize({ width: viewport.width, height: 1_400 });
    await sleep(250);
    await shoot(section, 'onboarding-dev-reset/records-light.png');
    await kit.scheme(page, 'dark');
    await sleep(250);
    await shoot(section, 'onboarding-dev-reset/records-dark.png');
    await kit.scheme(page, 'light');
    await page.setViewportSize(viewport);

    // ---- Reset one -------------------------------------------------------------------------------------------------
    await panel.locator('[data-onboarding-reset="projects"]').click();
    const gone = await shows('projects', 'none');
    const afterOne = await kit.records(page);
    say(
      '«Reset» on Projects removes its record alone; the companion’s stays',
      gone && !('projects' in afterOne) && afterOne.companion?.outcome === 'skipped',
      JSON.stringify(afterOne),
    );
    const again = await visitProjects();
    if (again) await skip();
    say('the next visit to Projects shows its onboarding by itself again — a real first visit', again);

    // ---- Reset all -------------------------------------------------------------------------------------------------
    await about();
    await shows('projects', 'skipped');
    await resetAll.click();
    const allGone = (await shows('projects', 'none')) && (await shows('companion', 'none'));
    const key = await stored(ONBOARDING_KEY, undefined);
    say(
      '«Reset all» removes every record — the key is gone, every row without a record —, the switch stays on',
      allGone &&
        key === undefined &&
        (await rows()).every(r => r.outcome === 'none') &&
        (await kit.storage.get(page, AUTO_SHOW_KEY)) === true,
      JSON.stringify({ key, rows: await rows() }),
    );
    const afterAll = await visitProjects();
    if (afterAll) await skip();
    say('after «Reset all», Projects shows its onboarding by itself again', afterAll);

    // ---- the switch off --------------------------------------------------------------------------------------------
    await about();
    await toggle.click();
    const off = await stored(AUTO_SHOW_KEY, undefined);
    say(
      `the switch turns off from the panel: ${AUTO_SHOW_KEY} removed`,
      off === undefined && (await checked(false)),
      JSON.stringify(off),
    );

    say('no console error on the way', kit.errors.length === 0, kit.errors.slice(0, 5).join(' | '));
  } finally {
    await kit.close();
  }
};
