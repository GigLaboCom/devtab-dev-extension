// «Projects» with a companion of stage 7 (the companion's specification §12, row 7.5), in the built extension against
// the fake host (./fake-host.mjs, the scripted companion of ./companion.mjs), run by scripts/e2e-projects.mjs: a
// file's history opened in «Compare code» next to the current file, edited there and saved back into the project
// through a connection of its own; a file's points with its commits; a restore asked with the comparison shown, written
// from the version shown, and undone; the stretch the companion did not watch, told by its event; the project's feed
// with its deleted files and a deleted file's history; a file a commit deleted, whose points without a text the
// companion names (`content`); clearing the history answered with the command for Terminal; then a companion of stage
// 6, whose feeds read while restoring and clearing are inactive and never sent, and one older than `content`, whose
// moments without a text are known by their labels; then a point compared with the previous one (research
// local-history §9 item 14, `runComparePrevious`) on a fresh companion; before it, labels (history-labels, `runLabels`)
// and a companion without them, never asked for `marks`; after it, a file's history across a rename on the page
// (history-rename-follow, `runRenames`) and a companion without it, never sent `renames`; then the copies of one action
// as one entry and the marks of the companion's git operations (history-groups-git-marks, `runGroups`) and a companion
// without `history.group`. Screenshots of the new states, light and dark, wide and narrow.
//
// `runHistoryFree` looks at the same history in the free build (D96), in the page ./openFiles.mjs opened for it: «Copy
// text» where «Restore…» would stand, one quiet line about Pro, a deleted file's words, no `history.restore` sent; and a
// label put from the terminal, read there, with «Put label…» saying in one line that labels are part of Pro; and a
// file renamed on the page: its feed as before, with one line where it was renamed, the old name among the deleted
// files, and `renames` never sent.

/* global document, location -- page.evaluate callbacks run in the page */

import { MOD } from '../e2e-platform.mjs';

const PROJECT = 'p_abcdefgh23';

/** The four looks of one state: light and dark, wide and narrow (the page follows the system's scheme). */
const shotsOf = (page, shoot, sleep) => async name => {
  for (const [scheme, width] of [
    ['light', 1440],
    ['light', 860],
    ['dark', 1440],
    ['dark', 860],
  ]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width, height: 900 });
    await sleep(350);
    await shoot(page, `projects-${name}-${scheme}-${width === 1440 ? 'wide' : 'narrow'}.png`);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await sleep(200);
};

export const runCompanionHistory = async ({ page, check, shoot, sleep, command, logOf, setMode, waitState }) => {
  const shots = shotsOf(page, shoot, sleep);
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && (!method || r.method === method));
  const frame = page.locator('iframe.kit-projects-frame');
  const history = page.getByRole('region', { name: 'History' });
  const labels = () => history.locator('.kit-projects-point-label').allInnerTexts();
  const row = label =>
    history
      .locator('.kit-projects-point')
      .filter({ has: page.locator('.kit-projects-point-label', { hasText: label }) });
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  };
  /** A fresh companion (a new host, its repository as the vectors saw it), as a lost port brings. */
  const freshHost = async mode => {
    setMode(mode);
    command({ exit: true });
    await page.waitForFunction(
      () => document.querySelector('.kit-projects')?.getAttribute('data-connection') === 'reconnecting',
      null,
      { timeout: 10_000 },
    );
    await waitState(page, 'ready');
  };
  const openFile = async path => {
    await go(`#/projects/${PROJECT}`);
    await go(`#/projects/${PROJECT}/${encodeURIComponent(path)}`);
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await page.locator('.kit-projects-save[data-state="saved"]').waitFor({ timeout: 15_000 });
  };
  const openWithHistory = async path => {
    await openFile(path);
    await page.getByRole('button', { name: 'Show history', exact: true }).click();
    await history.locator('.kit-projects-point').first().waitFor({ timeout: 10_000 });
  };
  const typeInEditor = async keys => {
    const box = await frame.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 20);
    for (const key of ['End', ...keys]) await page.keyboard.press(key);
  };

  await freshHost({ mode: 'normal' });

  // ---- «Open in Compare code»: the version and the current file; the current side saved back into the project -----
  await openWithHistory('docs/readme.md');
  const fileLabels = await labels();
  const commitMarks = await history.locator('.kit-projects-point[data-source="commit"] .kit-projects-mark').count();
  check(
    'projects: a file’s history (history.file) — the server’s point and the commits that changed it, marked',
    fileLabels.join('|') === 'External change|Second commit|First commit' && commitMarks === 2,
    `${fileLabels.join(' | ')}; ${commitMarks} commit marks`,
  );
  const proLines = await history.locator('[data-history="pro"]').count();
  check('projects: in Pro the History bar says nothing about Pro (D96)', proLines === 0, `${proLines} lines`);
  const hostsBefore = new Set(
    logOf()
      .filter(r => r.event === 'start')
      .map(r => r.pid),
  );
  let mark = logOf().length;
  await row('External change').getByRole('button', { name: 'Open in Compare code' }).click();
  await page.waitForFunction(() => location.hash === '#/compare', null, { timeout: 10_000 });
  await page.waitForFunction(
    () => {
      const el = document.querySelector('.kit-compare-counts');
      return el?.dataset.viewerState === 'ready' && Number(el.dataset.shown) > 0;
    },
    null,
    { timeout: 45_000 },
  );
  const side = side => page.locator(`.kit-compare-side[data-side="${side}"]`);
  const names = [
    await side('old').locator('.kit-compare-side-name').innerText(),
    await side('new').locator('.kit-compare-side-name').innerText(),
  ];
  const projectBadge = await side('new').locator('[data-badge="project"]').count();
  await side('new').locator('[data-action="edit"]').click();
  await sleep(300);
  const compareFrame = page.locator('iframe.kit-compare-frame');
  const box = await compareFrame.boundingBox();
  await page.mouse.click(box.x + box.width * 0.75, box.y + 24);
  for (const key of ['End', 'Z']) await page.keyboard.press(key);
  await side('new').locator('[data-badge="modified"]').waitFor({ timeout: 10_000 });
  await side('new').locator('[data-action="save"]').click();
  await page.locator('.kit-compare-notice', { hasText: 'Saved readme.md.' }).waitFor({ timeout: 20_000 });
  const saves = calls(mark, 'file.save');
  const saverHost = saves.at(-1)?.pid;
  await sleep(600);
  // Over the extension's one connection (the service worker's): no host of its own, and the host stays.
  const saverEnded = logOf().some(r => r.pid === saverHost && r.event === 'stdin-end');
  await shoot(page, 'projects-history-compare-saved-light-wide.png');
  check(
    'projects: «Open in Compare code» — the version on the left, the current file on the right as the project’s file; edited there, Save writes it back (file.save from the version shown, over the extension’s one connection — no port of its own)',
    names[0].startsWith('readme.md (External change') &&
      names[1] === 'readme.md' &&
      projectBadge === 1 &&
      saves.length === 1 &&
      saves[0].params.path === 'docs/readme.md' &&
      typeof saves[0].params.baseHash === 'string' &&
      hostsBefore.has(saverHost) &&
      !saverEnded,
    `${names.join(' ↔ ')}; ${JSON.stringify(saves.map(s => ({ pid: s.pid, ...s.params })))}; ended ${saverEnded}`,
  );

  // ---- a restore, asked with the comparison shown, written from the version shown, undone ---------------------------
  await openFile('src/new.txt');
  await typeInEditor(['X']);
  await page.locator('.kit-projects-save[data-state="saved"]').waitFor({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Show history', exact: true }).click();
  await row('Before edit').first().waitFor({ timeout: 10_000 });
  mark = logOf().length;
  await row('Before edit').first().getByRole('button', { name: 'Restore…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Restore this version?' });
  await dialog.waitFor({ timeout: 10_000 });
  await page.waitForFunction(() => document.querySelector('iframe.kit-projects-frame')?.dataset.mode === 'diff', null, {
    timeout: 20_000,
  });
  const body = await dialog.innerText();
  await shots('history-restore');
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  await history.getByText('Restored. The version it replaced is in the history.').waitFor({ timeout: 10_000 });
  const restore = calls(mark, 'history.restore').at(-1);
  const read = calls(mark, 'file.read').find(r => r.params?.path === 'src/new.txt');
  await row('Before restore').first().waitFor({ timeout: 10_000 });
  await shots('history-restored');
  check(
    'projects: a restore asks with the comparison in the editor, sends the version shown (currentHash), and the companion’s «Before restore» appears',
    body.includes('The current version is kept in the history.') &&
      restore?.params.path === 'src/new.txt' &&
      typeof restore?.params.currentHash === 'string' &&
      !!read,
    `${body.replace(/\s+/g, ' ')}; ${JSON.stringify(restore?.params)}`,
  );
  mark = logOf().length;
  await history.getByRole('button', { name: 'Undo restore' }).click();
  await history.getByText('The restore is undone.').waitFor({ timeout: 10_000 });
  const undo = calls(mark, 'history.restore').at(-1);
  check(
    'projects: «Undo restore» restores the companion’s copy of what was replaced, from the version the restore wrote',
    undo?.params.point?.startsWith('c:') && typeof undo?.params.currentHash === 'string',
    JSON.stringify(undo?.params),
  );

  // ---- a refusal of the write policy, in the page's words ------------------------------------------------------------
  command({ failNext: { method: 'history.restore', code: 'protected-path', data: { rule: 'read-only-file' } } });
  await sleep(200);
  await row('Before edit').first().getByRole('button', { name: 'Restore…' }).click();
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  const refused = await history.locator('[data-said="restore"]').innerText({ timeout: 10_000 });
  check(
    'projects: a refused restore is said in the page’s words (protected-path, read-only-file)',
    refused.includes('The file is read only on disk.'),
    refused,
  );

  // ---- the stretch the companion did not watch, told by its event ----------------------------------------------------
  command({
    gap: { project: PROJECT, from: Date.now() - 6 * 3_600_000, to: Date.now() - 3_600_000, paths: 1 },
  });
  const gap = await history.locator('[data-gap]').first().innerText({ timeout: 10_000 });
  await shots('history-gap');
  check(
    'projects: `history.gap` — the history says it may be incomplete, and from when to when',
    /^The history may be incomplete: the companion was not running from .+ to .+\.$/.test(gap),
    gap,
  );
  // A newer stretch noted while the companion ran (`cause: "lost-events"`) says so; the one before keeps its words.
  command({
    gap: {
      project: PROJECT,
      from: Date.now() - 50 * 60_000,
      to: Date.now() - 30 * 60_000,
      paths: 2,
      cause: 'lost-events',
    },
  });
  const lost = history.locator('[data-gap]', { hasText: 'the system did not report some file changes' });
  await lost.waitFor({ timeout: 10_000 });
  const gaps = await history.locator('[data-gap]').allInnerTexts();
  check(
    'projects: `history.gap` with `cause: "lost-events"` — the history says the system did not report some changes',
    gaps.length === 2 &&
      /^The history may be incomplete: the system did not report some file changes from .+ to .+\.$/.test(gaps[0]) &&
      gaps[1] === gap,
    JSON.stringify(gaps),
  );

  // ---- the project's feed, its deleted files, a deleted file's history ------------------------------------------------
  await history.getByRole('radio', { name: 'Project' }).click();
  const deleted = history.getByRole('group', { name: 'Deleted files' });
  await deleted.waitFor({ timeout: 10_000 });
  const projectRows = await history.locator('.kit-projects-point:not([data-deleted])').count();
  await shots('history-project');
  await deleted.getByRole('button', { name: 'History of gone.txt, deleted' }).click();
  await history.locator('[data-deleted-subject]').waitFor({ timeout: 10_000 });
  // Another feed is not shown until it is read: wait for the deleted file's own points.
  await row('Deleted while away').waitFor({ timeout: 10_000 });
  const goneLabels = await labels();
  const noText = await row('Deleted while away').innerText();
  await shots('history-deleted');
  check(
    'projects: the project’s feed (history.project) with its deleted files; a deleted file’s history — a moment kept without its text offers nothing to open',
    projectRows > 0 &&
      goneLabels.join('|') === 'Deleted while away|Saved' &&
      noText.includes('No version kept') &&
      (await row('Deleted while away').getByRole('button').count()) === 0 &&
      (await row('Saved').getByRole('button', { name: 'Restore…' }).count()) === 1,
    `${projectRows} points; ${goneLabels.join(' | ')}`,
  );

  // ---- a file a commit deleted: the points without a text are the companion's word (`content`), not a label --------
  await history.getByRole('radio', { name: 'Project' }).click();
  await deleted.getByRole('button', { name: 'History of retired.txt, deleted' }).click();
  await row('Add retired.txt').waitFor({ timeout: 10_000 });
  const retiredLabels = await labels();
  const textless = [];
  for (const label of ['Remove retired.txt', 'Before rollback'])
    textless.push({
      label,
      none: (await row(label).getAttribute('data-text')) === 'none',
      said: (await row(label).innerText()).includes('No version kept'),
      buttons: await row(label).getByRole('button').count(),
    });
  check(
    'projects: a file a commit deleted — the deleting commit and a copy kept without its text say «No version kept» by the companion’s `content` and offer nothing; the commit that added it can be restored',
    retiredLabels.join('|') === 'Remove retired.txt|Before rollback|Add retired.txt' &&
      textless.every(t => t.none && t.said && t.buttons === 0) &&
      (await row('Add retired.txt').getByRole('button', { name: 'Restore…' }).count()) === 1,
    `${retiredLabels.join(' | ')}; ${JSON.stringify(textless)}`,
  );

  // ---- clearing: the companion without its window answers with the command ----------------------------------------
  await history.getByRole('radio', { name: 'Project' }).click();
  mark = logOf().length;
  await history.getByRole('button', { name: 'Clear history…' }).click();
  const purge = history.locator('[data-said="purge"]');
  const command_ = await purge.locator('[data-command]').innerText({ timeout: 10_000 });
  const copy = await purge.getByRole('button', { name: /^Copy the command/ }).count();
  await shots('history-purge');
  check(
    'projects: «Clear history…» asks the companion (history.requestPurge); without its window — its command for Terminal, verbatim, with Copy',
    command_ === 'devtab history purge ~/fx/repo' &&
      copy === 1 &&
      (await purge.getAttribute('data-tone')) === 'info' &&
      calls(mark, 'history.requestPurge').length === 1,
    command_,
  );

  // ---- a companion of stage 6: the feeds read; restore and clearing inactive, never sent ---------------------------
  await freshHost({ mode: 'normal', methods: 'stage6' });
  mark = logOf().length;
  await openWithHistory('docs/readme.md');
  const quiet = await history.locator('[data-history="quiet"]').innerText({ timeout: 10_000 });
  const restoreButtons = await history.getByRole('button', { name: 'Restore…' }).count();
  await history.getByRole('radio', { name: 'Project' }).click();
  await history.locator('.kit-projects-point').first().waitFor({ timeout: 10_000 });
  const clearButtons = await history.getByRole('button', { name: 'Clear history…' }).count();
  await shots('history-older-companion');
  check(
    'projects: a companion of stage 6 — the history reads; restoring and clearing inactive with one sentence; neither sent',
    quiet === 'This companion cannot restore versions or clear the history yet.' &&
      restoreButtons === 0 &&
      clearButtons === 0 &&
      calls(mark, 'history.restore').length === 0 &&
      calls(mark, 'history.requestPurge').length === 0,
    quiet,
  );

  // ---- a companion older than `content` and the full `welcome.limits`: labels tell, pages of 100 -------------------
  await freshHost({ mode: 'normal', contentFlag: false });
  mark = logOf().length;
  await openWithHistory('docs/readme.md');
  await history.getByRole('radio', { name: 'Project' }).click();
  await deleted.waitFor({ timeout: 10_000 });
  const firstPage = calls(mark, 'history.project').find(c => c.params.since === undefined);
  await deleted.getByRole('button', { name: 'History of gone.txt, deleted' }).click();
  await row('Deleted while away').waitFor({ timeout: 10_000 });
  const olderNoText = await row('Deleted while away').innerText();
  check(
    'projects: a companion older than `content` — «Deleted while away» known by its label, «No version kept», nothing to open; the project’s feed asked 100 at a time',
    olderNoText.includes('No version kept') &&
      (await row('Deleted while away').getByRole('button').count()) === 0 &&
      firstPage?.params.limit === 100,
    `${olderNoText.replace(/\s+/g, ' ')}; ${JSON.stringify(firstPage?.params)}`,
  );
  await freshHost({ mode: 'normal' });

  await runLabels({ page, check, shots, sleep, command, calls, logOf, history, openFile, typeInEditor });
  await freshHost({ mode: 'normal', marks: false });
  mark = logOf().length;
  await openWithHistory('docs/readme.md');
  await history.getByRole('radio', { name: 'Project' }).click();
  await history.locator('.kit-projects-point').first().waitFor({ timeout: 10_000 });
  const feeds = [...calls(mark, 'history.file'), ...calls(mark, 'history.project')];
  check(
    'projects: labels — a companion without them (no maxMarks) is never asked for `marks` and offers no «Put label…»',
    feeds.length > 1 &&
      feeds.every(c => !('marks' in (c.params ?? {}))) &&
      calls(mark, 'history.putMark').length === 0 &&
      (await history.getByRole('button', { name: 'Put label…' }).count()) === 0 &&
      (await history.locator('[data-mark]').count()) === 0,
    `${feeds.length} feeds asked; ${JSON.stringify(feeds.map(c => c.params))}`,
  );
  await freshHost({ mode: 'normal' });

  await runComparePrevious({ page, check, shots, command, calls, logOf, history, row, openWithHistory });
  // The stretch it added goes with the host: the steps after this one find the companion as the vectors saw it.
  await freshHost({ mode: 'normal' });

  await runRenames({ page, check, shots, calls, logOf, history, openWithHistory, freshHost });
  await runGroups({ page, check, shots, command, calls, logOf, history, openWithHistory, freshHost });
  // The rename goes with the host too. The Files view it showed stays mounted while the project is (its tree follows the
  // files opened after): the project is left for the list, so the steps after find the views as the steps before left
  // them, and the page is back on the file they left open.
  await freshHost({ mode: 'normal' });
  await go('#/projects');
  await openFile('docs/readme.md');
};

/** The side panel's switch of a view (`Files`, `Commit`). */
const viewSwitch = (page, name) =>
  page
    .locator('.kit-projects-switches')
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .and(page.locator('[aria-pressed]'));

/**
 * The page's «Rename…» of the open file to `to`, until the page shows the file at its new path; the side panel's view
 * given back after it (the steps after expect it as it was).
 */
const renameOpen = async (page, to) => {
  // The Files view holds the file's actions: its switch pressed once if it is not.
  const files = viewSwitch(page, 'Files');
  const commit = viewSwitch(page, 'Commit');
  const commitShown = (await commit.count()) > 0 && (await commit.getAttribute('aria-pressed')) === 'true';
  if ((await files.getAttribute('aria-pressed')) !== 'true') await files.click();
  await page.getByRole('button', { name: 'Rename…' }).click();
  const dialog = page.getByRole('dialog', { name: /^Rename / });
  await dialog.getByLabel('Path in the project').fill(to);
  await dialog.getByRole('button', { name: 'Rename', exact: true }).click();
  await page.waitForFunction(end => location.hash.endsWith(end), encodeURIComponent(to), { timeout: 10_000 });
  if (commitShown) await commit.click();
};

/**
 * A file's history across a rename on the page (history-rename-follow §12.6), in the Pro build: docs/readme.md moved to
 * notes/readme.md by «Rename…»; its feed goes on below «Moved from docs/readme.md» with the old name's points, each
 * with that name; one of them compared with the file as it is named now and restored into it with a question that names
 * the old name; the project's feed says where the copy before the rename went and lists no deleted docs/readme.md; and
 * a companion without the history across renames is never sent `renames` and shows the feed as before.
 */
const runRenames = async ({ page, check, shots, calls, logOf, history, openWithHistory, freshHost }) => {
  const FROM = 'docs/readme.md';
  const TO = 'notes/readme.md';
  const oldRows = history.locator(`.kit-projects-point[data-old-path="${FROM}"]`);
  const oldRow = label => oldRows.filter({ has: page.locator('.kit-projects-point-label', { hasText: label }) });
  const junction = history.locator(`[role="separator"][data-renamed-from="${FROM}"]`);
  const fileScope = async () => {
    await history.getByRole('radio', { name: 'This file' }).click();
    await history.locator('.kit-projects-point').first().waitFor({ timeout: 10_000 });
  };
  const hex = [...Buffer.from(FROM, 'utf8')].map(b => b.toString(16).padStart(2, '0')).join('');

  let mark = logOf().length;
  await openWithHistory(FROM);
  await fileScope();
  await renameOpen(page, TO);
  const renamed = calls(mark, 'file.rename');
  check(
    'projects: across renames — «Rename…» sends file.rename and the editor goes to the new path',
    renamed.length === 1 && renamed[0].params.from === FROM && renamed[0].params.to === TO,
    JSON.stringify(renamed.map(c => c.params)),
  );

  await junction.waitFor({ timeout: 10_000 });
  await oldRows.first().waitFor({ timeout: 10_000 });
  const line = await junction.innerText();
  const oldLabels = await oldRows.locator('.kit-projects-point-label').allInnerTexts();
  const oldPaths = await oldRows.locator('.kit-projects-point-path').allInnerTexts();
  const asked = calls(mark, 'history.file').at(-1)?.params;
  check(
    'projects: across renames — the feed goes on below «Moved from docs/readme.md» with the old name’s points (the copy before the rename, the server’s, the commits), each with its name; asked with `renames: true`',
    line === 'Moved from docs/readme.md' &&
      oldLabels.join('|') === 'Before rename|External change|Second commit|First commit' &&
      oldPaths.every(p => p === FROM) &&
      asked?.path === TO &&
      asked?.renames === true,
    `${line}; ${oldLabels.join(', ')}; ${JSON.stringify(asked)}`,
  );

  mark = logOf().length;
  await oldRow('External change').getByRole('button', { name: 'Compare with current' }).click();
  const title = page.locator('.kit-projects-editor-title');
  await title.filter({ hasText: `(${FROM})` }).waitFor({ timeout: 15_000 });
  const sides = calls(mark, 'diff.sides').at(-1)?.params;
  check(
    'projects: across renames — «Compare with current» of an old point asks diff.sides of the file as it is named now',
    sides?.path === TO && typeof sides?.base?.point === 'string' && sides.base.point.endsWith(`:${hex}`),
    `${await title.innerText()}; ${JSON.stringify(sides)}`,
  );

  mark = logOf().length;
  await oldRow('Second commit').getByRole('button', { name: 'Restore…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Restore this version?' });
  await dialog.waitFor({ timeout: 10_000 });
  const question = await dialog.innerText();
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  await history.getByText('Restored. The version it replaced is in the history.').waitFor({ timeout: 10_000 });
  const restored = calls(mark, 'history.restore').at(-1)?.params;
  check(
    'projects: across renames — «Restore…» of an old point names the old name and writes the file as it is named now',
    question.includes(`${TO} will be replaced by its version of`) &&
      question.includes(`when it was named ${FROM}.`) &&
      restored?.path === TO &&
      restored?.point.endsWith(`:${hex}`),
    `${question.replace(/\s+/g, ' ')}; ${JSON.stringify(restored)}`,
  );
  await shots('history-renamed');

  await history.getByRole('radio', { name: 'Project' }).click();
  const before = history
    .locator('.kit-projects-point')
    .filter({ has: page.locator('.kit-projects-point-label', { hasText: 'Before rename' }) });
  await before.first().waitFor({ timeout: 10_000 });
  const beforeText = await before.first().innerText();
  const goneOld = await history.getByRole('button', { name: `History of ${FROM}, deleted` }).count();
  check(
    'projects: across renames — the project’s feed says where the copy before the rename went; docs/readme.md is not among the deleted files',
    beforeText.includes(FROM) && beforeText.includes(`renamed to ${TO}`) && goneOld === 0,
    `${beforeText.replace(/\s+/g, ' ')}; ${goneOld} deleted docs/readme.md`,
  );
  await fileScope();

  // A companion before the history across renames (no maxRenameHops): never sent `renames`, the feed as before.
  await freshHost({ mode: 'normal', renames: false });
  mark = logOf().length;
  await openWithHistory(FROM);
  await fileScope();
  await renameOpen(page, TO);
  await history.getByText('No history yet.').waitFor({ timeout: 10_000 });
  await history.getByRole('radio', { name: 'Project' }).click();
  await history.getByRole('button', { name: `History of ${FROM}, deleted` }).waitFor({ timeout: 10_000 });
  const feeds = [...calls(mark, 'history.file'), ...calls(mark, 'history.project')];
  const shown = await history.locator('[role="separator"], [data-old-path], [data-junction]').count();
  check(
    'projects: across renames — a companion that does not announce maxRenameHops is never sent `renames`; no junction, the old name among the deleted files',
    feeds.length > 1 && feeds.every(c => !('renames' in (c.params ?? {}))) && shown === 0,
    `${feeds.length} feeds asked; ${shown} junction rows`,
  );
};

/**
 * The copies of one action of several files as one entry, and the marks of the companion's own git operations
 * (history-groups-git-marks §12), in the Pro build against a scripted companion with a Trash: a folder deleted (as
 * another page asks it: this page deletes files only) is one entry with its number of files and first paths, its
 * feed read again by the event of the files; «Show files» lists them with `history.group` and
 * each offers only «Copy text» while its folder is gone; a commit from the Commit view leaves its mark in the project's
 * feed; «Discard changes…» of two files is one entry; and a companion without `history.group` is never sent `groups`
 * nor asked `history.group`, its copies one by one under their name. The side panel's view is given back at the end.
 */
const runGroups = async ({ page, check, shots, command, calls, logOf, history, openWithHistory, freshHost }) => {
  const FOLDER = ['old/a.txt', 'old/b.txt', 'old/c.txt'];
  const commit = page.getByRole('region', { name: 'Commit' });
  const filesShown = (await viewSwitch(page, 'Files').getAttribute('aria-pressed')) === 'true';
  const show = async name => {
    const button = viewSwitch(page, name);
    if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  };
  const projectScope = () => history.getByRole('radio', { name: 'Project' }).click();
  /** Only these files checked in the Commit view. */
  const checkOnly = async paths => {
    await commit.getByRole('group', { name: 'Changes' }).waitFor({ timeout: 10_000 });
    for (const group of ['Changes', 'New files']) {
      const box = commit.getByRole('checkbox', { name: group, exact: true });
      if ((await box.count()) && (await box.getAttribute('data-state')) !== 'unchecked') {
        await box.click();
        if ((await box.getAttribute('data-state')) !== 'unchecked') await box.click();
      }
    }
    for (const path of paths) await commit.getByRole('checkbox', { name: path, exact: true }).click();
  };
  const discard = async paths => {
    await show('Commit');
    await checkOnly(paths);
    await commit.getByRole('button', { name: 'Discard changes…' }).click();
    const asked = page.getByRole('dialog', { name: `Discard changes in ${paths.length} files?` });
    await asked.getByRole('button', { name: 'Discard', exact: true }).click();
    await commit.locator('[data-last="discarded"]').waitFor({ timeout: 10_000 });
  };

  // A deleted folder: one entry of the project's feed.
  await freshHost({
    mode: 'normal',
    trash: true,
    disk: FOLDER.map(path => ({ project: PROJECT, path, text: `${path}\n` })),
  });
  let mark = logOf().length;
  await openWithHistory('docs/readme.md');
  // The page deletes files only (the tree's menu of a folder has no «Delete»): the folder goes as another page asks.
  command({ call: { method: 'file.delete', params: { project: PROJECT, path: 'old' } } });
  await projectScope();
  const group = history.locator('[data-fold][data-group="Before deleting the folder old"]');
  await group.waitFor({ timeout: 10_000 });
  const entry = (await group.innerText()).replace(/\s+/g, ' ');
  // The feeds asked with `groups: true`; the count of «Since your last visit» (`since` the visit) without it.
  const feedCalls = calls(mark, 'history.project').map(c => c.params);
  const asked = feedCalls.find(p => p.groups === true);
  const counts = feedCalls.filter(p => p.since !== undefined && p.limit === 500);
  await group.getByRole('button', { name: 'Show files' }).click();
  const files = group.locator('.kit-projects-group-files .kit-projects-point');
  await files.nth(FOLDER.length - 1).waitFor({ timeout: 10_000 });
  const paths = await group.locator('.kit-projects-group-files .kit-projects-point-path').allInnerTexts();
  const first = (await files.first().innerText()).replace(/\s+/g, ' ');
  const buttons = await files.first().getByRole('button').allInnerTexts();
  const listed = calls(mark, 'history.group');
  check(
    'projects: groups — a deleted folder is one entry (its files, its paths), the feed asked with `groups: true` and the count of the visit without; «Show files» lists them by history.group, each only «Copy text» while the folder is gone',
    entry.includes('Before deleting the folder old') &&
      entry.includes('3 files') &&
      entry.includes('old/a.txt, old/b.txt, old/c.txt') &&
      asked !== undefined &&
      counts.every(p => !('groups' in p)) &&
      JSON.stringify(paths) === JSON.stringify(FOLDER) &&
      first.includes('Its folder is gone: only its text can be copied.') &&
      JSON.stringify(buttons) === JSON.stringify(['Copy text']) &&
      listed.length === 1 &&
      listed[0].params.limit === 100 &&
      (await group.getByRole('button', { name: 'Hide files' }).getAttribute('aria-expanded')) === 'true',
    `${entry}; ${JSON.stringify(asked)}; ${counts.length} counts; ${paths.join(', ')};${first}; ${buttons.join(', ')}; ${JSON.stringify(listed.map(c => c.params))}`,
  );
  await shots('history-groups');

  // A commit from the Commit view: the companion's mark of it in the project's feed.
  await show('Commit');
  await checkOnly(['src/app.txt']);
  await commit.getByPlaceholder('Commit message').fill('Mark this commit');
  await commit.locator('[data-commit]').click();
  await commit.getByText(/^Committed “Mark this commit” to /).waitFor({ timeout: 15_000 });
  const commitMark = history.locator('[data-mark="system"][data-operation="commit"]');
  await commitMark.waitFor({ timeout: 10_000 });
  const markText = await commitMark.locator('.kit-projects-point-name').innerText();
  const sha = calls(mark, 'git.commit').length;
  check(
    'projects: groups — a commit from the page leaves the companion’s mark «Commit <sha> to main» in the project’s feed',
    /^Commit [0-9a-f]{7} to main$/.test(markText) && sha === 1,
    `${markText}; ${sha} commits`,
  );

  // «Discard changes…» of two files: one entry.
  command({ changeOnDisk: { project: PROJECT, path: 'src/app.txt', text: 'changed again\n' } });
  await commit.getByRole('checkbox', { name: 'src/app.txt', exact: true }).waitFor({ timeout: 10_000 });
  mark = logOf().length;
  await discard(['docs/readme.md', 'src/app.txt']);
  const discarded = history.locator('[data-fold][data-group="Before discarding changes"]');
  await discarded.waitFor({ timeout: 10_000 });
  const discardedText = (await discarded.innerText()).replace(/\s+/g, ' ');
  check(
    'projects: groups — «Discard changes…» of two files is one entry «Before discarding changes · 2 files»',
    discardedText.includes('2 files') && discardedText.includes('docs/readme.md, src/app.txt'),
    discardedText,
  );
  await shots('history-groups-marks');

  // A companion without `history.group`: never sent `groups` nor asked it; the copies one by one under their name.
  await freshHost({ mode: 'normal', groups: false });
  mark = logOf().length;
  await openWithHistory('docs/readme.md');
  await discard(['docs/readme.md', 'src/app.txt']);
  await projectScope();
  const header = history.locator('.kit-projects-point-group', { hasText: 'Before discarding changes' });
  await header.waitFor({ timeout: 10_000 });
  const feeds = calls(mark, 'history.project');
  const folded = await history.locator('[data-fold]').count();
  check(
    'projects: groups — a companion without history.group is never sent `groups` nor asked history.group; its copies one by one under their name',
    feeds.length > 0 &&
      feeds.every(c => !('groups' in (c.params ?? {}))) &&
      calls(mark, 'history.group').length === 0 &&
      folded === 0 &&
      (await header.getAttribute('data-fold')) === null,
    `${feeds.length} feeds; ${folded} folded`,
  );
  await show(filesShown ? 'Files' : 'Commit');
};

/** A label's row of the History panel, by its name. */
const labelRowOf = (page, history) => name =>
  history.locator('[data-mark="user"]', { has: page.locator('.kit-projects-point-name', { hasText: name }) });
/** The ids of the open menu's items (D65). */
const menuItems = page =>
  page.evaluate(() =>
    [...(document.querySelector('[role="menu"]')?.querySelectorAll('[role="menuitem"]') ?? [])].map(
      i => i.dataset.item,
    ),
  );
/** A command run from the palette, by the keyboard alone: open it, type, Enter. */
const fromPalette = async (page, words) => {
  await page.keyboard.press(`${MOD}+K`);
  const palette = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('combobox', { name: 'Find a tool or section' }) });
  await palette.getByRole('combobox').fill(words);
  await palette
    .getByRole('option', { name: new RegExp(words) })
    .first()
    .waitFor({ timeout: 10_000 });
  await page.keyboard.press('Enter');
};

/**
 * Labels in the project's local history (history-labels): put with the command «Put label…» from the palette by the
 * keyboard alone, listed in the project's feed; one put from the terminal (the host's `mark`, `history.changed`) shows
 * without a reload; «Changes since»; in the file's feed a label holds the file's version, compared and restored (with a
 * question that names the label) and the restore undone; renamed and deleted from the row's menu; a read-only project
 * offers no «Put label…».
 */
const runLabels = async ({ page, check, shots, sleep, command, calls, logOf, history, openFile, typeInEditor }) => {
  const labelRow = labelRowOf(page, history);
  const fromMenu = async (name, item) => {
    await labelRow(name).click({ button: 'right' });
    await page.getByRole('menu').waitFor({ timeout: 10_000 });
    await page.locator(`[role="menu"] [data-item="${item}"]`).click();
  };

  /** The file's points with this label, in its feed (the autosave reached the companion). */
  const points = label =>
    history
      .locator('.kit-projects-point')
      .filter({ has: page.locator('.kit-projects-point-label', { hasText: label }) });

  // A version of src/new.txt to label: an edit saved, its «Saved» in the file's feed.
  await openFile('src/new.txt');
  await typeInEditor(['X']);
  await page.getByRole('button', { name: 'Show history', exact: true }).click();
  await points('Saved').first().waitFor({ timeout: 15_000 });
  let mark = logOf().length;
  await fromPalette(page, 'Put label');
  await page.getByRole('dialog', { name: 'Put a label' }).waitFor({ timeout: 10_000 });
  await page.keyboard.type('before refactoring');
  await page.keyboard.press('Enter');
  await history.getByText('Label “before refactoring” put.').waitFor({ timeout: 10_000 });
  await history.getByRole('radio', { name: 'Project' }).click();
  await labelRow('before refactoring').waitFor({ timeout: 10_000 });
  const put = calls(mark, 'history.putMark');
  check(
    'projects: labels — «Put label…» from the palette with the keyboard alone: the window, the name, Enter; history.putMark sent once and the label listed in the project’s feed',
    put.length === 1 && put[0].params?.name === 'before refactoring' && put[0].params?.project === PROJECT,
    JSON.stringify(put.map(c => c.params)),
  );

  // A label from the terminal: the open feed shows it without a reload.
  command({ mark: { project: PROJECT, name: 'tests pass' } });
  await labelRow('tests pass').waitFor({ timeout: 10_000 });
  await shots('history-labels');
  check(
    'projects: labels — one put in the terminal (`history.changed`) appears in the open feed by itself',
    (await labelRow('tests pass').count()) === 1,
  );

  // «Changes since»: the project's feed from the label on, said so, and back.
  mark = logOf().length;
  await labelRow('before refactoring').getByRole('button', { name: 'Changes since' }).click();
  const since = await history.locator('[data-since-label]').innerText({ timeout: 10_000 });
  const asked = calls(mark, 'history.project').at(-1);
  await history.getByRole('button', { name: 'Back to the whole history' }).click();
  await history.locator('[data-since-label]').waitFor({ state: 'detached', timeout: 10_000 });
  check(
    'projects: labels — «Changes since» asks the project’s feed from the label’s time and says so; «Back to the whole history» leaves it',
    since.startsWith('Changes since the label “before refactoring”,') &&
      typeof asked?.params?.since === 'number' &&
      asked?.params?.marks === true,
    `${since.replace(/\s+/g, ' ')}; ${JSON.stringify(asked?.params)}`,
  );

  // The file at the label: a newer edit, then the label's version compared and restored, the restore undone.
  await history.getByRole('radio', { name: 'This file' }).click();
  await points('Saved').first().waitFor({ timeout: 10_000 });
  const savedBefore = await points('Saved').count();
  await typeInEditor(['Y']);
  await page.waitForFunction(
    n => [...document.querySelectorAll('.kit-projects-point-label')].filter(e => e.textContent === 'Saved').length > n,
    savedBefore,
    { timeout: 15_000 },
  );
  const compare = labelRow('before refactoring').getByRole('button', { name: 'Compare with current' });
  await compare.waitFor({ timeout: 10_000 });
  await compare.click();
  await page.waitForFunction(() => document.querySelector('iframe.kit-projects-frame')?.dataset.mode === 'diff', null, {
    timeout: 20_000,
  });
  mark = logOf().length;
  await labelRow('before refactoring').getByRole('button', { name: 'Restore…' }).click();
  const question = page.getByRole('dialog', { name: 'Restore this version?' });
  await question.waitFor({ timeout: 10_000 });
  const body = await question.innerText();
  await question.getByRole('button', { name: 'Restore', exact: true }).click();
  await history.getByText('Restored. The version it replaced is in the history.').waitFor({ timeout: 10_000 });
  const restore = calls(mark, 'history.restore').at(-1);
  await history.getByRole('button', { name: 'Undo restore' }).click();
  await history.getByText('The restore is undone.').waitFor({ timeout: 10_000 });
  check(
    'projects: labels — in the file’s feed a label holds the file’s version: compared in the editor, restored after a question that names the label (history.restore of that point, with currentHash), and undone',
    body.includes('src/new.txt will be replaced by its version at the label “before refactoring”') &&
      restore?.params?.path === 'src/new.txt' &&
      typeof restore?.params?.point === 'string' &&
      typeof restore?.params?.currentHash === 'string',
    `${body.replace(/\s+/g, ' ')}; ${JSON.stringify(restore?.params)}`,
  );

  // Renamed and deleted from the row's menu (D65).
  await history.getByRole('radio', { name: 'Project' }).click();
  await labelRow('before refactoring').waitFor({ timeout: 10_000 });
  await labelRow('before refactoring').click({ button: 'right' });
  await page.getByRole('menu').waitFor({ timeout: 10_000 });
  const items = await menuItems(page);
  await page.keyboard.press('Escape');
  await page.getByRole('menu').waitFor({ state: 'detached', timeout: 10_000 });
  mark = logOf().length;
  await fromMenu('before refactoring', 'rename-label');
  const rename = page.getByRole('dialog', { name: 'Rename the label' });
  await rename.waitFor({ timeout: 10_000 });
  await rename.getByRole('textbox', { name: 'Name' }).fill('before the parser rewrite');
  await page.keyboard.press('Enter');
  await labelRow('before the parser rewrite').waitFor({ timeout: 10_000 });
  await fromMenu('before the parser rewrite', 'delete-label');
  const remove = page.getByRole('dialog', { name: 'Delete the label “before the parser rewrite”?' });
  await remove.waitFor({ timeout: 10_000 });
  await remove.getByRole('button', { name: 'Delete', exact: true }).click();
  await labelRow('before the parser rewrite').waitFor({ state: 'detached', timeout: 10_000 });
  const renamed = calls(mark, 'history.renameMark');
  const deleted = calls(mark, 'history.deleteMark');
  check(
    'projects: labels — the row’s menu: Changes since, Rename label…, Delete label…; renamed (history.renameMark) and deleted after a question (history.deleteMark, the same label)',
    items.join(',') === 'changes-since,rename-label,delete-label' &&
      renamed.length === 1 &&
      renamed[0].params?.name === 'before the parser rewrite' &&
      deleted.length === 1 &&
      deleted[0].params?.mark === renamed[0].params?.mark,
    `${items.join(', ')}; ${JSON.stringify([...renamed, ...deleted].map(c => c.params))}`,
  );

  // A read-only project: no «Put label…»; the labels stay readable.
  command({ addInTerminal: { project: PROJECT, write: false } });
  await sleep(300);
  await history.getByRole('button', { name: 'Put label…' }).waitFor({ state: 'detached', timeout: 10_000 });
  check(
    'projects: labels — a read-only project offers no «Put label…»; its labels stay in the feed',
    (await history.getByRole('button', { name: 'Put label…' }).count()) === 0 &&
      (await labelRow('tests pass').count()) === 1,
  );
};

/**
 * A point compared with the previous one (research local-history §9 item 14) on docs/readme.md of the scripted
 * companion — «External change», then two commits of the same text: one action opens the pair, «Older» and «Newer» step
 * in place, the same text and the earliest version are said, a stretch the companion did not watch between the two is
 * said, and a row of the project's feed asks for its file's feed first.
 */
const runComparePrevious = async ({ page, check, shots, command, calls, logOf, history, row, openWithHistory }) => {
  const bar = page.locator('.kit-projects-editor-bar');
  const title = () => bar.locator('.kit-projects-editor-title').innerText();
  const step = name => bar.getByRole('button', { name, exact: true });
  const PAIR_ONE = /^Commit Second commit, .+ ↔ External change .+$/;
  const PAIR_TWO = /^Commit First commit, .+ ↔ Commit Second commit, .+$/;
  /** Waits until the bar's title is that pair; its text. */
  const pair = async wanted => {
    await page.waitForFunction(
      source =>
        new RegExp(source).test(
          document.querySelector('.kit-projects-editor-bar .kit-projects-editor-title')?.textContent ?? '',
        ),
      wanted.source,
      { timeout: 20_000 },
    );
    return title();
  };
  const marked = () =>
    history.locator('.kit-projects-point[aria-current="true"] .kit-projects-point-label').allInnerTexts();
  const comparePrevious = label => row(label).getByRole('button', { name: 'Compare with previous', exact: true });

  // ---- one action: the point and the one before it, older on the left; the change shown -----------------------------
  await openWithHistory('docs/readme.md');
  await comparePrevious('External change').click();
  const one = await pair(PAIR_ONE);
  await page.waitForFunction(
    () => {
      const frame = document.querySelector('iframe.kit-projects-frame');
      return frame?.dataset.mode === 'diff' && Number(frame.dataset.changes) > 0;
    },
    null,
    { timeout: 20_000 },
  );
  check(
    'projects: «Compare with previous» — the point on the right, the commit before it on the left, the change shown, the row marked',
    (await marked()).join('|') === 'External change',
    `${one}; marked ${(await marked()).join(', ')}`,
  );

  // ---- «Older»: the two commits, the same text said; nothing older than the first commit -----------------------------
  await step('Older').click();
  const two = await pair(PAIR_TWO);
  const same = await bar.locator('[data-previous-note="same"]').innerText({ timeout: 10_000 });
  const olderOff = { disabled: await step('Older').isDisabled(), title: await step('Older').getAttribute('title') };
  check(
    'projects: «Older» steps to the comparison before it in place — the two commits, «No differences» said; at the first commit «Older» is inactive and says why',
    same === 'No differences: both versions have the same text.' &&
      olderOff.disabled &&
      olderOff.title === 'There is no earlier version to compare.' &&
      (await marked()).join('|') === 'Second commit',
    `${two}; ${same}; ${JSON.stringify(olderOff)}`,
  );

  // ---- «Newer» back to the first pair; nothing newer than the newest -------------------------------------------------
  await step('Newer').click();
  await pair(PAIR_ONE);
  const newerOff = { disabled: await step('Newer').isDisabled(), title: await step('Newer').getAttribute('title') };
  check(
    'projects: «Newer» steps back in place; at the newest point it is inactive and says why',
    newerOff.disabled &&
      newerOff.title === 'This is the newest version.' &&
      (await marked()).join('|') === 'External change',
    JSON.stringify(newerOff),
  );

  // ---- a stretch the companion did not watch, between the two points --------------------------------------------------
  const second = Date.UTC(2026, 0, 2);
  command({ gap: { project: PROJECT, from: second + 3_600_000, to: second + 7_200_000, paths: 1 } });
  await history.locator('[data-gap]').first().waitFor({ timeout: 10_000 });
  await comparePrevious('External change').click();
  const gap = await bar.locator('[data-previous-note="gap"]').innerText({ timeout: 20_000 });
  await shots('history-previous');
  check(
    'projects: a stretch the companion did not watch between the two versions is said over the comparison',
    /^The history between these versions is incomplete: the companion was not running from .+ to .+\.$/.test(gap),
    gap,
  );

  // ---- the project's feed: the file's feed asked first, the same pair opened ----------------------------------------
  await history.getByRole('radio', { name: 'Project' }).click();
  await row('First commit').waitFor({ timeout: 10_000 });
  const mark = logOf().length;
  await comparePrevious('Second commit').click();
  const fromProject = await pair(PAIR_TWO);
  const asked = calls(mark, 'history.file').map(c => c.params);
  check(
    'projects: «Compare with previous» in the project’s feed asks for the file’s feed (history.file) and opens the pair there',
    asked.length === 1 && asked[0].path === 'docs/readme.md',
    `${fromProject}; ${JSON.stringify(asked)}`,
  );
  await history.getByRole('radio', { name: 'This file' }).click();
};

/**
 * The free edition's history (D96), in the free build's page (connected, on the companion of stage 7): no «Restore…»
 * on a row or in its menu, «Copy text» in its place, one quiet line about Pro, a deleted file's words, and no
 * `history.restore` sent all along. «Copy text» is not pressed: it writes the system's clipboard, which the checks never
 * touch — copying and what it says are the unit tests' (src/app/projects/companionHistory.test.tsx). Then labels (D96,
 * supplement): one put from the terminal is listed and read, «Put label…» is nowhere, the label's menu has «Changes
 * since» alone, and the command «Put label…» says in one line that labels are part of Pro; none of the three writes of
 * labels is sent. Last, a file renamed on the page (history-rename-follow, D96 supplement): its feed as before, one line
 * where it was renamed, the old name among the deleted files, and `renames` never sent.
 */
export const runHistoryFree = async ({ page, check, shoot, sleep, logOf, command }) => {
  const shots = shotsOf(page, shoot, sleep);
  const from = logOf().length;
  const restores = () =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method === 'history.restore');
  const history = page.getByRole('region', { name: 'History' });
  const label = text => history.locator('.kit-projects-point-label', { hasText: text });
  const buttons = async () => ({
    restore: await history.getByRole('button', { name: 'Restore…' }).count(),
    copy: await history.getByRole('button', { name: 'Copy text', exact: true }).count(),
  });

  await page.evaluate(h => (location.hash = h), `#/projects/${PROJECT}/${encodeURIComponent('docs/readme.md')}`);
  await page.locator('iframe.kit-projects-frame').and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
  await page.getByRole('button', { name: 'Show history', exact: true }).click();
  await label('First commit').waitFor({ timeout: 10_000 });
  const withText = await history.locator('.kit-projects-point:not([data-deleted]):not([data-text="none"])').count();
  const rows = await buttons();
  check(
    'projects (free): the history offers «Copy text» where «Restore…» would stand — no «Restore…», «Copy text» on each row with a text (D96)',
    rows.restore === 0 && rows.copy === withText && withText > 0,
    `${rows.restore} Restore…, ${rows.copy} Copy text, ${withText} rows with a text`,
  );
  const line = await history.locator('[data-history="pro"]').innerText();
  const quiet = await history.locator('[data-history="quiet"]').count();
  check(
    'projects (free): one quiet line about Pro in the History bar, and no other',
    line === 'Restoring a version in one action is part of Pro.' && quiet === 0,
    `${line}; ${quiet} other lines`,
  );
  await label('First commit').click({ button: 'right' });
  const menu = page.getByRole('menu');
  await menu.waitFor({ timeout: 10_000 });
  const items = await page.evaluate(() =>
    [...(document.querySelector('[role="menu"]')?.querySelectorAll('[role="menuitem"]') ?? [])].map(
      i => i.dataset.item,
    ),
  );
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached', timeout: 10_000 });
  check(
    'projects (free): a row’s menu has no «Restore…» — Compare with previous, Compare with current, Open in Compare code, Copy text',
    items.join(',') === 'compare-previous,compare,open-in-compare,copy',
    items.join(', '),
  );
  await shots('history-free');

  // A deleted file: what to do instead of restoring it.
  await history.getByRole('radio', { name: 'Project' }).click();
  const deleted = history.getByRole('group', { name: 'Deleted files' });
  await deleted.waitFor({ timeout: 10_000 });
  await deleted.getByRole('button', { name: 'History of gone.txt, deleted' }).click();
  await history.locator('[data-deleted-subject]').waitFor({ timeout: 10_000 });
  await label('Deleted while away').waitFor({ timeout: 10_000 });
  const subject = await history.locator('[data-deleted-subject]').innerText();
  const gone = await buttons();
  check(
    'projects (free): a deleted file’s history says to copy a version, create the file again and paste; «Copy text», no «Restore…»',
    subject.startsWith('gone.txt is deleted. To bring it back, copy a version, create the file again and paste.') &&
      gone.restore === 0 &&
      gone.copy === 1,
    `${subject.replace(/\s+/g, ' ')}; ${gone.restore} Restore…, ${gone.copy} Copy text`,
  );

  // Labels (D96, supplement): one put from the terminal is read; none is put, renamed or deleted here.
  const labelRow = labelRowOf(page, history);
  const writes = () =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && /^history\.(put|rename|delete)Mark$/.test(r.method));
  command({ mark: { project: PROJECT, name: 'from the terminal' } });
  await history.getByRole('radio', { name: 'Project' }).click();
  await labelRow('from the terminal').waitFor({ timeout: 10_000 });
  const putButtons = await history.getByRole('button', { name: 'Put label…' }).count();
  await labelRow('from the terminal').click({ button: 'right' });
  await page.getByRole('menu').waitFor({ timeout: 10_000 });
  const labelItems = await menuItems(page);
  await page.keyboard.press('Escape');
  await page.getByRole('menu').waitFor({ state: 'detached', timeout: 10_000 });
  await fromPalette(page, 'Put label');
  // The line about restoring stands there already: wait for the one about labels to take its place.
  await history
    .locator('[data-history="pro"]', { hasText: 'Labels are part of Pro.' })
    .waitFor({ timeout: 10_000 })
    .catch(() => undefined);
  const proLine = await history.locator('[data-history="pro"]').innerText({ timeout: 10_000 });
  const lines = await history.locator('[data-history="pro"]').count();
  const windows = await page.getByRole('dialog', { name: 'Put a label' }).count();
  await shots('history-labels-free');
  check(
    'projects (free): a label put in the terminal is listed and read; no «Put label…»; its menu holds «Changes since» alone; the command «Put label…» opens no window and says one line about Pro; no write of labels sent',
    putButtons === 0 &&
      labelItems.join(',') === 'changes-since' &&
      proLine === 'Labels are part of Pro.' &&
      lines === 1 &&
      windows === 0 &&
      writes().length === 0,
    `${putButtons} Put label…; menu ${labelItems.join(', ')}; ${proLine} (${lines} lines); ${windows} windows; ${writes().length} writes`,
  );

  // A file renamed on the page (history-rename-follow, D96 supplement): its feed as before — the earlier versions under
  // the old name, among the deleted files — and one line where it was renamed; `renames` never sent.
  const renamesFrom = logOf().length;
  await page.evaluate(h => (location.hash = h), `#/projects/${PROJECT}`);
  await page.getByRole('button', { name: 'New file…' }).click();
  const created = page.getByRole('dialog', { name: 'New file' });
  await created.getByLabel('Path in the project').fill('notes/free-rename.txt');
  await created.getByRole('button', { name: 'Create' }).click();
  await page.waitForFunction(() => location.hash.endsWith('notes%2Ffree-rename.txt'), null, { timeout: 10_000 });
  await page.locator('iframe.kit-projects-frame').and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
  await renameOpen(page, 'notes/free-renamed.txt');
  if (!(await history.count())) await page.getByRole('button', { name: 'Show history', exact: true }).click();
  await history.getByRole('radio', { name: 'This file' }).click();
  const junctionLine = history.locator('[data-junction="pro"][data-renamed-from="notes/free-rename.txt"]');
  await junctionLine.waitFor({ timeout: 10_000 });
  const said = await junctionLine.innerText();
  const oldShown = await history.locator('[data-old-path], [role="separator"]').count();
  const proSaid = await history.locator('[data-history="pro"]').count();
  await shots('history-renamed-free');
  await history.getByRole('radio', { name: 'Project' }).click();
  await history.getByRole('button', { name: 'History of notes/free-rename.txt, deleted' }).waitFor({ timeout: 10_000 });
  const feeds = logOf()
    .slice(renamesFrom)
    .filter(r => r.event === 'in' && r.type === 'call' && /^history\.(file|project)$/.test(r.method));
  check(
    'projects (free): a file renamed on the page — its feed as before, no old point, one line where it was renamed (where the earlier versions are; one list is part of Pro — the panel’s only line about Pro); the old name among the deleted files; `renames` never sent',
    said.includes('Renamed from notes/free-rename.txt: the earlier versions are in the history of that name.') &&
      said.includes('A renamed file’s history in one list is part of Pro.') &&
      oldShown === 0 &&
      proSaid === 1 &&
      feeds.length > 1 &&
      feeds.every(c => !('renames' in (c.params ?? {}))),
    `${said.replace(/\s+/g, ' ')}; ${oldShown} old rows; ${proSaid} lines about Pro; ${feeds.length} feeds asked`,
  );
  check('projects (free): no `history.restore` sent all along', restores().length === 0, `${restores().length} sent`);
};
