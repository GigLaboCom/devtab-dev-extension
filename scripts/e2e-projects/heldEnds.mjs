// «Projects» when the page holds on to a companion that stopped (D51) and it does not come back by itself, in the built
// extension against the fake host (./fake-host.mjs: `stop` — the relay's last word, then the companion down), run by
// scripts/e2e-projects.mjs after ./reconnectOpened.mjs:
//   the companion removed while it is away (the host's manifest gone: Chrome finds no host, «not installed») — a
//     project's file and a file opened from the system keep their unsaved edit, the page says it holds them and how to
//     check again; installed and started again, «Check again» connects and the edit is written;
//   the permission taken back while it is away («no permission») — the project's file keeps its edit, the page says it
//     holds it beside «Connect the companion», and the page can still open a port once the permission is back (no
//     reload that would lose the edit).
// Returns the page the run goes on with: the permission is given back by reloading the extension, which closes its
// pages.

/* global document, window, chrome */

import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const PROJECT = 'p_abcdefgh23';
const PATH = 'src/new.txt';
/** The scripted repository's text of the file (./companion.mjs). */
const SEED = 'a new file\n';
const FILE = 'f_0000000042';
const NAME = 'plan.md';
const OPENED_SEED = '# Plan\n';
/** Long enough for every check here: the companion comes back only when the check says so. */
const AWAY_MS = 600_000;

export const runHeldEnds = async ({
  page,
  open,
  grant,
  registerHost,
  host,
  profile,
  hostName,
  check,
  shoot,
  sleep,
  command,
  logOf,
  setMode,
  waitState,
}) => {
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && (!method || r.method === method));
  const companion = { mode: 'normal', openFiles: true, opened: [{ file: FILE, name: NAME, text: OPENED_SEED }] };
  const manifest = join(profile, 'NativeMessagingHosts', `${hostName}.json`);
  const downUntil = join(host, 'down-until');
  let tree = page.getByRole('tree', { name: 'Files' });
  let frame = page.locator('iframe.kit-projects-frame');
  const bind = p => {
    page = p;
    tree = page.getByRole('tree', { name: 'Files' });
    frame = page.locator('iframe.kit-projects-frame');
  };
  const waitSave = (state, timeout = 15_000) =>
    page.waitForFunction(w => document.querySelector('.kit-projects-save')?.getAttribute('data-state') === w, state, {
      timeout,
    });
  const go = async hash => {
    await page.evaluate(h => (window.location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  };
  /** A new host with the companion of this module: the page's port is lost and won back. */
  const restart = async () => {
    setMode(companion);
    const before = logOf().filter(r => r.event === 'start').length;
    command({ exit: true });
    for (let i = 0; i < 100 && logOf().filter(r => r.event === 'start').length <= before; i++) await sleep(100);
    await sleep(300);
    await waitState(page, 'ready');
  };
  const shownAfter = n =>
    page.waitForFunction(
      n => {
        const el = document.querySelector('iframe.kit-projects-frame');
        return el && Number(el.dataset.shown ?? 0) > n && el.dataset.mode === 'file';
      },
      n,
      { timeout: 45_000 },
    );
  const openProjectFile = async () => {
    await go(`#/projects/${PROJECT}`);
    const files = page
      .locator('.kit-projects-switches')
      .getByRole('button', { name: /^Files/ })
      .and(page.locator('[aria-pressed]'));
    if ((await files.getAttribute('aria-pressed')) !== 'true') await files.click();
    await tree.locator('[data-path]').first().waitFor({ timeout: 10_000 });
    // A project opened anew goes back to the file it was left at, in a new frame that counts from none: asked for the
    // same file again, it shows nothing more.
    const again = await page.evaluate(() => window.location.hash);
    const n = again.endsWith(`/${encodeURIComponent(PATH)}`)
      ? 0
      : await frame.evaluate(el => Number(el.dataset.shown ?? 0)).catch(() => 0);
    await go(`#/projects/${PROJECT}/${encodeURIComponent(PATH)}`);
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await shownAfter(n);
    await waitSave('saved');
  };
  /** What an earlier check left unsaved is dropped, as the person would: each check starts from the file alone. */
  const dropUnsaved = async () => {
    await sleep(500);
    const drop = page.locator('[data-unsaved]').getByRole('button', { name: 'Discard', exact: true });
    while (await drop.count()) await drop.first().click();
  };
  const openOpenedFile = async () => {
    await go('#/projects');
    await dropUnsaved();
    await go(`#/projects/files/${FILE}`);
    await page.getByRole('heading', { name: NAME, level: 1 }).waitFor({ timeout: 15_000 });
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await shownAfter(0);
    await waitSave('saved');
  };
  const typeInEditor = async keys => {
    const box = await frame.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 20);
    for (const key of ['End', ...keys]) await page.keyboard.press(key);
  };
  /** What the person sees now. */
  const look = () =>
    page.evaluate(() => {
      const section = document.querySelector('.kit-projects');
      const bar = document.querySelector('.kit-projects-connection');
      return {
        connection: section?.getAttribute('data-connection') ?? null,
        backend: section?.getAttribute('data-backend') ?? null,
        hash: window.location.hash,
        bar: bar?.textContent ?? null,
        held: !!bar?.querySelector('[data-held]'),
        buttons: [...(bar?.querySelectorAll('button') ?? [])].map(b => b.textContent),
        path: document.querySelector('.kit-projects-editor-path')?.textContent ?? null,
        title: document.querySelector('.kit-projects-bar-title')?.textContent ?? null,
        editor: !!document.querySelector('iframe.kit-projects-frame'),
        modified: document.querySelector('iframe.kit-projects-frame')?.hasAttribute('data-modified') ?? false,
        save: document.querySelector('.kit-projects-save')?.getAttribute('data-state') ?? null,
        notes: [...document.querySelectorAll('.kit-projects-note, [role="note"]')].map(n => n.textContent),
        projects: [...document.querySelectorAll('.kit-projects-item-name')].map(n => n.textContent),
      };
    });
  /** The companion stops and stays away; the page holds on to it («not running», held). */
  const stopAndHold = async () => {
    command({ stop: { forMs: AWAY_MS } });
    await waitState(page, 'reconnecting', 10_000);
    await waitState(page, 'not-running', 40_000);
  };
  /** The companion installed and started again: its host's manifest back, nothing keeps it down. */
  const reinstall = () => {
    rmSync(downUntil, { force: true });
    setMode(companion);
    registerHost();
  };
  const checkAgain = () =>
    page.getByRole('group', { name: 'Companion' }).getByRole('button', { name: 'Check again' }).click();

  // ---- the companion removed while it is away: a project's file -----------------------------------------------------
  await restart();
  await openProjectFile();
  let mark = logOf().length;
  await stopAndHold();
  await typeInEditor(['Space', 'r']);
  await sleep(1_500);
  rmSync(manifest);
  // The next automatic try (every 5 s) finds no host.
  await waitState(page, 'not-installed', 15_000);
  await sleep(1_500);
  const removed = await look();
  await shoot(page, 'projects-held-ends-not-installed.png');
  reinstall();
  await checkAgain();
  await waitState(page, 'ready', 20_000);
  await waitSave('saved', 20_000).catch(() => undefined);
  const removedBack = await look();
  const removedSaves = calls(mark, 'file.save');
  check(
    'held ends: the companion removed while away — the project’s file and its unsaved edit stay with «not installed», the page says it holds them; reinstalled, «Check again» connects and writes the edit',
    removed.connection === 'not-installed' &&
      removed.backend === 'companion' &&
      removed.path === PATH &&
      removed.modified &&
      removed.held &&
      removed.buttons.includes('Check again') &&
      removedBack.connection === 'ready' &&
      removedSaves.length === 1 &&
      removedSaves[0].params.text === SEED.length + 2,
    JSON.stringify({ removed, removedBack, saves: removedSaves.map(c => c.params) }),
  );

  // ---- an edit that could not be written, and the section left (docs: tasks/diff-edits.done.md) ------------------------
  await restart();
  await openProjectFile();
  mark = logOf().length;
  await stopAndHold();
  await typeInEditor(['Space', 'u']);
  await sleep(1_500);
  await page.evaluate(() => (window.location.hash = '#/compare'));
  await page.locator('.kit-projects').waitFor({ state: 'detached', timeout: 15_000 });
  await sleep(1_500);
  const asked = [];
  const onDialog = dialog => {
    asked.push(dialog.type());
    void dialog.dismiss();
  };
  page.on('dialog', onDialog);
  await page.reload({ timeout: 3_000 }).catch(() => undefined);
  page.off('dialog', onDialog);
  await page.evaluate(h => (window.location.hash = h), `#/projects/${PROJECT}/${encodeURIComponent(PATH)}`);
  await page.locator('[data-unsaved]').waitFor({ timeout: 15_000 });
  const listed = await page.locator('[data-unsaved]').innerText();
  await shoot(page, 'projects-unsaved-listed.png');
  reinstall();
  await page
    .getByRole('button', { name: 'Check again' })
    .click({ timeout: 3_000 })
    .catch(() => undefined);
  await waitState(page, 'ready', 20_000);
  await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
  await waitSave('saved', 20_000).catch(() => undefined);
  const left = await look();
  const leftSaves = calls(mark, 'file.save').filter(c => c.params.text >= SEED.length + 2);
  const still = await page.locator('[data-unsaved]').getByText('new.txt').count();
  check(
    'held ends: an edit the companion could not take, the section left — listed as not saved, a reload asks first, and back in the file it is in the editor again and written once',
    asked.includes('beforeunload') &&
      listed.includes(PATH.slice(PATH.lastIndexOf('/') + 1)) &&
      left.save === 'saved' &&
      leftSaves.length === 1 &&
      still === 0,
    JSON.stringify({ asked, listed, left, saves: leftSaves.map(c => c.params), still }),
  );

  // ---- the companion removed while it is away: a file opened from the system ------------------------------------------
  await restart();
  await openOpenedFile();
  mark = logOf().length;
  await stopAndHold();
  await typeInEditor(['Space', 'r']);
  await sleep(1_500);
  rmSync(manifest);
  await waitState(page, 'not-installed', 15_000);
  await sleep(1_500);
  const removedOpened = await look();
  await shoot(page, 'open-files-held-ends-not-installed.png');
  reinstall();
  await checkAgain();
  await waitState(page, 'ready', 20_000);
  await waitSave('saved', 20_000).catch(() => undefined);
  const removedOpenedBack = await look();
  const openedSaves = calls(mark, 'openFile.save');
  check(
    'held ends: the companion removed while away — the opened file and its unsaved edit stay with «not installed», the page says it holds them; reinstalled, «Check again» connects and writes the edit',
    removedOpened.connection === 'not-installed' &&
      removedOpened.title === NAME &&
      removedOpened.modified &&
      removedOpened.held &&
      removedOpenedBack.connection === 'ready' &&
      openedSaves.length === 1 &&
      openedSaves[0].params.text === OPENED_SEED.length + 2,
    JSON.stringify({ removedOpened, removedOpenedBack, saves: openedSaves.map(c => c.params) }),
  );

  // ---- the permission taken back while it is away: a project's file ----------------------------------------------------
  await restart();
  await openProjectFile();
  await stopAndHold();
  await typeInEditor(['Space', 'p']);
  await sleep(1_500);
  await page.evaluate(() => chrome.permissions.remove({ permissions: ['nativeMessaging'] }));
  await waitState(page, 'no-permission', 10_000);
  await sleep(1_500);
  const revoked = await look();
  const port = await page.evaluate(() => typeof chrome.runtime.connectNative);
  await shoot(page, 'projects-held-ends-no-permission.png');
  check(
    'held ends: the permission taken back while away — the project’s file and its unsaved edit stay with «Connect the companion», the page says it holds them; it can still open a port once the permission is back',
    revoked.connection === 'no-permission' &&
      revoked.backend === 'companion' &&
      revoked.path === PATH &&
      revoked.modified &&
      revoked.held &&
      revoked.buttons.includes('Connect the companion') &&
      port === 'function',
    JSON.stringify({ revoked, connectNative: port }),
  );

  // Back as the run had it: the permission given back (the extension reloaded, its pages closed), the companion up.
  rmSync(downUntil, { force: true });
  if (!existsSync(manifest)) registerHost();
  setMode({ mode: 'normal' });
  await page.close();
  await grant();
  bind(await open('#/projects'));
  await waitState(page, 'ready', 15_000);
  return page;
};
