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
import { checksVariant } from '../e2e-helpers.mjs';
import { companionArea } from './settings.mjs';

const HOST_NAME = 'dev.devtab.companion';
const PROJECTS_SENTENCE = 'Your projects appear here once the DevTab.Dev Companion is connected on your computer.';
const NOT_CONNECTED = 'The companion is not connected.';

/** Polls `probe` until it gives something truthy; the limit only stops a hang. */
const until = async (sleep, probe, limit = 15_000) => {
  const started = Date.now();
  for (;;) {
    let value;
    try {
      value = await probe();
    } catch {
      value = undefined;
    }
    if (value) return { ok: true, value };
    if (Date.now() - started > limit) return { ok: false, value };
    await sleep(100);
  }
};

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
    env: {
      ...process.env,
      CLI_CEB_DEV: 'false',
      DEVTAB_VARIANT: checksVariant('projects:noDemo'),
      DEVTAB_OUT_DIR: dist,
    },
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
      // With the install script's link (CEB_LINK_INSTALL_SCRIPT) the row also offers the one-line install, on macOS
      // and Linux, passing this unpacked copy's id (scripts/e2e-onboarding/companion.mjs checks it in full).
      const oneLine = new RegExp(`^curl -fsSL https://\\S+ \\| sh -s -- --extension-id ${id}$`);
      check(
        'no demo, settings: not installed — one sentence, «Set up the companion» (its onboarding) and «Check again»; the install command, if any, with this copy’s id',
        seen.sentence.includes('not installed') &&
          seen.buttons.join() === 'Set up the companion,Check again' &&
          (seen.commands.length === 0 || (seen.commands.length === 1 && oneLine.test(seen.commands[0]))),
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

    // ---- what a build with the demo left in this storage (demo-projects §4.10): nothing of its own is built for it ------
    // The records an example would leave where a build with the demo ran in the same folder: ledger with nothing of its
    // own (a mark, its view), tides with a link. Without a companion — and a build without the demo takes every folder for
    // the companion's —: ledger hidden until it connects (projects-offline-hide), one line in its place; tides a folder
    // that needs it, opening by its parts.
    const LEDGER = 'p_demo0ledgr';
    const TIDES = 'p_demo0tides';
    await page.evaluate(
      async ([ledger, tides]) => {
        const key = 'projects.entities';
        const registry = (await chrome.storage.local.get(key))[key] ?? {
          version: 1,
          projects: [],
          detached: [],
          aliases: {},
        };
        const example = (id, name) => ({ id, name, named: false, made: 'companion', created: 1, folders: [{ id }] });
        await chrome.storage.local.set({
          [key]: {
            ...registry,
            projects: [...registry.projects, example(ledger, 'ledger-api'), example(tides, 'tide-tracker')],
          },
          [`projects.mark.${ledger}`]: { version: 1, colour: 'green' },
          [`projects.state.${ledger}`]: { version: 1, file: null, recent: [], expanded: [] },
          [`projects.links.${tides}`]: {
            version: 1,
            links: [{ id: 'l_demotidesa', name: 'Tides', url: 'https://tides.example.com/' }],
          },
          'projects.recent': {
            version: 1,
            projects: [
              { id: ledger, name: 'ledger-api' },
              { id: tides, name: 'tide-tracker' },
            ],
          },
        });
      },
      [LEDGER, TIDES],
    );
    await open('#/projects');
    await waitState('version-mismatch', 8_000);
    // The line comes once what each project holds of its own is read, with the rows it leaves.
    const hiddenLine = await page
      .locator('[data-projects-hidden]')
      .getAttribute('data-projects-hidden', { timeout: 5_000 })
      .catch(() => null);
    const offlineRows = await page
      .locator('[data-group="folders"] .kit-projects-item-path')
      .allInnerTexts()
      .catch(() => []);
    await open(`#/projects/${TIDES}`);
    const tidesParts = await page
      .locator(`[data-project-parts="${TIDES}"][data-project-folders="offline"]`)
      .waitFor({ timeout: 10_000 })
      .then(
        () => true,
        () => false,
      );
    const tidesLinks = await page
      .locator('[data-project-links-page] li[data-project-link]')
      .first()
      .waitFor({ timeout: 10_000 })
      .then(
        () => page.locator('[data-project-links-page] li[data-project-link]').count(),
        () => 0,
      );
    check(
      'no demo, over a demo’s records: the example with nothing of its own is hidden until the companion connects, one line in its place; the one with a link is a folder that needs the companion and opens by its parts with it',
      offlineRows.length === 1 &&
        offlineRows.every(t => t === 'Folder — needs the companion') &&
        hiddenLine === '1' &&
        tidesParts &&
        tidesLinks === 1,
      JSON.stringify({ offlineRows, hiddenLine, tidesParts, tidesLinks }),
    );
    await open('#/projects');
    await waitState('version-mismatch', 8_000);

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
    // The companion's list does not name the examples' folders: they leave, as any folder it does not name.
    const swept = await until(sleep, async () => {
      const now = await page.evaluate(
        async ([ledger, tides]) => {
          const all = await chrome.storage.local.get(null);
          const registry = all['projects.entities']?.projects ?? [];
          return {
            ledger: registry.some(p => p.id === ledger),
            tides: registry.find(p => p.id === tides)?.folders.length ?? null,
            ledgerRecords: Object.keys(all).filter(k => k.endsWith(`.${ledger}`)),
            tidesLinks: all[`projects.links.${tides}`]?.links?.length ?? 0,
            recent: (all['projects.recent']?.projects ?? []).map(p => p.id),
          };
        },
        [LEDGER, TIDES],
      );
      return !now.ledger && now.tides === 0 && now.ledgerRecords.length === 0 && !now.recent.includes(LEDGER) && now;
    });
    await page.goto(`${base}#/projects`);
    const noFolder = await page
      .locator(`[data-group="no-folder"] [data-project-entity="${TIDES}"]`)
      .waitFor({ timeout: 10_000 })
      .then(
        () => true,
        () => false,
      );
    check(
      'no demo, over a demo’s records, the companion connected: the example with nothing of its own goes with its mark, view and recent row; the one with a link stays without a folder, its link kept',
      swept.ok && swept.value.tidesLinks === 1 && noFolder,
      JSON.stringify(swept.value ?? null),
    );
  } finally {
    await page?.close();
  }
  check('no demo: no console error or page error', errors.length === 0, errors.join(' | '));
};
