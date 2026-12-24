// The bottom panel's tiles and the project's terminal (docs: specs/project-panels.md), in the built extension against
// the fake host (the scripted companion with its terminal allowed), run by scripts/e2e-projects.mjs after the branches:
// the Terminal switch shows the project's terminal — the terminal page in a frame, `?project=<id>` — whose first shell
// opens in the project's folder (`terminal.open` with `{kind: 'project'}`); «Split right» puts the Git log beside it;
// the tiles come back after a reload, the shell attached again (no new one); a tile maximised and restored; the
// terminal collapsed to its head (kept over a reload) and expanded; the
// position moved to `off` — the frame says so; back to `allow`. Screenshots: the terminal alone, the two tiles, the
// maximised tile, the terminal collapsed, the `off` state, and a narrow window. The tiles are left as they were found (one tile).

/* global document, location, chrome -- page.evaluate callbacks run in the page */

const PROJECT = 'p_abcdefgh23';

export const runProjectTerminalPanel = async ({ page, check, shoot, sleep, command, logOf, waitState }) => {
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method === method);
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  };
  const switchOf = name =>
    page
      .locator('.kit-projects-switches')
      .getByRole('button', { name, exact: true })
      .and(page.locator('[aria-pressed]'));
  const tileViews = () =>
    page.evaluate(() => [...document.querySelectorAll('.kit-projects-tile')].map(t => t.getAttribute('data-view')));
  const frame = page.locator('iframe.kit-projects-terminal-frame');
  const bottom = page.locator('#projects-bottom');
  const forget = () =>
    page.evaluate(async id => {
      await chrome.storage.local.remove(`projects.tiles.${id}`);
      localStorage.removeItem(`projects-tiles-cache.${id}`);
    }, PROJECT);

  await go('#/projects');
  // The panels as found (`projectsLayout` and its copy): put back at the end, for the checks after this one.
  const found = await page.evaluate(async () => ({
    stored: (await chrome.storage.local.get('projectsLayout')).projectsLayout ?? null,
    copy: localStorage.getItem('projects-layout-cache'),
  }));
  await forget();
  await go(`#/projects/${PROJECT}`);
  const before = logOf().length;
  await switchOf('Terminal').click();
  await frame.waitFor({ timeout: 15_000 });
  let opened = [];
  for (let i = 0; i < 60 && opened.length === 0; i++) {
    await sleep(250);
    opened = calls(before, 'terminal.open');
  }
  const start = opened[0]?.params?.start;
  check(
    'project panels: the Terminal switch shows the project’s terminal; its shell opens in the project’s folder',
    (await frame.getAttribute('src'))?.endsWith(`?project=${PROJECT}&name=repo&home=${PROJECT}`) &&
      start?.kind === 'project' &&
      start?.project === PROJECT &&
      calls(before, 'terminal.attach').length > 0,
    JSON.stringify(start ?? null),
  );
  await sleep(800);
  await shoot(bottom, 'project-panels-terminal.png');

  await page.getByRole('button', { name: 'Split right', exact: true }).click();
  await page.locator('.kit-projects-tile').nth(1).waitFor({ timeout: 10_000 });
  // The new tile shows the first hidden view (History); the Git log takes its place.
  await switchOf('Git log').click();
  await page.getByRole('region', { name: 'Git log' }).waitFor({ timeout: 10_000 });
  const two = await tileViews();
  check(
    'project panels: «Split right» and a switch — the terminal and the Git log side by side',
    two.join() === 'terminal,log',
    two.join(),
  );
  await sleep(800);
  await shoot(page.locator('.kit-projects-workspace'), 'project-panels-tiles.png');

  // A reload: the tiles are the project's, the shell is attached again, not opened again.
  const reloadFrom = logOf().length;
  await page.reload();
  await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await waitState(page, 'ready');
  await frame.waitFor({ timeout: 15_000 });
  let attached = [];
  for (let i = 0; i < 60 && attached.length === 0; i++) {
    await sleep(250);
    attached = calls(reloadFrom, 'terminal.attach');
  }
  const back = await tileViews();
  check(
    'project panels: after a reload the tiles come back and the shell is attached again, no new one',
    back.join() === 'terminal,log' && attached.length > 0 && calls(reloadFrom, 'terminal.open').length === 0,
    `${back.join()}; attach ${attached.length}, open ${calls(reloadFrom, 'terminal.open').length}`,
  );

  await page.getByRole('button', { name: 'Maximise Terminal', exact: true }).click();
  await sleep(500);
  const max = await tileViews();
  await shoot(page.locator('.kit-projects-workspace'), 'project-panels-maximised.png');
  await page.getByRole('button', { name: 'Restore the tiles', exact: true }).click();
  check(
    'project panels: a tile maximised shows alone, and the tiles come back',
    max.join() === 'terminal' && (await tileViews()).join() === 'terminal,log',
    max.join(),
  );

  // Collapsed to its head: the Git log takes the room, the terminal's frame and session stay; kept over a reload.
  await page.getByRole('button', { name: 'Collapse Terminal', exact: true }).click();
  const folded = page.locator('.kit-projects-tile[data-view="terminal"][data-collapsed]');
  await folded.waitFor({ timeout: 5_000 });
  const room = async view =>
    page.evaluate(
      v => document.querySelector(`.kit-projects-tile[data-view="${v}"]`)?.getBoundingClientRect().width,
      view,
    );
  const logWide = await room('log');
  const stripWide = await room('terminal');
  const foldFrom = logOf().length;
  await sleep(500);
  await shoot(page.locator('.kit-projects-workspace'), 'project-panels-collapsed.png');
  await page.reload();
  await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await waitState(page, 'ready');
  // The panel is drawn a moment after the connection's state: judged as it is first drawn, collapsed from the start.
  await page.locator('.kit-projects-tile[data-view="terminal"]').waitFor({ timeout: 15_000 });
  const keptFolded = (await folded.count()) === 1;
  await page.getByRole('button', { name: 'Expand Terminal', exact: true }).click();
  await frame.waitFor({ timeout: 15_000 });
  let reattached = [];
  for (let i = 0; i < 60 && reattached.length === 0; i++) {
    await sleep(250);
    reattached = calls(foldFrom, 'terminal.attach');
  }
  check(
    'project panels: a tile collapsed to its head — the other takes the room, kept over a reload; expanded, the same shell',
    stripWide < 60 &&
      logWide > 400 &&
      keptFolded &&
      (await folded.count()) === 0 &&
      reattached.length > 0 &&
      calls(foldFrom, 'terminal.open').length === 0,
    `strip ${stripWide}, log ${logWide}, kept ${keptFolded}, attach ${reattached.length}, open ${calls(foldFrom, 'terminal.open').length}`,
  );

  // The terminal turned off on this computer: the frame says so (the Terminal section's own state).
  command({ terminalPosition: 'off' });
  const terminal = page.frameLocator('iframe.kit-projects-terminal-frame');
  let off = false;
  for (let i = 0; i < 40 && !off; i++) {
    await sleep(250);
    off = (await terminal.getByText('The terminal is off on this computer.').count()) > 0;
  }
  check('project panels: the terminal off — the panel explains it, as the Terminal section does', off);
  await shoot(page.locator('.kit-projects-workspace'), 'project-panels-off.png');
  command({ terminalPosition: 'allow' });
  await sleep(1_000);

  // A narrow window: two tiles side by side do not fit — one over the other.
  const size = page.viewportSize();
  await page.setViewportSize({ width: 560, height: 900 });
  await sleep(600);
  const split = await page.evaluate(() =>
    document.querySelector('.kit-projects-tile-split')?.getAttribute('data-split'),
  );
  check('project panels: in a narrow window the side-by-side tiles stand one over the other', split === 'down', split);
  await shoot(page, 'project-panels-narrow.png');
  if (size) await page.setViewportSize(size);

  // Left as found: one tile, the panels as they were.
  await forget();
  await go('#/projects');
  await page.evaluate(async ({ stored, copy }) => {
    if (stored === null) await chrome.storage.local.remove('projectsLayout');
    else await chrome.storage.local.set({ projectsLayout: stored });
    if (copy === null) localStorage.removeItem('projects-layout-cache');
    else localStorage.setItem('projects-layout-cache', copy);
  }, found);
  await page.reload();
  await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await waitState(page, 'ready');
  await go(`#/projects/${PROJECT}`);
};
