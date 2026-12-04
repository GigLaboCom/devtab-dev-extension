// The order switch of the Git log's graph in «Projects» with a companion, in the built extension against the fake host
// (the scripted companion's G-REAL, ./graphMethods.mjs, in both orders), run by scripts/e2e-projects.mjs after
// ./graphFollow.mjs: «By date» first; f1 chosen (row 42); «Merges grouped» → one `git.graph.open` with order grouped and
// one `git.graph.find` for f1, f1 still chosen (row 40) and in view, the row under M1 (row 38) `Commit f2`; «By date» →
// row 42 again. Screenshots: by date, grouped in light and dark.

/* global document, location -- page.evaluate callbacks run in the page */

import { nameSha } from './graphMethods.mjs';
import { themeMode } from '../e2e-theme.mjs';

const PROJECT = 'p_abcdefgh23';
const ROW = 24;

export const runCompanionGraphOrder = async ({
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
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method === method);
  const log = page.getByRole('region', { name: 'Git log' });
  const grid = log.getByRole('grid', { name: 'Commits' });
  const order = log.getByRole('radiogroup', { name: 'Order' });
  const item = name => order.getByRole('radio', { name, exact: true });
  const arrived = n => grid.locator(`[role="row"][data-row="${n}"][data-sha]`);
  const chosen = n => grid.locator(`[role="row"][data-row="${n}"][aria-selected="true"]`);
  const selected = () =>
    grid
      .locator('[role="row"][aria-selected="true"]')
      .evaluateAll(rows => rows.map(r => ({ row: Number(r.dataset.row), sha: r.dataset.sha })));
  const box = () =>
    page.evaluate(() => {
      const scroller = document.querySelector('.kit-projects-log-graph-scroll');
      return { scrollTop: scroller.scrollTop, height: scroller.clientHeight };
    });
  const inView = (row, at) => row * ROW >= at.scrollTop && (row + 1) * ROW <= at.scrollTop + at.height;
  const scrollTo = top =>
    page.evaluate(t => {
      const scroller = document.querySelector('.kit-projects-log-graph-scroll');
      scroller.scrollTop = t;
      scroller.dispatchEvent(new Event('scroll'));
    }, top);
  const done = locator =>
    locator.waitFor({ timeout: 10_000 }).then(
      () => true,
      () => false,
    );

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

  // The bottom panel made taller, so a merge and what it brought in are seen together; back as it was at the end.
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
  await drag(-320);
  await sleep(300);
  const moved = (await splitterAt()) - before;

  // ---- by date: f1 chosen on row 42 ---------------------------------------------------------------------------------
  const f1 = nameSha('f1');
  const byDateFirst = (await item('By date').getAttribute('aria-checked')) === 'true';
  await scrollTo(30 * ROW);
  await arrived(42).click();
  await log.locator(`[data-commit="${f1}"]`).waitFor({ timeout: 10_000 });
  await page.mouse.move(0, 0);
  await sleep(300);
  await shoot(page, 'git-graph-order-date-light.png');

  // ---- «Merges grouped»: f1 still chosen, now row 40, in view; the row under M1 is f2 -------------------------------
  let from = logOf().length;
  await item('Merges grouped').click();
  const regrouped = await done(chosen(40));
  await sleep(300);
  const grouped = {
    chosen: await selected(),
    view: await box(),
    underMerge: regrouped ? await arrived(39).innerText() : '',
    merge: regrouped ? await arrived(38).innerText() : '',
    pressed: await item('Merges grouped').getAttribute('aria-checked'),
    busy: await order.getAttribute('aria-busy'),
    opens: calls(from, 'git.graph.open').map(c => c.params?.order),
    finds: calls(from, 'git.graph.find').map(c => c.params?.sha),
  };
  await page.mouse.move(0, 0);
  await shoot(page, 'git-graph-order-grouped-light.png');
  check(
    'git graph order: «By date» first; f1 chosen, «Merges grouped» — one open (grouped) and one find, f1 still chosen on row 40 and in view, the row under M1 (38) is Commit f2',
    byDateFirst &&
      regrouped &&
      JSON.stringify(grouped.chosen) === JSON.stringify([{ row: 40, sha: f1 }]) &&
      inView(40, grouped.view) &&
      grouped.merge.includes('Commit M1') &&
      grouped.underMerge.includes('Commit f2') &&
      grouped.pressed === 'true' &&
      grouped.busy === 'false' &&
      JSON.stringify(grouped.opens) === '["grouped"]' &&
      grouped.finds.length === 1 &&
      f1.startsWith(grouped.finds[0]),
    JSON.stringify({ byDateFirst, ...grouped }),
  );
  await themeMode(ctx, base, 'Dark');
  await page.locator('html[data-mode="dark"]').waitFor({ timeout: 5_000 });
  await sleep(600);
  await shoot(page, 'git-graph-order-grouped-dark.png');
  await themeMode(ctx, base, 'System');
  await page.locator('html[data-mode="light"]').waitFor({ timeout: 5_000 });

  // ---- «By date»: row 42 again ----------------------------------------------------------------------------------------
  from = logOf().length;
  await item('By date').click();
  const back = await done(chosen(42));
  await sleep(300);
  const dated = {
    chosen: await selected(),
    view: await box(),
    opens: calls(from, 'git.graph.open').map(c => c.params?.order),
    finds: calls(from, 'git.graph.find').length,
  };
  check(
    'git graph order: «By date» again — f1 chosen on row 42, in view; one open (date), at most one find',
    back &&
      JSON.stringify(dated.chosen) === JSON.stringify([{ row: 42, sha: f1 }]) &&
      inView(42, dated.view) &&
      JSON.stringify(dated.opens) === '["date"]' &&
      dated.finds <= 1,
    JSON.stringify(dated),
  );

  // Left at the top, as found: the table keeps its place across the next check's reconnect.
  await scrollTo(0);
  await arrived(0).waitFor({ timeout: 10_000 });
  await drag(-moved);
};
