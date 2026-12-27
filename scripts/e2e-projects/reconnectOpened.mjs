// «Projects»: a file opened from the system (D42) when the companion stops and comes back (D51), in the built extension
// against the fake host (./fake-host.mjs: `stop` — the relay's last word, then the companion down for a while; the
// scripted companion's `opened` is its list of open files as each process starts, which the companion keeps across its
// restarts), run by scripts/e2e-projects.mjs after ./openFiles.mjs. The page holds on to the file while the companion
// is away and reads it again once it is back, as for a project's file (./reconnect.mjs):
//   a save cut off that had reached the disk — saved, not written again;
//   a save cut off that never reached the disk — still said, not written by itself, written by ⌘S;
//   an edit made while the companion was away — written once it is back;
//   the disk changed meanwhile under an unsaved edit — the conflict and its three choices;
//   the companion forgot the file meanwhile — the edit stays, read only, with why and «Copy to a scratch»;
//   the file was replaced meanwhile — the edit stays, read only, with the reason.

/* global document, window */

const FILE = 'f_0000000042';
const NAME = 'plan.md';
/** The file's text on disk, and what typing « x» at the end of its line makes. */
const SEED = '# Plan\n';
const typed = key => `# Plan ${key}\n`;
/** How long the companion is down each time: the page reconnects within the relay's wait. */
const AWAY_MS = 4_000;

export const runOpenedFileReconnect = async ({ page, check, shoot, sleep, command, logOf, setMode, waitState }) => {
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && (!method || r.method === method));
  const frame = page.locator('iframe.kit-projects-frame');
  const waitSave = (state, timeout = 15_000) =>
    page.waitForFunction(w => document.querySelector('.kit-projects-save')?.getAttribute('data-state') === w, state, {
      timeout,
    });
  /** A companion that keeps the file in its list (`spec`: its text on disk now, its mode and reason). */
  const companionWith = spec => ({
    mode: 'normal',
    openFiles: true,
    opened: spec ? [{ file: FILE, name: NAME, ...spec }] : [],
  });
  /** A new host: the page's port is lost and won back from a host started after it. */
  const restart = async mode => {
    setMode(mode);
    const before = logOf().filter(r => r.event === 'start').length;
    command({ exit: true });
    for (let i = 0; i < 100 && logOf().filter(r => r.event === 'start').length <= before; i++) await sleep(100);
    await sleep(300);
    await waitState(page, 'ready');
  };
  /** What an earlier check left unsaved is dropped, as the person would: each check starts from the file alone. */
  const dropUnsaved = async () => {
    await sleep(500);
    const drop = page.locator('[data-unsaved]').getByRole('button', { name: 'Discard', exact: true });
    while (await drop.count()) await drop.first().click();
  };
  /** The file opened afresh (from the section's list page, so the view starts new) from a companion just started. */
  const openFile = async () => {
    await page.evaluate(h => (window.location.hash = h), '#/projects');
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await dropUnsaved();
    await restart(companionWith({ text: SEED }));
    await page.evaluate(h => (window.location.hash = h), `#/projects/files/${FILE}`);
    await page.getByRole('heading', { name: NAME, level: 1 }).waitFor({ timeout: 15_000 });
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await page.waitForFunction(
      () => Number(document.querySelector('iframe.kit-projects-frame')?.dataset.shown ?? 0) > 0,
      null,
      { timeout: 45_000 },
    );
    await waitSave('saved');
    return logOf().length;
  };
  const typeInEditor = async keys => {
    const box = await frame.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 20);
    for (const key of ['End', ...keys]) await page.keyboard.press(key);
  };
  /** What the view shows now. */
  const look = () =>
    page.evaluate(() => ({
      connection: document.querySelector('.kit-projects')?.getAttribute('data-connection'),
      title: document.querySelector('.kit-projects-bar-title')?.textContent ?? null,
      modified: document.querySelector('iframe.kit-projects-frame')?.hasAttribute('data-modified') ?? false,
      save: document.querySelector('.kit-projects-save')?.getAttribute('data-state') ?? null,
      interrupted: !!document.querySelector('[data-interrupted]'),
      conflict: [...document.querySelectorAll('.kit-projects-conflict button')].map(b => b.textContent),
      kept: document.querySelector('[data-edit-kept]')?.getAttribute('data-edit-kept') ?? null,
      keptSaid: document.querySelector('[data-edit-kept]')?.textContent ?? null,
      readOnly: document.querySelector('[data-read-only]')?.textContent ?? null,
      copy: [...document.querySelectorAll('.kit-projects-bar-actions button')].some(b =>
        b.textContent.includes('Copy to a scratch'),
      ),
      card: document.querySelector('.kit-projects-card')?.textContent ?? null,
    }));
  /** The companion stops; while it is away it starts again as `next` (the list it keeps, the disk as it is then). */
  const stopAndBack = async (next, during) => {
    setMode(next);
    command({ stop: { forMs: AWAY_MS } });
    await waitState(page, 'reconnecting', 10_000);
    const away = await look();
    await during?.();
    await waitState(page, 'ready', 30_000);
    return away;
  };
  const back = () => logOf().findLastIndex(r => r.event === 'in' && r.type === 'hello');

  let mark;
  let after;
  // ---- a save cut off that had reached the disk: saved, not written again --------------------------------------------
  mark = await openFile();
  command({ failNext: { method: 'openFile.save', code: 'internal', hang: true, apply: true } });
  await sleep(250);
  await typeInEditor(['Space', 'a']);
  await waitSave('saving');
  const heldOn = await stopAndBack(companionWith({ text: typed('a') }));
  await shoot(page, 'open-files-reconnect-held.png');
  let backAt = back();
  await waitSave('saved');
  await sleep(6_000);
  after = await look();
  check(
    'opened file, companion back: a save cut off that had reached the disk — held meanwhile (the file, its edit, «not saved»), read again, saved, not written again',
    heldOn.title === NAME &&
      heldOn.save === 'interrupted' &&
      heldOn.modified &&
      after.save === 'saved' &&
      !after.modified &&
      calls(backAt, 'openFile.read').length >= 1 &&
      calls(mark, 'openFile.save').length === 1,
    JSON.stringify({ heldOn, after, saves: calls(mark, 'openFile.save').length }),
  );

  // ---- a save cut off that never reached the disk: still said, not written by itself, ⌘S writes it -------------------
  mark = await openFile();
  command({ failNext: { method: 'openFile.save', code: 'internal', hang: true } });
  await sleep(250);
  await typeInEditor(['Space', 'b']);
  await waitSave('saving');
  await stopAndBack(companionWith({ text: SEED }));
  backAt = back();
  await sleep(7_000);
  after = await look();
  const cut = calls(mark, 'openFile.save').length;
  await shoot(page, 'open-files-reconnect-interrupted.png');
  const before = logOf().length;
  await page.keyboard.press('ControlOrMeta+s');
  await waitSave('saved');
  const saved = calls(before, 'openFile.save');
  check(
    'opened file, companion back: a save cut off that never reached the disk — read again, still said as not saved, not written by itself; ⌘S writes it',
    after.save === 'interrupted' &&
      after.interrupted &&
      after.modified &&
      calls(backAt, 'openFile.read').length >= 1 &&
      cut === 1 &&
      saved.length === 1 &&
      saved[0].params.text === typed('b').length,
    JSON.stringify({ after, cut, saved: saved.map(c => c.params) }),
  );

  // ---- an edit made while the companion was away: written once it is back --------------------------------------------
  mark = await openFile();
  await stopAndBack(companionWith({ text: SEED }), () => typeInEditor(['Space', 'c']));
  await waitSave('saved');
  // The view's own mark goes a moment after the line says «saved»; one that stays is what the check below finds.
  await frame
    .and(page.locator(':not([data-modified])'))
    .waitFor({ timeout: 5_000 })
    .catch(() => undefined);
  after = await look();
  const written = calls(mark, 'openFile.save');
  check(
    'opened file, companion back: an edit made while it was away — kept, written once it is back',
    after.save === 'saved' && !after.modified && written.length === 1 && written[0].params.text === typed('c').length,
    JSON.stringify({ after, written: written.map(c => c.params) }),
  );

  // ---- the disk changed meanwhile under an unsaved edit: the conflict and its three choices ---------------------------
  mark = await openFile();
  command({ failNext: { method: 'openFile.save', code: 'internal', hang: true } });
  await sleep(250);
  await typeInEditor(['Space', 'd']);
  await waitSave('saving');
  await stopAndBack(companionWith({ text: `${SEED}\n- theirs` }));
  await waitSave('conflict');
  after = await look();
  await shoot(page, 'open-files-reconnect-conflict.png');
  const conflictSaves = calls(mark, 'openFile.save').length;
  await page.locator('.kit-projects-conflict').getByRole('button', { name: 'Keep mine' }).click();
  await waitSave('saved');
  const kept = calls(mark, 'openFile.save');
  check(
    'opened file, companion back: the disk changed meanwhile under an unsaved edit — the conflict and its three choices; «Keep mine» writes it',
    after.conflict.join('|') === 'Keep mine|Apply the external change|Show the comparison' &&
      after.modified &&
      conflictSaves === 1 &&
      kept.length === 2 &&
      kept[1].params.text === typed('d').length,
    JSON.stringify({ after, kept: kept.map(c => c.params) }),
  );

  // ---- the companion forgot the file meanwhile: the edit stays, read only, with why -----------------------------------
  mark = await openFile();
  command({ failNext: { method: 'openFile.save', code: 'internal', hang: true } });
  await sleep(250);
  await typeInEditor(['Space', 'e']);
  await waitSave('saving');
  await stopAndBack(companionWith(null));
  await page.locator('[data-edit-kept="gone"]').waitFor({ timeout: 15_000 });
  await sleep(1_000);
  after = await look();
  await shoot(page, 'open-files-reconnect-gone.png');
  check(
    'opened file, companion back: the companion forgot the file meanwhile — the edit stays, read only, with why and «Copy to a scratch»; nothing replaces it',
    after.kept === 'gone' &&
      after.keptSaid === 'Your edit was not saved. It stays here, read only, so that you can copy it.' &&
      after.readOnly === 'This file is not in the list any more. Open it again from your computer.' &&
      after.title === NAME &&
      after.copy &&
      after.card === null &&
      after.modified &&
      calls(mark, 'openFile.save').length === 1,
    JSON.stringify(after),
  );

  // ---- the file was replaced meanwhile: the edit stays, read only, with the reason ------------------------------------
  mark = await openFile();
  await stopAndBack(companionWith({ text: SEED, mode: 'read', reason: 'replaced' }), () =>
    typeInEditor(['Space', 'f']),
  );
  await page.locator('[data-edit-kept="read-only"]').waitFor({ timeout: 15_000 });
  await sleep(1_000);
  after = await look();
  await shoot(page, 'open-files-reconnect-replaced.png');
  check(
    'opened file, companion back: the file was replaced meanwhile — the edit stays, read only, with the reason and «Copy to a scratch»; nothing replaces it',
    after.kept === 'read-only' &&
      (after.readOnly ?? '').startsWith('Read only: the file was replaced') &&
      after.copy &&
      after.modified &&
      calls(mark, 'openFile.save').every(c => c.params.text === typed('f').length),
    `${JSON.stringify(after)}; ${JSON.stringify(calls(mark, 'openFile.save').map(c => c.params))}`,
  );

  await page.evaluate(h => (window.location.hash = h), '#/projects');
  await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await restart({ mode: 'normal' });
};
