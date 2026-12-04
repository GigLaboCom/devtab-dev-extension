// The Git log's highlights and «which branches hold this commit», in the built extension against the fake host (the
// scripted companion's G-REAL, ./graphMethods.mjs, whose `git.graph.containing` counts on its own model), run by
// scripts/e2e-projects.mjs after ./graphLabels.mjs: the rows p2 (43) and p1 (45) are not on the current branch's
// background, every other row is; the person's own commits have the author in bold, a merge its subject muted; «Current
// branch» turned off in the «Highlight» menu takes the background away. f1 chosen (row 42) → «In 7 branches: main,
// origin/main, a, b, c» and «Show all», which shows the seven. Screenshots: light and dark.

/* global document, location, getComputedStyle -- page.evaluate callbacks run in the page */

import { themeMode } from '../e2e-theme.mjs';
import { nameSha } from './graphMethods.mjs';

const PROJECT = 'p_abcdefgh23';
const ROW = 24;

export const runCompanionGraphHighlights = async ({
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
  const arrived = n => grid.locator(`[role="row"][data-row="${n}"][data-sha]`);
  const scrollTo = top =>
    page.evaluate(t => {
      const box = document.querySelector('.kit-projects-log-graph-scroll');
      box.scrollTop = t;
      box.dispatchEvent(new Event('scroll'));
    }, top);
  const splitter = page.locator('.kit-projects-splitter[data-axis="y"]');
  const drag = async dy => {
    const at = await splitter.boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2 + dy, { steps: 8 });
    await page.mouse.up();
  };
  /** The drawn rows as the page styles them, and the colours of the tokens they should have. */
  const looks = () =>
    grid.evaluate(table => {
      const colour = (property, value) => {
        const probe = document.createElement('div');
        probe.style[property] = value;
        table.appendChild(probe);
        const got = getComputedStyle(probe)[property];
        probe.remove();
        return got;
      };
      return {
        muted: colour('backgroundColor', 'var(--muted)'),
        mutedText: colour('color', 'var(--muted-foreground)'),
        text: colour('color', 'var(--foreground)'),
        rows: [...table.querySelectorAll('[role="row"][data-sha]')].map(r => ({
          row: Number(r.dataset.row),
          tinted: r.hasAttribute('data-tinted'),
          background: getComputedStyle(r).backgroundColor,
          mine: r.hasAttribute('data-mine'),
          bold: r.hasAttribute('data-bold-author'),
          weight: r.querySelector('.kit-projects-log-graph-author')
            ? Number(getComputedStyle(r.querySelector('.kit-projects-log-graph-author')).fontWeight)
            : null,
          dimmed: r.hasAttribute('data-dimmed'),
          summary: getComputedStyle(r.querySelector('.kit-projects-log-graph-summary')).color,
          name: r.getAttribute('aria-label'),
        })),
      };
    });
  const line = () => log.locator('[data-log-branches]');
  /** The line's text without its «Show all». */
  const lineText = () =>
    line().evaluate(p => {
      const copy = p.cloneNode(true);
      copy.querySelector('[data-log-branches-all]')?.remove();
      return copy.textContent.trim();
    });
  const highlightMenu = async () => {
    await log.getByRole('button', { name: 'Highlight' }).click();
    return page.getByRole('menu');
  };

  await freshHost({ mode: 'normal' });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  await arrived(0).waitFor({ timeout: 10_000 });
  await drag(-320);
  await scrollTo(36 * ROW);
  await arrived(48).waitFor({ timeout: 10_000 });
  await page.mouse.move(0, 0);
  await sleep(200);

  // ---- the rows: the current branch's background, my commits' author in bold, merges muted ---------------------------
  // Wide enough for the Author column (it is left out under 520 px); its own size back after.
  await grid.evaluate(table => {
    table.style.flex = 'none';
    table.style.width = '800px';
  });
  const box = () =>
    grid.evaluate(table => ({
      width: table.getBoundingClientRect().width,
      columns: table.dataset.columns,
      scroller: table.querySelector('.kit-projects-log-graph-scroll')?.clientWidth,
      list: table.parentElement?.getBoundingClientRect().width,
      rows: [...table.querySelectorAll('[role="row"][data-row]')].map(r => r.dataset.row).join(' '),
    }));
  try {
    await grid
      .locator('.kit-projects-log-graph-row .kit-projects-log-graph-author')
      .first()
      .waitFor({ timeout: 5_000 });
  } catch (error) {
    throw new Error(`no Author column in a table 800 px wide: ${JSON.stringify(await box())}`, { cause: error });
  }
  await sleep(200);
  const seen = await looks();
  await grid.evaluate(table => {
    table.style.flex = '';
    table.style.width = '';
  });
  const byRow = new Map(seen.rows.map(r => [r.row, r]));
  const off = [43, 45].map(r => byRow.get(r));
  const on = seen.rows.filter(r => r.row !== 43 && r.row !== 45);
  check(
    'git graph highlights: rows p2 (43) and p1 (45) without the current branch’s background; every other row on it, named so',
    off.every(
      r => r && !r.tinted && r.background === 'rgba(0, 0, 0, 0)' && !r.name.includes('on the current branch'),
    ) &&
      on.length >= 10 &&
      on.every(r => r.tinted && r.background === seen.muted && r.name.endsWith(', on the current branch')),
    JSON.stringify({ muted: seen.muted, off, on: on.map(r => [r.row, r.tinted, r.background]) }),
  );
  const m1 = byRow.get(38);
  const plain = byRow.get(39);
  check(
    'git graph highlights: my commits’ author in bold, no other; the merge M1 (38) with its subject muted, c05 (39) not',
    seen.rows.every(r => r.bold === r.mine && r.weight !== null && (r.mine ? r.weight >= 600 : r.weight < 600)) &&
      seen.rows.some(r => r.mine) &&
      m1?.dimmed === true &&
      m1.summary === seen.mutedText &&
      plain?.dimmed === false &&
      plain.summary === seen.text,
    JSON.stringify({ rows: seen.rows.map(r => [r.row, r.mine, r.bold, r.weight, r.dimmed]), m1, plain }),
  );

  // ---- «Current branch» off in the menu: no row tinted; on again ------------------------------------------------------
  await (await highlightMenu()).getByRole('menuitemcheckbox', { name: 'Current branch' }).click();
  await page.waitForFunction(() => !document.querySelector('.kit-projects-log-graph-row[data-tinted]'), null, {
    timeout: 5_000,
  });
  const untinted = await looks();
  await (await highlightMenu()).getByRole('menuitemcheckbox', { name: 'Current branch' }).click();
  await page.locator('.kit-projects-log-graph-row[data-tinted]').first().waitFor({ timeout: 5_000 });
  check(
    'git graph highlights: «Current branch» off in the «Highlight» menu — no row on its background; on again — back',
    untinted.rows.every(r => !r.tinted && r.background === 'rgba(0, 0, 0, 0)') &&
      untinted.rows.some(r => r.bold) &&
      (await page.locator('.kit-projects-log-graph-row[data-tinted]').count()) >= 10,
    JSON.stringify(untinted.rows.map(r => [r.row, r.tinted, r.background])),
  );

  // ---- f1 chosen: which branches hold it -----------------------------------------------------------------------------
  const from = logOf().length;
  await arrived(42).click();
  const f1 = nameSha('f1');
  await log.locator(`[data-commit="${f1}"]`).waitFor({ timeout: 10_000 });
  await log.locator('[data-log-branches="some"]').waitFor({ timeout: 10_000 });
  const first = {
    text: await lineText(),
    showAll: await log.getByRole('button', { name: 'Show all' }).count(),
    bold: await line().locator('strong').allInnerTexts(),
    asked: calls(from, 'git.graph.containing').map(c => c.params?.row),
    found: calls(from, 'git.graph.find').length,
  };
  await page.mouse.move(0, 0);
  await sleep(300);
  await shoot(log, 'git-graph-highlights-light.png');
  await log.getByRole('button', { name: 'Show all' }).click();
  const all = await lineText();
  check(
    'git graph which branches: f1 chosen — «In 7 branches: main, origin/main, a, b, c» and «Show all» (one call, no find); then all seven',
    first.text === 'In 7 branches: main, origin/main, a, b, c' &&
      first.showAll === 1 &&
      JSON.stringify(first.bold) === '["main"]' &&
      JSON.stringify(first.asked) === '[42]' &&
      first.found === 0 &&
      all === 'In 7 branches: main, origin/main, a, b, c, long, topic',
    `${JSON.stringify(first)} · ${all}`,
  );
  await themeMode(ctx, base, 'Dark');
  await page.locator('html[data-mode="dark"]').waitFor({ timeout: 5_000 });
  await page.mouse.move(0, 0);
  await sleep(600);
  await shoot(log, 'git-graph-highlights-dark.png');
  await themeMode(ctx, base, 'System');
  await page.locator('html[data-mode="light"]').waitFor({ timeout: 5_000 });

  await scrollTo(0);
  await drag(320);
  await freshHost({ mode: 'normal' });
};
