// «Projects» when the companion stops and comes back (D51: its server lives inside `devtabd`, so a server that fails
// ends the companion; the page sees its connection end with `not-running` and no `server.restarted` any more), in the
// built extension against the fake host (./fake-host.mjs: `stop` — the relay's last word, then the companion down for a
// while), run by scripts/e2e-projects.mjs:
//   a save in flight when the connection ends — said as not saved, the edit kept, not written again by itself, the
//     project and the open file read again once the companion is back, saved by ⌘S;
//   a long absence (the page reaches «not running») with an unsaved edit — the project, the open file and its edit stay
//     (not the example projects), and the edit, never sent, is written once the companion is back;
//   a save that reached the disk before the companion stopped — found on the disk when it is back, not written again.

/* global document, window, MutationObserver -- page.evaluate callbacks run in the page */

const PROJECT = 'p_abcdefgh23';
const PATH = 'src/new.txt';
/** The scripted repository's text of the file (./companion.mjs), and what typing « x» at the end of its line makes. */
const SEED = 'a new file\n';

export const runCompanionReconnect = async ({ page, check, shoot, sleep, command, logOf, setMode, waitState }) => {
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && (!method || r.method === method));
  const settle = () => sleep(250);
  const tree = page.getByRole('tree', { name: 'Files' });
  const frame = page.locator('iframe.kit-projects-frame');
  const shownCount = () => frame.evaluate(el => Number(el.dataset.shown ?? 0));
  const waitSave = (state, timeout = 10_000) =>
    page.waitForFunction(w => document.querySelector('.kit-projects-save')?.getAttribute('data-state') === w, state, {
      timeout,
    });
  const go = async hash => {
    await page.evaluate(h => (window.location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  };
  /** A new host with this mode: the page's port is lost and won back from a host started after it. */
  const restart = async mode => {
    setMode(mode);
    const before = logOf().filter(r => r.event === 'start').length;
    command({ exit: true });
    for (let i = 0; i < 100 && logOf().filter(r => r.event === 'start').length <= before; i++) await sleep(100);
    await sleep(300);
    await waitState(page, 'ready');
  };
  const openFile = async () => {
    await go(`#/projects/${PROJECT}`);
    // The Files view (an earlier step may have left the Commit view in its place).
    const files = page
      .locator('.kit-projects-switches')
      .getByRole('button', { name: /^Files/ })
      .and(page.locator('[aria-pressed]'));
    if ((await files.getAttribute('aria-pressed')) !== 'true') await files.click();
    await tree.locator('[data-path]').first().waitFor({ timeout: 10_000 });
    const n = await shownCount().catch(() => 0);
    await go(`#/projects/${PROJECT}/${encodeURIComponent(PATH)}`);
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await page.waitForFunction(
      n => {
        const el = document.querySelector('iframe.kit-projects-frame');
        return el && Number(el.dataset.shown ?? 0) > n && el.dataset.mode === 'file';
      },
      n,
      { timeout: 45_000 },
    );
    await waitSave('saved');
  };
  const typeInEditor = async keys => {
    const box = await frame.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 20);
    for (const key of ['End', ...keys]) await page.keyboard.press(key);
  };
  /** What the section shows now: its state, whose projects, the open file, whether its edit is unsaved. */
  const look = () =>
    page.evaluate(() => ({
      connection: document.querySelector('.kit-projects')?.getAttribute('data-connection'),
      backend: document.querySelector('.kit-projects')?.getAttribute('data-backend'),
      path: document.querySelector('.kit-projects-editor-path')?.textContent ?? null,
      modified: document.querySelector('iframe.kit-projects-frame')?.hasAttribute('data-modified') ?? false,
      save: document.querySelector('.kit-projects-save')?.getAttribute('data-state') ?? null,
      said: document.querySelector('[data-interrupted]')?.textContent ?? null,
      demo: !!document.querySelector('[role="note"]'),
    }));
  /** Every state the section passes through from now on (a recorder of this module's, whatever was there before). */
  const record = () =>
    page.evaluate(() => {
      window.__reconnectStates = [];
      const note = () => {
        const value = document.querySelector('.kit-projects')?.getAttribute('data-connection');
        if (value && window.__reconnectStates.at(-1) !== value) window.__reconnectStates.push(value);
      };
      note();
      window.__reconnectObserver?.disconnect();
      window.__reconnectObserver = new MutationObserver(note);
      window.__reconnectObserver.observe(document.body, { subtree: true, attributes: true, childList: true });
    });
  const states = () => page.evaluate(() => (window.__reconnectStates ?? []).join(' → '));
  /** The companion stops (the relay's `not-running`, then the companion down for `forMs`). */
  const stopFor = async forMs => {
    await record();
    command({ stop: { forMs } });
    await waitState(page, 'reconnecting', 10_000);
  };

  await restart({ mode: 'normal' });

  // ---- a save in flight when the connection ends: not saved, kept, not written again by itself --------------------------
  await openFile();
  command({ failNext: { method: 'file.save', code: 'internal', hang: true } });
  await settle();
  await typeInEditor(['Space', 'x']);
  await waitSave('saving', 10_000);
  let mark = logOf().length;
  await stopFor(8_000);
  await sleep(600);
  const during = await look();
  await shoot(page, 'projects-reconnect-interrupted.png');
  await waitState(page, 'ready', 30_000);
  // From the handshake of the host that answered (the page reads again at once, maybe before `ready` is seen here).
  const backAt = logOf().findLastIndex(r => r.event === 'in' && r.type === 'hello');
  // Time for anything that would write by itself (the autosave's retry is 5 s).
  await sleep(7_000);
  const after = await look();
  const reads = {
    tree: calls(backAt, 'tree.list').length,
    status: calls(backAt, 'git.status').length,
    file: calls(backAt, 'file.read').filter(c => c.params?.path === PATH).length,
    saves: calls(mark, 'file.save').length,
  };
  check(
    'reconnect: a save in flight when the companion stops — said as not saved, the edit kept; once it is back the project and the open file are read again and nothing is written by itself',
    during.save === 'interrupted' &&
      during.modified &&
      after.connection === 'ready' &&
      after.save === 'interrupted' &&
      !!after.said &&
      after.modified &&
      reads.tree >= 1 &&
      reads.status >= 1 &&
      reads.file >= 1 &&
      reads.saves === 0,
    `${JSON.stringify({ during, after, reads })}; ${await states()}`,
  );
  mark = logOf().length;
  await page.keyboard.press('ControlOrMeta+s');
  await waitSave('saved', 10_000);
  const saved = calls(mark, 'file.save');
  check(
    'reconnect: the interrupted save is written when the person saves (⌘S), from the version read',
    saved.length === 1 && saved[0].params.reason === 'explicit' && saved[0].params.text === SEED.length + 2,
    JSON.stringify(saved.map(c => c.params)),
  );

  // ---- a long absence with an unsaved edit: the project, the file and the edit stay; written once it is back -----------
  await restart({ mode: 'normal' });
  await openFile();
  mark = logOf().length;
  await stopFor(25_000);
  await typeInEditor(['Space', 'y']);
  await waitState(page, 'not-running', 40_000);
  await sleep(1_500);
  const away = await look();
  await shoot(page, 'projects-reconnect-away.png');
  await waitState(page, 'ready', 40_000);
  await waitSave('saved', 20_000);
  const back = await look();
  const written = calls(mark, 'file.save');
  check(
    'reconnect: a long absence («not running») — the companion’s project, the open file and its unsaved edit stay (not the example projects); the edit, never sent, is written once it is back',
    away.connection === 'not-running' &&
      away.backend === 'companion' &&
      away.path === PATH &&
      away.modified &&
      !away.demo &&
      back.connection === 'ready' &&
      written.length === 1 &&
      written[0].params.text === SEED.length + 2,
    `${JSON.stringify({ away, back, written: written.map(c => c.params) })}; ${await states()}`,
  );

  // ---- a save that reached the disk before the companion stopped: found there, not written again -----------------------
  await restart({ mode: 'normal' });
  await openFile();
  command({ failNext: { method: 'file.save', code: 'internal', hang: true, apply: true } });
  await settle();
  await typeInEditor(['Space', 'z']);
  await waitSave('saving', 10_000);
  // The companion that comes back finds the text on disk: what the save wrote before it stopped.
  setMode({ mode: 'normal', disk: [{ project: PROJECT, path: PATH, text: `${SEED.trimEnd()} z\n` }] });
  mark = logOf().length;
  await stopFor(8_000);
  await waitState(page, 'ready', 30_000);
  await waitSave('saved', 10_000);
  await sleep(6_000);
  const landed = await look();
  check(
    'reconnect: a save that reached the disk before the companion stopped — found on the disk once it is back, saved, not written again',
    landed.save === 'saved' && !landed.modified && calls(mark, 'file.save').length === 0,
    `${JSON.stringify(landed)}; ${calls(mark, 'file.save').length} save(s)`,
  );

  await restart({ mode: 'normal' });
};
