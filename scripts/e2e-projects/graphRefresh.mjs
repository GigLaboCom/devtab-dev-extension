// The Git log's graph brought up to date after a commit on the page, in the built extension against the fake host (the
// scripted companion's G-REAL, ./graphMethods.mjs, whose commits the page makes go on top of `main`), run by
// scripts/e2e-projects.mjs after ./graphLabels.mjs: f1 chosen (row 42), the table scrolled to row 30 (c12); a commit
// through the Commit view → f1 still chosen, now row 43, and c12 (now row 31) on the same place of the screen; scrolled
// to the top, another commit → the new commit is row 0, in view. Screenshots: before and after the first commit, and
// the top after the second.

/* global document, location -- page.evaluate callbacks run in the page */

import { nameSha } from './graphMethods.mjs';

const PROJECT = 'p_abcdefgh23';
const ROW = 24;

export const runCompanionGraphRefresh = async ({ page, check, shoot, sleep, command, logOf, setMode, waitState }) => {
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method === method);
  const log = page.getByRole('region', { name: 'Git log' });
  const grid = log.getByRole('grid', { name: 'Commits' });
  const commitView = page.getByRole('region', { name: 'Commit' });
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  };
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
  const openLog = async () => {
    const tab = page.getByRole('button', { name: 'Git log', exact: true });
    if ((await tab.getAttribute('aria-pressed')) !== 'true') await tab.click();
    await log.waitFor({ timeout: 10_000 });
  };
  const commitSwitch = page
    .locator('.kit-projects-switches')
    .getByRole('button', { name: /^Commit/ })
    .and(page.locator('[aria-pressed]'));
  const showCommit = async () => {
    if ((await commitSwitch.getAttribute('aria-pressed')) !== 'true') await commitSwitch.click();
    await commitView.getByRole('group', { name: 'Changes' }).waitFor({ timeout: 10_000 });
  };
  const GROUPS = ['Changes', 'New files'];
  const groupBox = group => commitView.getByRole('checkbox', { name: group, exact: true });
  /** A group's checkbox clicked until it is `state` (`checked` or `unchecked`). */
  const setGroup = async (group, state) => {
    const box = groupBox(group);
    for (let i = 0; i < 3 && (await box.count()) && (await box.getAttribute('data-state')) !== state; i++)
      await box.click();
  };
  /** Only this file checked in the Commit view. */
  const checkOnly = async path => {
    for (const group of GROUPS) await setGroup(group, 'unchecked');
    await commitView.getByRole('checkbox', { name: path, exact: true }).click();
  };
  const commitWith = async message => {
    await commitView.getByPlaceholder('Commit message').fill(message);
    await commitView.locator('[data-commit]').click();
    await commitView.getByText(new RegExp(`^Committed “${message}” to `)).waitFor({ timeout: 15_000 });
  };
  const arrived = n => grid.locator(`[role="row"][data-row="${n}"][data-sha]`);
  const scrollTop = () => page.evaluate(() => document.querySelector('.kit-projects-log-graph-scroll')?.scrollTop);
  const scrollTo = top =>
    page.evaluate(t => {
      const box = document.querySelector('.kit-projects-log-graph-scroll');
      box.scrollTop = t;
      box.dispatchEvent(new Event('scroll'));
    }, top);
  const topOf = async n => (await arrived(n).boundingBox())?.y ?? NaN;
  const selected = () =>
    grid
      .locator('[role="row"][aria-selected="true"]')
      .evaluateAll(rows => rows.map(r => ({ row: Number(r.dataset.row), sha: r.dataset.sha })));
  const splitter = page.locator('.kit-projects-splitter[data-axis="y"]');
  const drag = async dy => {
    const at = await splitter.boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2 + dy, { steps: 8 });
    await page.mouse.up();
  };

  // ---- a commit while reading the middle: the choice and the anchor stay ----------------------------------------------
  await freshHost({ mode: 'normal' });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  await arrived(0).waitFor({ timeout: 10_000 });
  // The page keeps the Commit view's choices across connections: given back as they were at the end.
  const commitShown = (await commitSwitch.getAttribute('aria-pressed')) === 'true';
  await showCommit();
  const groupsWere = [];
  for (const group of GROUPS)
    if (await groupBox(group).count()) groupsWere.push([group, await groupBox(group).getAttribute('data-state')]);
  await checkOnly('docs/readme.md');
  await drag(-320);
  await scrollTo(30 * ROW + 10);
  await arrived(42).click();
  const f1 = nameSha('f1');
  await log.locator(`[data-commit="${f1}"]`).waitFor({ timeout: 10_000 });
  await scrollTo(30 * ROW + 10);
  await sleep(300);
  const before = { top: await scrollTop(), c12: await topOf(30), chosen: await selected() };
  await shoot(page, 'graph-refresh-before.png');
  let from = logOf().length;
  await commitWith('Refresh the graph after a commit');
  await page.waitForFunction(
    () => document.querySelector('[role="grid"][aria-label="Commits"]')?.getAttribute('aria-rowcount') === '51',
    null,
    { timeout: 10_000 },
  );
  await arrived(31).filter({ hasText: 'Commit c12' }).waitFor({ timeout: 10_000 });
  await grid.locator('[role="row"][data-row="43"][aria-selected="true"]').waitFor({ timeout: 10_000 });
  await sleep(300);
  const after = {
    top: await scrollTop(),
    c12: await topOf(31),
    c12Text: await arrived(31).innerText(),
    chosen: await selected(),
    opens: calls(from, 'git.graph.open').length,
    finds: calls(from, 'git.graph.find').map(c => c.params?.sha),
    shown: await log.locator(`[data-commit="${f1}"]`).count(),
  };
  await shoot(page, 'graph-refresh-after.png');
  check(
    'git graph refresh: a commit on the page while reading row 30 — f1 still chosen (row 42 → 43), c12 (row 30 → 31) on the same place of the screen',
    JSON.stringify(before.chosen) === JSON.stringify([{ row: 42, sha: f1 }]) &&
      JSON.stringify(after.chosen) === JSON.stringify([{ row: 43, sha: f1 }]) &&
      after.c12Text.includes('Commit c12') &&
      Math.abs(after.c12 - before.c12) < 1 &&
      after.top - before.top === ROW &&
      after.opens >= 1 &&
      after.finds.length <= 2 * after.opens &&
      after.finds.includes(f1) &&
      after.shown === 1,
    `${JSON.stringify(before)} → ${JSON.stringify(after)}`,
  );

  // ---- at the top, another commit: it is row 0, in view --------------------------------------------------------------
  await scrollTo(0);
  await checkOnly('gone.txt');
  await sleep(200);
  from = logOf().length;
  await commitWith('Show the newest commit at the top');
  await arrived(0).filter({ hasText: 'Show the newest commit at the top' }).waitFor({ timeout: 10_000 });
  await sleep(300);
  const atTop = {
    top: await scrollTop(),
    rows: await grid.getAttribute('aria-rowcount'),
    second: await arrived(1).innerText(),
    opens: calls(from, 'git.graph.open').length,
    finds: calls(from, 'git.graph.find').length,
  };
  await shoot(page, 'graph-refresh-top.png');
  check(
    'git graph refresh: at the top, another commit — the new commit is row 0 and in view, the one before it row 1',
    atTop.top === 0 &&
      atTop.rows === '52' &&
      atTop.second.includes('Refresh the graph after a commit') &&
      atTop.opens >= 1 &&
      atTop.finds <= 2 * atTop.opens,
    JSON.stringify(atTop),
  );
  await drag(320);

  await freshHost({ mode: 'normal' });
  await commitView.getByRole('group', { name: 'Changes' }).waitFor({ timeout: 10_000 });
  for (const [group, state] of groupsWere)
    if (state === 'checked' || state === 'unchecked') await setGroup(group, state);
  if (!commitShown) await commitSwitch.click();
};
