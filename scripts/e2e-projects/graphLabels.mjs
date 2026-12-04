// The labels of the Git log's table in «Projects» with a companion, in the built extension against the fake host (the
// scripted companion's G-REAL, ./graphMethods.mjs), run by scripts/e2e-projects.mjs after ./graph.mjs: row 0 has the
// plaques `main` (the current branch, in bold) and `v1.0`, row 1 `origin/main`; with `origin/main` on M2 as well the
// two are one plaque `origin & main`; in a narrow view (420 px) what does not fit is `+N`, whose tooltip names the rest.
// Screenshots: the labels in light and dark, and the narrow view with its badge.

/* global document, location, getComputedStyle -- page.evaluate callbacks run in the page */

import { themeMode } from '../e2e-theme.mjs';
import { G_REAL } from './graphMethods.mjs';

const PROJECT = 'p_abcdefgh23';

export const runCompanionGraphLabels = async ({
  ctx,
  base,
  page,
  check,
  shoot,
  sleep,
  command,
  setMode,
  waitState,
}) => {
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
  /** A row's plaques and badge as the page has them. */
  const labelsOf = n =>
    arrived(n).evaluate(row => ({
      plaques: [...row.querySelectorAll('.kit-projects-log-graph-label')].map(p => ({
        kind: p.getAttribute('data-kind'),
        text: p.querySelector('.kit-projects-log-graph-label-text')?.textContent,
        bold: getComputedStyle(p.querySelector('.kit-projects-log-graph-label-text')).fontWeight,
        title: p.getAttribute('title'),
      })),
      more: row.querySelector('.kit-projects-log-graph-more')?.textContent ?? null,
      moreTitle: row.querySelector('.kit-projects-log-graph-more')?.getAttribute('title') ?? null,
      room: Number.parseFloat(row.querySelector('.kit-projects-log-graph-labels')?.style.maxWidth ?? 'NaN'),
      used: row.querySelector('.kit-projects-log-graph-labels')?.scrollWidth ?? 0,
      name: row.getAttribute('aria-label'),
    }));
  const withM2 = refs => [{ ...G_REAL[0], refs }, ...G_REAL.slice(1)];
  const head = { name: 'HEAD', kind: 'head', current: false };
  const main = { name: 'main', kind: 'local', current: true };
  const originMain = { name: 'origin/main', kind: 'remote', current: false };
  const tag = name => ({ name, kind: 'tag', current: false });

  // ---- G-REAL: row 0 `main` (bold) and `v1.0`, row 1 `origin/main` -------------------------------------------------
  await freshHost({ mode: 'normal' });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  await arrived(1).waitFor({ timeout: 10_000 });
  const row0 = await labelsOf(0);
  const row1 = await labelsOf(1);
  check(
    'git graph labels: row 0 — `main` (the current branch, bold) and `v1.0`; row 1 — `origin/main`; in the rows’ names',
    JSON.stringify(row0.plaques.map(p => [p.kind, p.text])) === '[["current","main"],["tag","v1.0"]]' &&
      Number(row0.plaques[0].bold) >= 600 &&
      Number(row0.plaques[1].bold) < 600 &&
      row0.more === null &&
      row0.name.includes('branches: main') &&
      row0.name.includes('tags: v1.0') &&
      JSON.stringify(row1.plaques.map(p => [p.kind, p.text])) === '[["remote","origin/main"]]',
    `${JSON.stringify(row0)} · ${JSON.stringify(row1.plaques)}`,
  );

  // ---- `origin/main` on M2 too: one plaque `origin & main` ---------------------------------------------------------
  const G = withM2([head, main, originMain, tag('v1.0')]).map(c => (c.name === 'O' ? { ...c, refs: [] } : c));
  await freshHost({ mode: 'normal', graph: G });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  await arrived(1).waitFor({ timeout: 10_000 });
  const paired = await labelsOf(0);
  check(
    'git graph labels: `origin/main` on M2 — one plaque `origin & main` (current), its tooltip both names; then `v1.0`',
    JSON.stringify(paired.plaques.map(p => [p.kind, p.text, p.title])) ===
      JSON.stringify([
        ['current', 'origin & main', 'main\norigin/main'],
        ['tag', 'v1.0', 'v1.0'],
      ]),
    JSON.stringify(paired),
  );
  const splitter = page.locator('.kit-projects-splitter[data-axis="y"]');
  const drag = async dy => {
    const at = await splitter.boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2 + dy, { steps: 8 });
    await page.mouse.up();
  };
  await drag(-200);
  await sleep(400);
  await shoot(log, 'git-graph-labels-light.png');
  await themeMode(ctx, base, 'Dark');
  await page.locator('html[data-mode="dark"]').waitFor({ timeout: 5_000 });
  await sleep(600);
  await shoot(log, 'git-graph-labels-dark.png');
  await themeMode(ctx, base, 'System');
  await page.locator('html[data-mode="light"]').waitFor({ timeout: 5_000 });

  // ---- a narrow view (420 px): `+N` and its tooltip --------------------------------------------------------------------
  const crowded = [
    head,
    main,
    originMain,
    { name: 'release-1.0', kind: 'local', current: false },
    tag('v1.0'),
    tag('v1.0.1'),
  ];
  await freshHost({ mode: 'normal', graph: withM2(crowded).map(c => (c.name === 'O' ? { ...c, refs: [] } : c)) });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  await arrived(1).waitFor({ timeout: 10_000 });
  await grid.evaluate(table => {
    table.style.flex = 'none';
    table.style.width = '420px';
  });
  await page.waitForFunction(
    () => !!document.querySelector('[role="row"][data-row="0"] .kit-projects-log-graph-more'),
    null,
    { timeout: 10_000 },
  );
  const narrow = await labelsOf(0);
  const named = [...narrow.plaques.flatMap(p => p.title.split('\n')), ...(narrow.moreTitle?.split('\n') ?? [])];
  const hidden = narrow.moreTitle?.split('\n') ?? [];
  check(
    'git graph labels: a narrow view (420 px) — the plaques that fit, then `+N` naming the rest; nothing beyond its room',
    narrow.plaques.length >= 1 &&
      narrow.plaques[0].text === 'origin & main' &&
      narrow.more === `+${hidden.length}` &&
      JSON.stringify(named.sort()) ===
        JSON.stringify(['main', 'origin/main', 'release-1.0', 'v1.0', 'v1.0.1'].sort()) &&
      narrow.used <= narrow.room,
    JSON.stringify(narrow),
  );
  await sleep(300);
  await shoot(log, 'git-graph-labels-narrow.png');
  // The table outlives a new connection now (step 13): its own size back.
  await grid.evaluate(table => {
    table.style.flex = '';
    table.style.width = '';
  });
  await drag(200);

  await freshHost({ mode: 'normal' });
};
