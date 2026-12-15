// «Projects» in a build without the demo (seam `StandIn`: extension/src/projects/noDemo.ts), run by
// scripts/e2e-projects.mjs after the checks of the build with it, in the same browser: the variant is built as the e2e builds
// the free edition (DEVTAB_VARIANT=projects:noDemo, DEVTAB_OUT_DIR=.state/e2e/dist-no-demo) and loaded next to the store
// build. Its files hold none of the demo's markers (scripts/demo-config.mjs). Then the section in each state before a
// companion is connected — no permission, not installed, not running, another version: no «Example» notice, no project,
// the list's place saying where projects come from, the state in one sentence with its action — and a scratch made and
// typed into with no companion, its text kept; then the scripted companion connected: its projects, as in the store
// build. Screenshots of each state light and dark, wide and narrow (`projects-no-demo-<state>-<scheme>-<width>.png`).

/* global document, chrome -- page.evaluate callbacks run in the page */

import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { companionArea } from './settings.mjs';

const HOST_NAME = 'dev.devtab.companion';
const PROJECTS_SENTENCE = 'Your projects appear here once the DevTab.Dev Companion is connected on your computer.';
const NOT_CONNECTED = 'The companion is not connected.';

/** Every file under a folder. */
const filesOf = dir =>
  readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesOf(path) : [path];
  });

export const runProjectsNoDemo = async ({
  ctx,
  cdp,
  root,
  profile,
  wrapper,
  storeId,
  check,
  shoot,
  sleep,
  setMode,
}) => {
  const dist = join(root, '.state/e2e/dist-no-demo');
  const built = spawnSync('pnpm', ['exec', 'vite', 'build'], {
    cwd: join(root, 'extension'),
    env: { ...process.env, CLI_CEB_DEV: 'false', DEVTAB_VARIANT: 'projects:noDemo', DEVTAB_OUT_DIR: dist },
    encoding: 'utf8',
    timeout: 600_000,
  });
  writeFileSync(join(root, '.state/e2e/no-demo-build.log'), `${built.stdout ?? ''}\n${built.stderr ?? ''}`);
  if (!check('no demo: the build without the demo is made', built.status === 0, `exit ${built.status}`)) return;

  // None of the demo's markers in any file of the build.
  const { markers } = JSON.parse(
    execFileSync(process.execPath, [join(root, 'scripts/demo-config.mjs')], {
      encoding: 'utf8',
      env: { ...process.env, DEVTAB_VARIANT: 'projects:noDemo' },
    }),
  );
  const files = filesOf(dist);
  const found = markers.filter(marker => files.some(file => readFileSync(file).includes(marker)));
  check(
    'no demo: none of the demo’s markers (its projects, paths, authors, notice) in any file of the build',
    markers.length > 0 && found.length === 0,
    `${markers.length} markers, ${files.length} files${found.length ? `; found: ${found.join(', ')}` : ''}`,
  );

  const ext = join(root, '.state/e2e/projects-ext-no-demo');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const manifestText = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(manifestText);
  const load = async () => (await cdp.send('Extensions.loadUnpacked', { path: ext })).id;
  // A fresh install, as built: `nativeMessaging` optional and not granted.
  const id = await load();
  const base = `chrome-extension://${id}/src/app/index.html`;

  const errors = [];
  // A page of this build; a reload of the extension (the grant below) closes its pages, so each part opens its own.
  let page = null;
  const open = async hash => {
    await page?.close();
    page = await ctx.newPage();
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`${base}${hash}`);
    return page;
  };
  const section = { getAttribute: name => page.locator('.kit-projects').getAttribute(name) };
  const bar = {
    innerText: () => page.getByRole('group', { name: 'Companion' }).innerText(),
    count: () => page.getByRole('group', { name: 'Companion' }).count(),
    getByRole: (...args) => page.getByRole('group', { name: 'Companion' }).getByRole(...args),
  };
  const waitState = (wanted, timeout = 20_000) =>
    page.waitForFunction(w => document.querySelector('.kit-projects')?.getAttribute('data-connection') === w, wanted, {
      timeout,
    });
  /** What the home shows before a companion is connected: nothing of the demo, no project, the scratches. */
  const home = async () => ({
    backend: await section.getAttribute('data-backend'),
    notes: await page.getByRole('note').count(),
    example: (await page.locator('.kit-projects').innerText()).includes('Example'),
    projects: await page.locator('a.kit-projects-item[href^="#/projects/p"]').count(),
    sentence: await page.locator('[data-awaiting]').getByText(PROJECTS_SENTENCE).isVisible(),
    folders: await page.getByRole('heading', { name: 'Trusted folders', exact: true }).count(),
    add: await page.getByRole('button', { name: /Add a folder/ }).count(),
    scratches: await page
      .getByRole('region', { name: 'Scratches' })
      .getByRole('button', { name: 'New scratch…' })
      .isEnabled(),
    bar: (await bar.innerText()).replace(/\s+/g, ' '),
  });
  const quiet = h =>
    h.backend === 'none' &&
    h.notes === 0 &&
    !h.example &&
    h.projects === 0 &&
    h.sentence &&
    h.folders === 0 &&
    h.add === 0 &&
    h.scratches;
  /** The four looks of one state: light and dark, wide and narrow. */
  const looks = async name => {
    for (const [scheme, width] of [
      ['light', 1440],
      ['light', 860],
      ['dark', 1440],
      ['dark', 860],
    ]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await sleep(350);
      await shoot(page, `projects-no-demo-${name}-${scheme}-${width === 1440 ? 'wide' : 'narrow'}.png`);
    }
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize({ width: 1440, height: 900 });
  };

  try {
    // ---- no permission -----------------------------------------------------------------------------------------------
    await open('#/projects');
    await waitState('no-permission');
    await page.getByRole('region', { name: 'Scratches' }).waitFor({ timeout: 10_000 });
    let h = await home();
    check(
      'no demo: no permission → no notice, no project, where projects come from; «The companion is not connected.» and «Connect the companion»',
      quiet(h) &&
        h.bar.includes(NOT_CONNECTED) &&
        (await bar.getByRole('button', { name: 'Connect the companion' }).isEnabled()),
      JSON.stringify(h),
    );
    await looks('no-permission');
    {
      const seen = await companionArea({
        ctx,
        base,
        state: 'no-permission',
        name: 'no-demo-no-permission',
        shoot,
        sleep,
        errors,
      });
      check(
        'no demo, settings: without the permission the companion’s tab says so in one sentence, with no word of example projects',
        seen.sentence === 'Not connected. This browser has not allowed the extension to talk to the companion.' &&
          !seen.row.includes('example') &&
          seen.decides.includes('config.toml'),
        JSON.stringify(seen),
      );
    }

    // ---- a scratch with no companion ---------------------------------------------------------------------------------
    await page.getByRole('region', { name: 'Scratches' }).getByRole('button', { name: 'New scratch…' }).click();
    const popup = page.getByRole('dialog', { name: 'New scratch file' });
    await popup.getByRole('combobox', { name: 'Filter languages' }).fill('Python');
    await popup.getByRole('option', { name: 'Python' }).first().waitFor({ timeout: 5_000 });
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.location.hash.startsWith('#/projects/scratches/'), null, {
      timeout: 10_000,
    });
    const scratch = (await page.evaluate(() => document.location.hash)).split('/').at(-1);
    await page.getByRole('heading', { name: 'scratch.py', level: 1 }).waitFor({ timeout: 10_000 });
    const frame = page.locator('iframe.kit-projects-frame');
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await page.waitForFunction(
      () => Number(document.querySelector('iframe.kit-projects-frame')?.dataset.shown ?? 0) > 0,
      null,
      { timeout: 45_000 },
    );
    const box = await frame.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 30);
    const typed = 'print("kept without a companion")';
    await page.keyboard.type(typed, { delay: 15 });
    const stored = () =>
      page.evaluate(async key => (await chrome.storage.local.get(key))[key] ?? null, `scratch:${scratch}`);
    let kept = false;
    for (const until = Date.now() + 15_000; Date.now() < until && !kept; await sleep(100))
      kept =
        String(await stored()).includes(typed) && (await page.locator('.kit-projects-save').innerText()) === 'Saved';
    check(
      'no demo: a scratch made and typed into with no companion — its text saved, no connection shown over it',
      kept && (await bar.count()) === 0,
      JSON.stringify(await stored()),
    );
    await shoot(page, 'projects-no-demo-scratch-light-wide.png');
    await open('#/projects');
    const link = page.getByRole('region', { name: 'Scratches' }).getByRole('link', { name: /scratch\.py/ });
    await link
      .first()
      .waitFor({ timeout: 10_000 })
      .catch(() => undefined);
    const listed = await link.count();
    check('no demo: the scratch is listed on the home after a reload', listed === 1, `${listed} link(s)`);

    // ---- the permission granted (installed once with it required, then as built); this build is not allowed yet ----
    writeFileSync(
      join(ext, 'manifest.json'),
      JSON.stringify({
        ...manifest,
        permissions: [...manifest.permissions, 'nativeMessaging'],
        optional_permissions: manifest.optional_permissions.filter(p => p !== 'nativeMessaging'),
      }),
    );
    await page.close();
    page = null;
    await load();
    writeFileSync(join(ext, 'manifest.json'), manifestText);
    await load();
    await open('#/projects');
    await waitState('not-installed');
    h = await home();
    check(
      'no demo: not installed → no notice, no project; «not installed» and «Check again»',
      quiet(h) &&
        h.bar.includes('not installed') &&
        (await bar.getByRole('button', { name: 'Check again' }).isEnabled()),
      JSON.stringify(h),
    );
    await looks('not-installed');
    {
      const seen = await companionArea({
        ctx,
        base,
        state: 'not-installed',
        name: 'no-demo-not-installed',
        shoot,
        sleep,
        errors,
      });
      check(
        'no demo, settings: not installed — one sentence and «Check again»',
        seen.sentence.includes('not installed') && seen.buttons.join() === 'Check again',
        JSON.stringify(seen),
      );
    }

    // ---- not running: the host allows this build, its relay finds no supervisor ---------------------------------------
    setMode({ mode: 'not-running' });
    writeFileSync(
      join(profile, 'NativeMessagingHosts', `${HOST_NAME}.json`),
      JSON.stringify({
        name: HOST_NAME,
        description: 'fake companion for the e2e',
        path: wrapper,
        type: 'stdio',
        allowed_origins: [`chrome-extension://${storeId}/`, `chrome-extension://${id}/`],
      }),
    );
    await bar.getByRole('button', { name: 'Check again' }).click();
    await waitState('not-running');
    h = await home();
    check(
      'no demo: not running → no notice, no project; «not running», `devtab doctor`, «Check again»',
      quiet(h) && h.bar.includes('not running') && h.bar.includes('devtab doctor') && h.bar.includes('Check again'),
      JSON.stringify(h),
    );
    await looks('not-running');
    {
      const seen = await companionArea({
        ctx,
        base,
        state: 'not-running',
        name: 'no-demo-not-running',
        shoot,
        sleep,
        errors,
      });
      check(
        'no demo, settings: not running — one sentence, `devtab doctor`, «Check again»',
        seen.sentence.includes('not running') && seen.row.includes('devtab doctor'),
        JSON.stringify(seen),
      );
    }

    // ---- another version ---------------------------------------------------------------------------------------------
    setMode({ mode: 'version' });
    await waitState('version-mismatch', 8_000);
    h = await home();
    check(
      'no demo: another version → no notice, no project; which side to update, «Check again»',
      quiet(h) && h.bar.includes('update the extension') && h.bar.includes('Check again'),
      JSON.stringify(h),
    );
    await looks('version-mismatch');
    {
      const seen = await companionArea({
        ctx,
        base,
        state: 'version-mismatch',
        name: 'no-demo-version-mismatch',
        shoot,
        sleep,
        errors,
      });
      check(
        'no demo, settings: another version — which side to update',
        seen.sentence.includes('Update the extension'),
        JSON.stringify(seen),
      );
    }

    // ---- connected: the companion's projects, as in the store build --------------------------------------------------
    setMode({ mode: 'normal' });
    await bar.getByRole('button', { name: 'Check again' }).click();
    await waitState('ready');
    await page.getByRole('link', { name: /^repo/ }).waitFor({ timeout: 10_000 });
    const ready = {
      backend: await section.getAttribute('data-backend'),
      notes: await page.getByRole('note').count(),
      repo: await page.getByRole('link', { name: /^repo/ }).count(),
      folders: await page.getByRole('heading', { name: 'Trusted folders', exact: true }).count(),
      sentence: await page.getByText(PROJECTS_SENTENCE).count(),
      bar: (await bar.innerText()).replace(/\s+/g, ' '),
    };
    check(
      'no demo: the companion connected → its projects and trusted folders, the companion’s version; nothing of the wait',
      ready.backend === 'companion' &&
        ready.notes === 0 &&
        ready.repo === 1 &&
        ready.folders === 1 &&
        ready.sentence === 0 &&
        /^Companion \S+/.test(ready.bar),
      JSON.stringify(ready),
    );
    await looks('ready');
    {
      const seen = await companionArea({ ctx, base, state: 'ready', name: 'no-demo-ready', shoot, sleep, errors });
      check(
        'no demo, settings: connected — what the companion decides, with its commands, as in the store build',
        seen.sentence === 'Connected.' && !!seen.lines.folders && !!seen.lines.executes && seen.controls === 0,
        JSON.stringify(seen),
      );
    }
  } finally {
    await page?.close();
  }
  check('no demo: no console error or page error', errors.length === 0, errors.join(' | '));
};
