// The Pro notices (seam `ProNotice`, extension/src/proNotice) and the way towards buying Pro (seam `Purchase`,
// extension/src/purchase) in built extensions. Run by scripts/e2e-tools.mjs like the tools' modules
// (`pnpm test:e2e -- --only=pro-notice`), but on builds and browsers of its own, as saved-settings.mjs and licence.mjs:
//
//   0. the build under test (the default: the quiet variant, the edition fixed Pro) draws no Pro notice anywhere;
//   1. DEVTAB_VARIANT=edition:fixedFree,proNotice:popover,projects:withDemo into .state/e2e/dist-pro-notice (log: pro-notice-build.log):
//      every word of the popover is in its files (the other half of build Check 20); then, in a browser of its own, at
//      each place — the tool page's line, the History section, Settings → History & data, Settings → Editor (the
//      profiles, and In a project: a project's profile and .editorconfig), Settings → General (automatic copying: the
//      row with its switch off and inactive), the settings search (the quiet mark in the list, the notice after the
//      jump) and the indent indicator at a demo project's file (a popover inside the indicator's) — the place's
//      sentence and a real «Pro» button; Enter on it opens the popover with what the feature is and that it is part of
//      Pro; the keyboard is inside; no action (a fixed edition has no Plan tab); Escape closes it and the focus is back
//      on the button (inside the indicator's popup, Escape closes only the Pro popover); a press opens it again and a
//      press outside closes it. Screenshots of each, light and dark, wide and narrow (`pro-notice-<place>-…png`);
//   2. DEVTAB_VARIANT=edition:licensed,licence:test,proNotice:popover into .state/e2e/dist-pro-notice-licence (the test
//      key as licence.mjs makes it), no licence stored: the notice's popover has the one action, and it leads to
//      the Pro page (#/pro/plans, which the app writes back as #/pro; the page `[data-page="pro"]`);
//   3. DEVTAB_VARIANT=edition:licensed,licence:test (the quiet variant) into .state/e2e/dist-pro-notice-quiet: the tool
//      page's quiet line ends with the «Pro» link (seam Purchase, extension/src/proNotice/ProLink.tsx), named
//      "Pro: See the Pro plans", and it leads to the Pro page too. (In the fixed editions the link is absent: they
//      have no Pro page, so stage 1 sees the sentence and the popover's button alone.)
// The opened file's place needs the scripted companion: scripts/e2e-projects/openFiles.mjs checks it in the same
// popover build (`runOpenedFilePopover`). Nothing is stored by this module in the profile under test.

/* global document, window -- page.evaluate callbacks run in the pages */

import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksVariant } from '../e2e-helpers.mjs';
import { at as atRoot, readDefinitions } from '../read-definitions.mjs';

const T = 'Pro notices';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const STATE = join(ROOT, '.state/e2e');
const FREE_VARIANT = 'edition:fixedFree,proNotice:popover,projects:withDemo';
const LICENSED_VARIANT = 'edition:licensed,licence:test,proNotice:popover';
const FREE_DIST = join(STATE, 'dist-pro-notice');
const LICENSED_DIST = join(STATE, 'dist-pro-notice-licence');
const QUIET_VARIANT = 'edition:licensed,licence:test';
const QUIET_DIST = join(STATE, 'dist-pro-notice-quiet');
const KEY_DIR = join(ROOT, '.state/licence-test');

/** The popover's words and the variant, as build Check 20 reads them (scripts/pro-notice-config.mjs). */
const configOf = variant =>
  JSON.parse(
    execFileSync(process.execPath, [join(ROOT, 'scripts/pro-notice-config.mjs')], {
      env: { ...process.env, DEVTAB_VARIANT: variant },
      encoding: 'utf8',
    }),
  );

/** Every file of a directory, as text (UTF-8: the popover's words carry dashes and apostrophes). */
const filesOf = dir =>
  readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesOf(path) : [readFileSync(path, 'utf8')];
  });

/** The four looks of one state: light and dark, wide and narrow. */
const LOOKS = [
  ['light', 1440],
  ['light', 720],
  ['dark', 1440],
  ['dark', 720],
];

const normal = text => (text ?? '').replace(/\s+/g, ' ').trim();

export default async ({ ctx, base, check, sleep, report, shoot }) => {
  const config = configOf(FREE_VARIANT);
  // The popover's words, as the app has them (the module is data only).
  const T_ = await readDefinitions(
    `import { POPOVER_TEXT } from ${atRoot('extension/src/proNotice/popoverText.ts')};
     export default { action: POPOVER_TEXT.action, features: POPOVER_TEXT.features };`,
  );
  const F = T_.features;

  // ---- 0. The build under test: no notice anywhere (the quiet variant draws none, and Pro leaves nothing out). ----
  const main = await ctx.newPage();
  try {
    let notices = 0;
    for (const hash of ['#/tools/json', '#/history', '#/settings/general', '#/settings/editor', '#/settings/history']) {
      await main.goto(`${base}${hash}`);
      await main.locator('.kit-main section').first().waitFor({ timeout: 15_000 });
      await sleep(800);
      notices += await main.locator('[data-pro-notice], [data-pro-popover]').count();
    }
    check(`${T}: the build under test draws no Pro notice (tools, History, Settings)`, notices === 0, `${notices}`);
  } finally {
    await main.close();
  }

  // ---- 1. The popover build of the free edition. ----
  mkdirSync(STATE, { recursive: true });
  const build = (variant, out, log) => {
    const built = spawnSync('pnpm', ['exec', 'vite', 'build'], {
      cwd: join(ROOT, 'extension'),
      env: { ...process.env, CLI_CEB_DEV: 'false', DEVTAB_VARIANT: checksVariant(variant), DEVTAB_OUT_DIR: out },
      encoding: 'utf8',
      timeout: 600_000,
    });
    writeFileSync(join(STATE, log), `${built.stdout ?? ''}\n${built.stderr ?? ''}`);
    return check(`${T}: the build DEVTAB_VARIANT=${variant} is made`, built.status === 0, `exit ${built.status}`);
  };
  if (!build(FREE_VARIANT, FREE_DIST, 'pro-notice-build.log')) return;
  const all = filesOf(FREE_DIST).join('\n');
  const missing = config.markers.filter(m => !all.includes(m));
  check(
    `${T}: the popover build holds every word of the popover (${config.markers.length}; build Check 20's other half)`,
    config.popover === true && missing.length === 0,
    JSON.stringify(missing),
  );

  let chromium;
  for (const dir of [process.env.PLAYWRIGHT_DIR, join(STATE, 'node')].filter(Boolean)) {
    try {
      ({ chromium } = createRequire(join(resolve(dir), 'package.json'))('playwright'));
      break;
    } catch {
      // the next place
    }
  }
  mkdirSync(join(STATE, 'profiles'), { recursive: true });
  const launch = async (dist, name) => {
    const profile = mkdtempSync(join(STATE, `profiles/${name}-`));
    const context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--lang=en-US'],
      viewport: { width: 1440, height: 900 },
      colorScheme: 'light',
    });
    let [sw] = context.serviceWorkers();
    sw ??= await context.waitForEvent('serviceworker');
    return { context, profile, base: `chrome-extension://${new URL(sw.url()).host}/src/app/index.html` };
  };
  const errors = [];
  const watch = p => {
    p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    p.on('pageerror', e => errors.push(String(e)));
  };
  const looks = async (page, name) => {
    for (const [scheme, width] of LOOKS) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await sleep(350);
      await shoot(page, `pro-notice-${name}-${scheme}-${width === 1440 ? 'wide' : 'narrow'}.png`);
    }
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  /** Whether the element has the focus — given a moment: Radix gives it back as the popover unmounts. */
  const isActive = (page, locator) =>
    locator.evaluate(
      el =>
        new Promise(done => {
          const until = Date.now() + 1_500;
          const look = () =>
            el === document.activeElement || Date.now() > until
              ? done(el === document.activeElement)
              : setTimeout(look, 50);
          look();
        }),
    );

  /**
   * One place: its sentence and «Pro» in `at`; Enter opens the popover (keyboard inside, the feature's words, no
   * action); the looks; Escape closes it with the focus back; a press opens it, a press outside closes it.
   */
  const probe = async (page, { name, at, feature, line, outer }) => {
    const words = F[feature];
    const trigger = at.getByRole('button', { name: `Pro: ${words.title}`, exact: true });
    await trigger.waitFor({ timeout: 15_000 });
    const said = normal(await at.innerText());
    const closed = (await trigger.getAttribute('aria-expanded')) === 'false';
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: words.title, exact: true });
    await dialog.waitFor({ timeout: 5_000 });
    await sleep(200);
    const text = normal(await dialog.innerText());
    const inside = await dialog.evaluate(el => el.contains(document.activeElement));
    const actions = await dialog.getByRole('button').count();
    await looks(page, name);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden', timeout: 5_000 });
    const back = await isActive(page, trigger);
    const outerStays = outer ? await outer.isVisible() : true;
    await trigger.click();
    await dialog.waitFor({ timeout: 5_000 });
    // Outside: a press at the corner of the page's title (words over it take it — no link, no control there).
    if (!outer) {
      await page
        .locator('main h1')
        .first()
        .click({ position: { x: 2, y: 2 }, force: true });
      await dialog.waitFor({ state: 'hidden', timeout: 5_000 });
    } else {
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden', timeout: 5_000 });
    }
    const result = { said, closed, inside, actions, back, outerStays, text: text.slice(0, 160) };
    check(
      `${T} (free, popover): ${name} — ${line ? 'the sentence and ' : ''}a real «Pro» button; Enter opens its popover (the feature, that it is part of Pro, the keyboard inside, no action); Escape closes it, focus back${outer ? ', the indicator’s popup stays' : '; a press outside closes it'}`,
      (line === null || said === `${line} Pro`) &&
        closed &&
        text.includes(words.title) &&
        text.includes(words.about) &&
        text.includes(words.sentence) &&
        inside &&
        actions === 0 &&
        back &&
        outerStays,
      JSON.stringify(result),
    );
    return result;
  };

  const free = await launch(FREE_DIST, 'pro-notice');
  report.proNotice = {};
  try {
    const p = await free.context.newPage();
    watch(p);
    const go = async (hash, ready) => {
      await p.goto(`${free.base}${hash}`);
      await p.locator(ready).first().waitFor({ timeout: 20_000 });
      await sleep(300);
    };

    await go('#/tools/json', '.kit-tool-history-line');
    report.proNotice.tool = await probe(p, {
      name: 'tool-page',
      at: p.locator('.kit-tool-history-line span').first(),
      feature: 'history',
      line: 'History is part of Pro: nothing is kept.',
    });

    await go('#/history', '[data-page="history"]');
    report.proNotice.history = await probe(p, {
      name: 'history-section',
      at: p.locator('[data-page="history"] .kit-section-hint'),
      feature: 'history',
      line: 'History is part of Pro. Nothing you do in the tools is kept in this version.',
    });

    await go('#/settings/history', '[data-settings="history"]');
    report.proNotice.settingsHistory = await probe(p, {
      name: 'settings-history',
      at: p.locator('[data-settings="history"] p').first(),
      feature: 'history',
      line: 'History is part of Pro. Nothing you do in the tools is kept in this version.',
    });

    await go('#/settings/editor', '[data-editor-profiles="excluded"]');
    report.proNotice.editorProfiles = await probe(p, {
      name: 'settings-editor-profiles',
      at: p.locator('[data-editor-profiles="excluded"]'),
      feature: 'editorProfiles',
      line: 'Profiles are part of Pro.',
    });
    report.proNotice.projectProfile = await probe(p, {
      name: 'settings-in-project-profile',
      at: p.locator('[data-setting="project-profile"] .kit-settings-hint'),
      feature: 'editorProfiles',
      line: 'Profiles are part of Pro.',
    });
    report.proNotice.projectEditorconfig = await probe(p, {
      name: 'settings-in-project-editorconfig',
      at: p.locator('[data-setting="editorconfig"] .kit-settings-hint'),
      feature: 'projectEditorSettings',
      line: 'A project’s own settings are part of Pro.',
    });

    await go('#/settings/general', '[data-settings="tools"]');
    const row = p.locator('[data-settings="tools"] [data-pro-excluded]');
    const toggle = row.getByRole('switch', { name: 'Copy automatically after generating', exact: true });
    const switchState = {
      disabled: await toggle.isDisabled(),
      checked: await toggle.getAttribute('aria-checked'),
      tab: await p.getByRole('tab', { name: 'General', exact: true }).count(),
    };
    check(
      `${T} (free, popover): Settings → General stands with «Copy automatically after generating» — its switch off and inactive`,
      switchState.disabled && switchState.checked === 'false' && switchState.tab === 1,
      JSON.stringify(switchState),
    );
    report.proNotice.autoCopy = await probe(p, {
      name: 'settings-general-auto-copy',
      at: row,
      feature: 'automaticCopying',
      line: null,
    });

    await go('#/settings/start', '[data-part]');
    const field = p.getByRole('combobox', { name: 'Search settings', exact: true });
    await field.fill('copy automatically');
    const option = p.getByRole('option').first();
    await option.waitFor({ timeout: 5_000 });
    const mark = { text: normal(await option.innerText()), buttons: await option.locator('button').count() };
    await shoot(p, 'pro-notice-settings-search-list-light-wide.png');
    await field.press('Enter');
    const status = p.locator('[data-settings-status]');
    await status.waitFor({ timeout: 5_000 });
    check(
      `${T} (free, popover): the settings search — the mark «Part of Pro» stays quiet text in the list (no button in an option)`,
      mark.text.includes('Part of Pro') && mark.buttons === 0,
      JSON.stringify(mark),
    );
    report.proNotice.search = await probe(p, {
      name: 'settings-search',
      at: status,
      feature: 'automaticCopying',
      line: 'Copy automatically after generating is part of Pro.',
    });

    // The indent indicator at a demo project's file with an .editorconfig: the Pro popover inside its popup.
    await p.goto(`${free.base}#/projects/p_demo0garden/Cargo.toml`);
    await p.waitForFunction(
      () =>
        document.querySelector('.kit-projects-editor-path')?.textContent === 'Cargo.toml' &&
        document.querySelector('iframe.kit-projects-frame')?.dataset.mode === 'file' &&
        !!document.querySelector('button.kit-indent-indicator'),
      null,
      { timeout: 45_000 },
    );
    await sleep(500);
    await p.locator('button.kit-indent-indicator').click();
    const popup = p.getByRole('dialog', { name: 'Indentation of this file', exact: true });
    await popup.waitFor({ timeout: 5_000 });
    report.proNotice.indicator = await probe(p, {
      name: 'indent-indicator',
      at: popup.locator('[data-project-note="excluded"]'),
      feature: 'projectEditorSettings',
      line: 'Settings from a project’s .editorconfig are part of Pro.',
      outer: popup,
    });
    await p.keyboard.press('Escape');
    await popup.waitFor({ state: 'hidden', timeout: 5_000 });
    await p.close();
  } finally {
    await free.context.close();
    rmSync(free.profile, { recursive: true, force: true });
  }
  check(`${T} (free, popover): no console error or page error`, errors.length === 0, errors.slice(0, 5).join(' | '));

  // ---- 2. The popover build that follows a licence: the action leads to Settings → Plan. ----
  if (!existsSync(join(KEY_DIR, 'private.json')) || !existsSync(join(KEY_DIR, 'roots.json'))) {
    const made = spawnSync(process.execPath, [join(ROOT, 'scripts/licence-test-key.mjs')], { encoding: 'utf8' });
    if (!check(`${T}: the test key is made (scripts/licence-test-key.mjs)`, made.status === 0, made.stderr)) return;
  }
  if (!build(LICENSED_VARIANT, LICENSED_DIST, 'pro-notice-licence-build.log')) return;
  /** After a press that leads to the plans: the Pro page shows and the address settles on #/pro. */
  const toProPage = async p => {
    const shown = await p
      .locator('[data-page="pro"]')
      .first()
      .waitFor({ timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    await p.waitForFunction(() => window.location.hash === '#/pro', null, { timeout: 5_000 }).catch(() => {});
    const hash = await p.evaluate(() => window.location.hash);
    return { shown: shown && hash === '#/pro', hash };
  };
  const licensed = await launch(LICENSED_DIST, 'pro-notice-licence');
  const licensedErrors = errors.length;
  try {
    const p = await licensed.context.newPage();
    watch(p);
    await p.goto(`${licensed.base}#/tools/json`);
    const trigger = p.getByRole('button', { name: `Pro: ${F.history.title}`, exact: true });
    await trigger.waitFor({ timeout: 20_000 });
    await trigger.focus();
    await p.keyboard.press('Enter');
    const dialog = p.getByRole('dialog', { name: F.history.title, exact: true });
    await dialog.waitFor({ timeout: 5_000 });
    const action = dialog.getByRole('button', { name: T_.action, exact: true });
    const actions = await dialog.getByRole('button').count();
    await looks(p, 'licensed-tool-page');
    await action.click();
    const page = await toProPage(p);
    await shoot(p, 'pro-notice-licensed-plan-light-wide.png');
    check(
      `${T} (licensed, no licence, popover): the notice's popover has one action, "${T_.action}", and it leads to the Pro page (#/pro)`,
      actions === 1 && page.shown,
      JSON.stringify({ actions, ...page }),
    );
    await p.close();
  } finally {
    await licensed.context.close();
    rmSync(licensed.profile, { recursive: true, force: true });
  }
  check(
    `${T} (licensed, popover): no console error or page error`,
    errors.length === licensedErrors,
    errors.slice(licensedErrors, licensedErrors + 5).join(' | '),
  );

  // ---- 3. The quiet variant of a licensed build: the «Pro» link after the sentence leads to the Pro page. ----
  if (!build(QUIET_VARIANT, QUIET_DIST, 'pro-notice-quiet-build.log')) return;
  const quiet = await launch(QUIET_DIST, 'pro-notice-quiet');
  const quietErrors = errors.length;
  try {
    const p = await quiet.context.newPage();
    watch(p);
    await p.goto(`${quiet.base}#/tools/json`);
    const line = p.locator('.kit-tool-history-line span').first();
    const link = p.locator('[data-pro-link="history"]');
    await link.waitFor({ timeout: 20_000 });
    const said = normal(await line.innerText());
    const name = await link.getAttribute('aria-label');
    const popovers = await p.locator('[data-pro-popover]').count();
    await shoot(p, 'pro-notice-quiet-link-light-wide.png');
    await link.click();
    const page = await toProPage(p);
    check(
      `${T} (licensed, quiet): the tool page's line ends with the «Pro» link ("Pro: See the Pro plans"), no popover, and the link leads to the Pro page (#/pro)`,
      said === 'History is part of Pro: nothing is kept. Pro' &&
        name === 'Pro: See the Pro plans' &&
        popovers === 0 &&
        page.shown,
      JSON.stringify({ said, name, popovers, ...page }),
    );
    await p.close();
  } finally {
    await quiet.context.close();
    rmSync(quiet.profile, { recursive: true, force: true });
  }
  check(
    `${T} (licensed, quiet): no console error or page error`,
    errors.length === quietErrors,
    errors.slice(quietErrors, quietErrors + 5).join(' | '),
  );
};
