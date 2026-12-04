// Following the lines of the Git log's graph in «Projects» with a companion, in the built extension against the fake
// host (the scripted companion's G-REAL, 49 commits), run by scripts/e2e-projects.mjs after ./graph.mjs: the pointer on
// row 31 lights up the piece of its branch (rows 5 … 36 get the underlay, row 0 not), a click on the long edge's arrow
// in row 1 chooses row 37 and shows it, → on the merge (row 38) offers its 2 parents and `2` chooses row 40, ← on the
// fork (row 5) offers its 4 children. Screenshots in light and dark: the piece lit, the arrow's tooltip, the choice.

/* global document, location -- page.evaluate callbacks run in the page */

import { themeMode } from '../e2e-theme.mjs';

const PROJECT = 'p_abcdefgh23';
const ROW = 24;

export const runCompanionGraphFollow = async ({
  ctx,
  base,
  page,
  check,
  shoot,
  sleep,
  command,
  logOf,
  setMode,
  waitState,
}) => {
  const calls = (from, prefix) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method?.startsWith(prefix));
  const log = page.getByRole('region', { name: 'Git log' });
  const grid = log.getByRole('grid', { name: 'Commits' });
  const row = n => grid.locator(`[role="row"][data-row="${n}"]`);
  const arrived = n => grid.locator(`[role="row"][data-row="${n}"][data-sha]`);
  const selected = () =>
    grid.locator('[role="row"][aria-selected="true"]').evaluateAll(rows => rows.map(r => Number(r.dataset.row)));
  const box = () =>
    page.evaluate(() => {
      const scroller = document.querySelector('.kit-projects-log-graph-scroll');
      return { scrollTop: scroller.scrollTop, height: scroller.clientHeight };
    });
  const scrollTo = top =>
    page.evaluate(t => {
      const scroller = document.querySelector('.kit-projects-log-graph-scroll');
      scroller.scrollTop = t;
      scroller.dispatchEvent(new Event('scroll'));
    }, top);
  const underlays = n => row(n).locator('[data-underlay]').count();
  const done = locator =>
    locator.waitFor({ timeout: 10_000 }).then(
      () => true,
      () => false,
    );

  const reconnectedFrom = logOf().length;
  setMode({ mode: 'normal' });
  command({ exit: true });
  await page.waitForFunction(
    () => document.querySelector('.kit-projects')?.getAttribute('data-connection') === 'reconnecting',
    null,
    { timeout: 10_000 },
  );
  await waitState(page, 'ready');
  await page.evaluate(h => (location.hash = h), `#/projects/${PROJECT}`);
  await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await waitState(page, 'ready');
  const tab = page.getByRole('button', { name: 'Git log', exact: true });
  if ((await tab.getAttribute('aria-pressed')) !== 'true') await tab.click();
  await log.waitFor({ timeout: 10_000 });
  await arrived(0).waitFor({ timeout: 10_000 });
  // The table outlives a new connection and is brought up to date after it: wait for that snapshot's first window,
  // or it would land under the pointer and take what is lit with it.
  for (let i = 0; i < 40 && calls(reconnectedFrom, 'git.graph.rows').length === 0; i++) await sleep(250);
  await sleep(300);
  await arrived(0).waitFor({ timeout: 10_000 });
  // A commit chosen in an earlier history is gone from this one, and the note that says so takes a line of the view:
  // a row chosen here takes the note away.
  const goneNote = log.locator('[data-log="selected-gone"]');
  if (await goneNote.count()) {
    await arrived(0).click();
    await goneNote.waitFor({ state: 'detached', timeout: 10_000 });
  }

  // The window and the bottom panel made taller, so rows 0 … 36 are in the page together; back as they were at the end.
  // Wider too: the bar over the table (scope, order, filters, Highlight, compare) keeps to one line and its rows.
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: viewport.width + 200, height: viewport.height + 300 });
  const splitter = page.locator('.kit-projects-splitter[data-axis="y"]');
  const drag = async dy => {
    const at = await splitter.boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2 + dy, { steps: 8 });
    await page.mouse.up();
  };
  const splitterAt = async () => (await splitter.boundingBox()).y;
  const before = await splitterAt();
  await drag(-600);
  await sleep(300);
  const moved = (await splitterAt()) - before;

  // ---- the pointer on row 31: the piece of its branch, rows 5 … 36, lit ---------------------------------------------
  const tall = await box();
  // Row 31 seen and row 10 the first seen at most, so rows from 0 are drawn (10 above the first seen).
  await scrollTo(Math.max(0, Math.min(10 * ROW, 32 * ROW - tall.height)));
  await arrived(36).waitFor({ timeout: 10_000 });
  const scrolled = await box();
  const from = logOf().length;
  const node = await row(31).locator('circle[data-node="31"]').boundingBox();
  await page.mouse.move(node.x + node.width / 2, node.y + node.height / 2);
  // Attached, not «visible»: the underlay of a vertical line has a box of no width.
  const lit = await row(5)
    .locator('[data-underlay]')
    .first()
    .waitFor({ state: 'attached', timeout: 10_000 })
    .then(
      () => true,
      () => false,
    );
  const litBottom = await underlays(36);
  const litTop = await underlays(5);
  const notLit = await underlays(0);
  const drawn0 = await row(0).count();
  const notes = await log.locator('.kit-projects-note').evaluateAll(all => all.map(n => n.getAttribute('data-log')));
  await sleep(200);
  await shoot(page, 'git-graph-follow-light.png');
  check(
    'git graph follow: the pointer on row 31 lights up its piece — rows 5 and 36 with the underlay, row 0 without, no call',
    lit && litTop > 0 && litBottom > 0 && drawn0 === 1 && notLit === 0 && calls(from, 'git.').length === 0,
    `5: ${litTop} · 36: ${litBottom} · 0: ${notLit} (drawn ${drawn0}) · view ${JSON.stringify(scrolled)} · calls ${calls(from, 'git.').length} · notes ${JSON.stringify(notes)}`,
  );
  await themeMode(ctx, base, 'Dark');
  await page.locator('html[data-mode="dark"]').waitFor({ timeout: 5_000 });
  await page.mouse.move(node.x + node.width / 2, node.y + node.height / 2 + 1);
  await sleep(600);
  await shoot(page, 'git-graph-follow-dark.png');
  await themeMode(ctx, base, 'System');
  await page.locator('html[data-mode="light"]').waitFor({ timeout: 5_000 });

  // ---- the long edge's arrow in row 1: its tooltip, and a click goes to row 37 ---------------------------------------
  await scrollTo(0);
  await arrived(1).waitFor({ timeout: 10_000 });
  const arrow = row(1).locator('[data-target="37"]');
  await arrow.waitFor({ timeout: 10_000 });
  await arrow.hover();
  const tip = log.getByRole('tooltip');
  const tipShown = await done(tip.filter({ hasText: 'Commit L1' }));
  const tipText = tipShown ? await tip.innerText() : '';
  await sleep(200);
  await shoot(page, 'git-graph-follow-tooltip.png');
  await arrow.click();
  const jumped = await done(grid.locator('[role="row"][data-row="37"][aria-selected="true"]'));
  const after = await box();
  const inView = 37 * ROW >= after.scrollTop && 38 * ROW <= after.scrollTop + after.height;
  check(
    'git graph follow: the arrow in row 1 says «Go to …: Commit L1»; a click chooses row 37, in view',
    tipShown && tipText.startsWith('Go to ') && jumped && inView && JSON.stringify(await selected()) === '[37]',
    `${JSON.stringify(tipText)} · chosen ${jumped} · ${JSON.stringify(after)}`,
  );

  // ---- → on the merge (row 38): its 2 parents; `2` chooses row 40 -----------------------------------------------------
  await page.mouse.move(0, 0);
  await arrived(38).click();
  await page.keyboard.press('ArrowRight');
  const parents = page.getByRole('listbox');
  const opened = await done(parents);
  const parentRows = opened
    ? await parents.getByRole('option').evaluateAll(items => items.map(i => Number(i.dataset.row)))
    : [];
  await sleep(200);
  await shoot(page, 'git-graph-follow-parents.png');
  await page.keyboard.press('2');
  const toForty = await done(grid.locator('[role="row"][data-row="40"][aria-selected="true"]'));
  const closed = (await parents.count()) === 0;
  check(
    'git graph follow: → on the merge (row 38) offers its 2 parents (39, 40); `2` chooses row 40',
    opened && JSON.stringify(parentRows) === '[39,40]' && toForty && closed,
    `${JSON.stringify(parentRows)} · row 40 ${toForty} · closed ${closed}`,
  );

  // ---- ← on the fork (row 5): its 4 children ------------------------------------------------------------------------
  await scrollTo(0);
  await arrived(5).click();
  await page.keyboard.press('ArrowLeft');
  const children = page.getByRole('listbox');
  const forked = await done(children);
  const childRows = forked
    ? await children.getByRole('option').evaluateAll(items => items.map(i => Number(i.dataset.row)))
    : [];
  await page.keyboard.press('Escape');
  const gone = await children.waitFor({ state: 'detached', timeout: 5_000 }).then(
    () => true,
    () => false,
  );
  const focus = await page.evaluate(() => document.activeElement?.getAttribute('role'));
  check(
    'git graph follow: ← on the fork (row 5) offers its 4 children (1, 2, 3, 4); Escape closes, the table keeps the keyboard',
    forked && JSON.stringify(childRows) === '[1,2,3,4]' && gone && focus === 'grid',
    `${JSON.stringify(childRows)} · closed ${gone} · focus ${focus}`,
  );

  await drag(-moved);
  await page.setViewportSize(viewport);
};
