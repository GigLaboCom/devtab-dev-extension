// Two branches against each other in the Git log of «Projects» with a companion, in the built extension against the
// fake host (the scripted companion's G-REAL, whose `git.graph.compare` works out what each head reaches,
// ./graphMethods.mjs), run by scripts/e2e-projects.mjs after ./graphOrder.mjs: «Compare branches…», `a` against `b` →
// one `git.graph.compare`, one commit in each list (Commit a1, Commit b1) and the shared commit Commit c37;
// `main` against `topic` → «Everything in topic is in main.» and 41 commits only in main. Screenshots: a against b in
// light and dark, main against topic.

/* global document, location -- page.evaluate callbacks run in the page */

import { themeMode } from '../e2e-theme.mjs';

const PROJECT = 'p_abcdefgh23';

export const runCompanionGraphCompare = async ({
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
  const arrived = n => grid.locator(`[role="row"][data-row="${n}"][data-sha]`);
  const compare = log.locator('.kit-projects-log-compare');
  const side = branch => compare.getByRole('region', { name: `Only in ${branch}`, exact: true });
  const sideRows = branch =>
    side(branch)
      .locator('li[data-sha] .kit-projects-log-summary')
      .evaluateAll(spans => spans.map(s => s.textContent));
  const field = name => compare.getByRole('combobox', { name, exact: true });
  const choose = async (name, branch) => {
    await field(name).click();
    await field(name).fill(branch);
    await compare.getByRole('listbox', { name, exact: true }).waitFor({ timeout: 5_000 });
    await field(name).press('Enter');
  };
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
  // The table is brought up to date after the new connection: its snapshot is the one compared, so wait for it.
  for (let i = 0; i < 40 && calls(reconnectedFrom, 'git.graph.rows').length === 0; i++) await sleep(250);
  await sleep(300);
  await arrived(0).waitFor({ timeout: 10_000 });

  // The bottom panel made taller, so both lists are seen; back as it was at the end.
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

  // ---- «Compare branches…», a against b ---------------------------------------------------------------------------
  let from = logOf().length;
  await log.getByRole('button', { name: 'Compare branches…', exact: true }).click();
  await field('Branch').waitFor({ timeout: 10_000 });
  const startedWith = { branch: await field('Branch').inputValue(), against: await field('Against').inputValue() };
  await choose('Branch', 'a');
  await choose('Against', 'b');
  const shared = compare.locator('[data-compare-base]');
  const listed = (await done(side('b').locator('li[data-sha]'))) && (await done(side('a').locator('li[data-sha]')));
  for (let i = 0; i < 20 && !(await shared.innerText()).includes('Commit c37'); i++) await sleep(100);
  await page.mouse.move(0, 0);
  await sleep(300);
  const ab = {
    startedWith,
    listed,
    onlyA: await sideRows('a'),
    onlyB: await sideRows('b'),
    shared: await shared.innerText(),
    // The fake host logs no parameters of this method: the lists say which rows were compared.
    compares: calls(from, 'git.graph.compare').length,
  };
  await shoot(page, 'git-graph-compare-a-b-light.png');
  check(
    'git graph compare: «Compare branches…» starts with the current branch; a against b — one git.graph.compare, Commit a1 only in a, Commit b1 only in b, they share Commit c37',
    startedWith.branch === 'main' &&
      listed &&
      JSON.stringify(ab.onlyA) === '["Commit a1"]' &&
      JSON.stringify(ab.onlyB) === '["Commit b1"]' &&
      /^They share [0-9a-f]{7} Commit c37$/.test(ab.shared) &&
      ab.compares === 1,
    JSON.stringify(ab),
  );
  await themeMode(ctx, base, 'Dark');
  await page.locator('html[data-mode="dark"]').waitFor({ timeout: 5_000 });
  await sleep(600);
  await shoot(page, 'git-graph-compare-a-b-dark.png');
  await themeMode(ctx, base, 'System');
  await page.locator('html[data-mode="light"]').waitFor({ timeout: 5_000 });

  // ---- main against topic: everything in topic is in main ---------------------------------------------------------
  from = logOf().length;
  await choose('Branch', 'main');
  await choose('Against', 'topic');
  const merged = await done(compare.getByText('Everything in topic is in main.', { exact: true }));
  await sleep(300);
  const mt = {
    merged,
    count: merged ? await side('main').locator('[data-compare-count]').innerText() : '',
    shared: await compare.locator('[data-compare-base]').innerText(),
    // main against b, then main against topic: one each.
    compares: calls(from, 'git.graph.compare').length,
  };
  await shoot(page, 'git-graph-compare-main-topic-light.png');
  check(
    'git graph compare: main against topic — «Everything in topic is in main.», 41 commits only in main, they share Commit f2',
    merged && mt.count === '41 commits' && /Commit f2$/.test(mt.shared) && mt.compares === 2,
    JSON.stringify(mt),
  );

  // Left as found: the table at the top, the panel's size back.
  await page.evaluate(() => {
    const scroller = document.querySelector('.kit-projects-log-graph-scroll');
    scroller.scrollTop = 0;
    scroller.dispatchEvent(new Event('scroll'));
  });
  await arrived(0).waitFor({ timeout: 10_000 });
  await drag(-moved);
};
