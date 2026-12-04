// The Git log's table with the commit graph in «Projects» with a companion, in the built extension against the fake
// host (./fake-host.mjs, the scripted companion of ./companion.mjs and its ./graphMethods.mjs: G-REAL, 49 commits), run
// by scripts/e2e-projects.mjs: the graph is drawn (HEAD's ring, the arrow of the long edge), only the rows in view are
// in the page, a scroll brings its rows, the keys move the choice and show its commit, ⌘-click compares two, the
// blame's commit is found in the table and shown in the middle; a companion without the graph's methods keeps the list
// and asks nothing of them; no repository and an empty one say so. Measured, not checked: the time from
// `git.graph.open` to the first row drawn, and the long tasks of a fast scroll through 200 000 rows. Screenshots: the
// table in light and dark (its top: HEAD's ring, the labels, the octopus, the long edge's arrow down; its bottom: the
// long edge's arrow up, the merge of a branch, a branch of its own), the blame's commit found.

/* global document, window, location, MutationObserver, requestAnimationFrame -- page.evaluate callbacks run in the page */

import { themeMode } from '../e2e-theme.mjs';
import { nameSha } from './graphMethods.mjs';

const PROJECT = 'p_abcdefgh23';
const ROW = 24;

export const runCompanionGraph = async ({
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
  time,
}) => {
  const calls = (from, prefix) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method?.startsWith(prefix));
  const log = page.getByRole('region', { name: 'Git log' });
  const grid = log.getByRole('grid', { name: 'Commits' });
  const frame = page.locator('iframe.kit-projects-frame');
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
  const row = n => grid.locator(`[role="row"][data-row="${n}"]`);
  const arrived = n => grid.locator(`[role="row"][data-row="${n}"][data-sha]`);
  /** The table's scrolled box: its scroll, its height, the rows in the page, the rows seen that have not come. */
  const view = () =>
    page.evaluate(() => {
      const box = document.querySelector('.kit-projects-log-graph-scroll');
      if (!box) return null;
      const first = Math.floor(box.scrollTop / 24);
      const last = Math.floor((box.scrollTop + box.clientHeight - 1) / 24);
      const rows = [...box.querySelectorAll('[role="row"][data-row]')];
      return {
        scrollTop: box.scrollTop,
        height: box.clientHeight,
        drawn: rows.length,
        seen: last - first + 1,
        busySeen: rows.filter(r => {
          const n = Number(r.getAttribute('data-row'));
          return n >= first && n <= last && r.getAttribute('aria-busy') === 'true';
        }).length,
      };
    });
  const scrollTo = top =>
    page.evaluate(t => {
      const box = document.querySelector('.kit-projects-log-graph-scroll');
      box.scrollTop = t;
      box.dispatchEvent(new Event('scroll'));
    }, top);
  const selected = () =>
    grid.locator('[role="row"][aria-selected="true"]').evaluateAll(rows => rows.map(r => Number(r.dataset.row)));

  // ---- the graph is drawn: HEAD's ring on row 0, the long edge's arrow on row 1 ------------------------------------
  await freshHost({ mode: 'normal' });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  await arrived(0).waitFor({ timeout: 10_000 });
  // When the first row of a new snapshot is drawn, by the page's clock (the host's log has the same one): the companion
  // comes back, the table goes while the graph is opened again, and its first row is drawn.
  await page.evaluate(() => {
    window.__firstRowAt = null;
    let gone = false;
    const seen = new MutationObserver(() => {
      if (!document.querySelector('.kit-projects-log-graph')) gone = true;
      else if (
        gone &&
        document.querySelector('.kit-projects-log-graph [role="row"][data-row="0"][data-sha] [data-node]')
      ) {
        window.__firstRowAt = Date.now();
        seen.disconnect();
      }
    });
    seen.observe(document.body, { subtree: true, childList: true });
  });
  let from = logOf().length;
  await freshHost({ mode: 'normal' });
  await arrived(0).waitFor({ timeout: 10_000 });
  await row(0).locator('[data-node="0"][data-head]').waitFor({ timeout: 10_000 });
  const ring = await row(0).locator('[data-node="0"][data-head] circle[r="5"]').count();
  const arrow = await row(1).locator('[data-target="37"][data-piece="arrowDown"]').count();
  const opened = calls(from, 'git.graph.open')[0];
  const firstRowAt = await page.evaluate(() => window.__firstRowAt);
  if (opened && firstRowAt)
    time('git graph: git.graph.open to the first row drawn (scripted companion)', firstRowAt - opened.at, 500);
  await sleep(300);
  await shoot(page, 'git-graph-first.png');
  check(
    'git graph: the table is drawn — row 0 a node with HEAD’s ring, row 1 the long edge’s arrow down to row 37',
    ring === 1 && arrow === 1 && calls(from, 'git.graph.rows').length >= 1 && calls(from, 'git.log').length === 0,
    `ring ${ring} · arrow ${arrow} · rows calls ${calls(from, 'git.graph.rows').length} · git.log ${calls(from, 'git.log').length}`,
  );

  // ---- only what is seen is drawn -------------------------------------------------------------------------------------
  const seenNow = await view();
  check(
    'git graph: only what is seen is drawn — rows in the page ≤ the rows seen + 21',
    seenNow && seenNow.drawn <= seenNow.seen + 21,
    JSON.stringify(seenNow),
  );

  // ---- a scroll to row 40 brings it --------------------------------------------------------------------------------
  await scrollTo(40 * ROW - 48);
  await arrived(40).waitFor({ timeout: 10_000 });
  const f2 = await row(40).innerText();
  await sleep(200);
  const afterScroll = await view();
  check(
    'git graph: a scroll to row 40 — `Commit f2` comes, no placeholder left among the rows seen',
    f2.includes('Commit f2') && afterScroll.busySeen === 0,
    `${JSON.stringify(f2)} · ${JSON.stringify(afterScroll)}`,
  );

  // ---- the keys: End, Home ---------------------------------------------------------------------------------------
  await grid.focus();
  await page.keyboard.press('End');
  await grid.locator('[role="row"][data-row="48"][aria-selected="true"]').waitFor({ timeout: 10_000 });
  const c00 = nameSha('c00');
  const endShown = await log
    .locator(`[data-commit="${c00}"]`)
    .waitFor({ timeout: 10_000 })
    .then(
      () => true,
      () => false,
    );
  const endSelected = await selected();
  await page.keyboard.press('Home');
  await grid.locator('[role="row"][data-row="0"][aria-selected="true"]').waitFor({ timeout: 10_000 });
  const homeSelected = await selected();
  const focused = await page.evaluate(() => document.activeElement?.getAttribute('role'));
  check(
    'git graph: the keys — the table focused, End chooses row 48 and shows c00 on the right, Home row 0',
    endShown && JSON.stringify(endSelected) === '[48]' && JSON.stringify(homeSelected) === '[0]' && focused === 'grid',
    `End ${JSON.stringify(endSelected)} shown ${endShown} · Home ${JSON.stringify(homeSelected)} · focus ${focused}`,
  );

  // ---- ⌘-click compares two -------------------------------------------------------------------------------------------
  await arrived(2).click();
  await arrived(5).click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] });
  const compared = log.locator('[data-compare]');
  await compared.waitFor({ timeout: 10_000 });
  const comparedTitle = await compared.locator('.kit-projects-log-title').innerText();
  check(
    'git graph: ⌘-click (Ctrl-click) a second row — the two compared on the right, the lower one older',
    comparedTitle === `Changes from ${nameSha('c37').slice(0, 7)} to ${nameSha('c1').slice(0, 7)}`,
    comparedTitle,
  );

  // ---- the blame's commit: found in the table (git.graph.find), chosen, in view ----------------------------------------
  await freshHost({ mode: 'normal', graphBlame: true });
  await go(`#/projects/${PROJECT}`);
  await go(`#/projects/${PROJECT}/${encodeURIComponent('src/app.txt')}`);
  await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
  await page.locator('.kit-projects-save[data-state="saved"]').waitFor({ timeout: 15_000 });
  await openLog();
  await arrived(0).waitFor({ timeout: 10_000 });
  from = logOf().length;
  await page.getByRole('button', { name: 'Blame', exact: true }).click();
  await page.locator('[data-blame="on"]').waitFor({ timeout: 10_000 });
  // Waited for only against a hang: the call is what is checked.
  for (let i = 0; i < 200 && !calls(from, 'git.blame').length; i++) await sleep(50);
  await sleep(400);
  const box = await frame.boundingBox();
  await page.mouse.click(box.x + 60, box.y + 20);
  const f1 = nameSha('f1');
  const chose = await grid
    .locator('[role="row"][data-row="42"][aria-selected="true"]')
    .waitFor({ timeout: 10_000 })
    .then(
      () => true,
      () => false,
    );
  const askedView = await view();
  const inView = askedView && 42 * ROW >= askedView.scrollTop && 43 * ROW <= askedView.scrollTop + askedView.height;
  const found = calls(from, 'git.graph.find');
  const blameShown = await log.locator(`[data-commit="${f1}"]`).count();
  await sleep(300);
  await shoot(page, 'git-graph-blame.png');
  check(
    'git graph: the blame’s commit f1 — found (git.graph.find), row 42 chosen and in view, its commit on the right',
    chose && inView && found.some(c => c.params?.sha === f1) && blameShown === 1,
    `chosen ${chose} · ${JSON.stringify(askedView)} · find ${JSON.stringify(found.map(c => c.params?.sha))} · shown ${blameShown}`,
  );
  await page.getByRole('button', { name: 'Blame', exact: true }).click();

  // ---- screenshots, light and dark: the bottom panel made taller for them, then as it was ------------------------------
  await freshHost({ mode: 'normal' });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  // A new connection keeps the place the blame's commit was read at (./graphRefresh.mjs): back to the top, again if
  // the refresh lands after the scroll.
  await grid.locator('[role="row"][data-sha]').first().waitFor({ timeout: 10_000 });
  for (let i = 0; i < 40 && !(await arrived(0).isVisible()); i++) {
    await scrollTo(0);
    await sleep(250);
  }
  await arrived(0).waitFor({ timeout: 10_000 });
  const splitter = page.locator('.kit-projects-splitter[data-axis="y"]');
  const drag = async dy => {
    const at = await splitter.boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2 + dy, { steps: 8 });
    await page.mouse.up();
  };
  await drag(-320);
  await arrived(1).click();
  await sleep(400);
  await shoot(page, 'git-graph-light-top.png');
  await scrollTo(26 * ROW);
  await arrived(44).waitFor({ timeout: 10_000 });
  await arrived(38).click();
  await sleep(400);
  await shoot(page, 'git-graph-light-bottom.png');
  await themeMode(ctx, base, 'Dark');
  await page.locator('html[data-mode="dark"]').waitFor({ timeout: 5_000 });
  await sleep(600);
  await shoot(page, 'git-graph-dark-bottom.png');
  await scrollTo(0);
  await arrived(1).click();
  await sleep(400);
  await shoot(page, 'git-graph-dark-top.png');
  await themeMode(ctx, base, 'System');
  await page.locator('html[data-mode="light"]').waitFor({ timeout: 5_000 });
  await drag(320);

  // ---- 200 000 commits: a fast scroll, its long tasks measured -------------------------------------------------------
  await freshHost({ mode: 'normal', graph: 'big' });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  await arrived(0).waitFor({ timeout: 10_000 });
  const spacer = await grid.locator('.kit-projects-log-graph-rows').evaluate(e => e.getBoundingClientRect().height);
  const long = await page.evaluate(
    () =>
      new Promise(resolve => {
        const tasks = [];
        const observer = new PerformanceObserver(list => tasks.push(...list.getEntries().map(e => e.duration)));
        observer.observe({ type: 'longtask', buffered: false });
        const box = document.querySelector('.kit-projects-log-graph-scroll');
        let frame = 0;
        let most = 0;
        const step = () => {
          box.scrollTop = Math.round((((frame * 7919) % 100) / 100) * (box.scrollHeight - box.clientHeight));
          box.dispatchEvent(new Event('scroll'));
          most = Math.max(most, box.querySelectorAll('[role="row"][data-row]').length);
          frame += 1;
          if (frame < 120) requestAnimationFrame(step);
          else
            setTimeout(() => {
              observer.disconnect();
              resolve({
                frames: frame,
                tasks: tasks.length,
                longest: Math.max(0, ...tasks),
                most,
                seen: Math.ceil(box.clientHeight / 24) + 1,
              });
            }, 500);
        };
        requestAnimationFrame(step);
      }),
  );
  time(
    'git graph: the longest task of a fast scroll through 200 000 rows (120 frames)',
    long.longest,
    50,
    `${long.tasks} long tasks`,
  );
  await page.waitForFunction(
    () => {
      const box = document.querySelector('.kit-projects-log-graph-scroll');
      const first = Math.floor(box.scrollTop / 24);
      return !!box.querySelector(`[role="row"][data-row="${first + 1}"][data-sha]`);
    },
    null,
    { timeout: 15_000 },
  );
  check(
    'git graph: 200 000 commits — a table 4 800 000 px tall, scrolled anywhere in fast frames, never more rows than seen + 21',
    spacer === 4_800_000 && long.most <= long.seen + 21,
    `${spacer} · ${JSON.stringify(long)}`,
  );

  // ---- a companion without the graph's methods: the list, nothing of git.graph.* asked -----------------------------
  from = logOf().length;
  await freshHost({ mode: 'normal', graph: false });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  await log.locator('.kit-projects-log-commits .kit-projects-log-commit').first().waitFor({ timeout: 10_000 });
  const tables = await log.getByRole('grid').count();
  check(
    'git graph: a companion without the graph’s methods — the list as before, not one git.graph.* call',
    tables === 0 && calls(from, 'git.graph.').length === 0 && calls(from, 'git.log').length >= 1,
    `grids ${tables} · git.graph.* ${calls(from, 'git.graph.').length}`,
  );

  // ---- no repository; an empty one -----------------------------------------------------------------------------------
  await freshHost({ mode: 'normal', graph: 'not-repository' });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  const none = await log.locator('[data-log="not-repository"]').innerText({ timeout: 10_000 });
  check('git graph: not a repository — the phrase as before', none === 'This project isn’t a git repository.', none);
  await freshHost({ mode: 'normal', graph: 'empty' });
  await go(`#/projects/${PROJECT}`);
  await openLog();
  const empty = await log.locator('[data-log="empty"]').innerText({ timeout: 10_000 });
  check('git graph: an empty repository — «No commits yet.»', empty === 'No commits yet.', empty);

  await freshHost({ mode: 'normal' });
};
