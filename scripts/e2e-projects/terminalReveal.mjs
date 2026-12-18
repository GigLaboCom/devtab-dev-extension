// «Show in Projects» from a project's terminal panel (D102), in the built extension against the fake host, run by
// scripts/e2e-projects.mjs after ./terminalSync.mjs (and alone: PROJECTS_ALONE). The panel's terminal page asks its own
// Projects page (`terminal/reveal`, what its seam `ProjectPlacement` sends for a path of the panel's folder — the
// terminal step checks the gesture and the menu that send it): the same page's tree opens the path's folders and focuses
// its row, no new tab, the terminal frame not reloaded, the address as it was. A path not in the folder: the tree's line.
// A path that climbs out, or another window's message: nothing. Screenshot: project-panels-reveal.png.

/* global document, location, parent, window -- page.evaluate callbacks run in the pages */

const PROJECT = 'p_abcdefgh23';

export const PROJECT_SHOW_IN_PROJECTS_ALONE =
  'project panels: «Show in Projects» from the project’s terminal — the same page shows it, the terminal stays (D102)';

export const runProjectTerminalReveal = async ({ ctx, page, check, shoot, sleep, waitState }) => {
  const until = async (test, ms = 15_000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (
        await Promise.resolve()
          .then(test)
          .catch(() => false)
      )
        return true;
      await sleep(200);
    }
    return false;
  };
  const termFrame = () =>
    page.frames().find(f => f.url().includes('/terminal/index.html') && f.url().includes('project='));
  const focusedRow = () =>
    page.evaluate(() => document.activeElement?.closest?.('.kit-projects-row')?.getAttribute('data-path') ?? null);
  const reveal = path =>
    termFrame().evaluate(p => parent.postMessage({ type: 'terminal/reveal', path: p }, location.origin), path);

  await page.evaluate(h => (location.hash = h), `#/projects/${PROJECT}`);
  await waitState(page, 'ready');
  const terminalSwitch = page
    .locator('.kit-projects-switches')
    .getByRole('button', { name: 'Terminal', exact: true })
    .and(page.locator('[aria-pressed]'));
  if ((await terminalSwitch.getAttribute('aria-pressed')) !== 'true') await terminalSwitch.click();
  await page.locator('iframe.kit-projects-terminal-frame').waitFor({ timeout: 15_000 });
  const framed = await until(() => termFrame() !== undefined);
  if (framed) await until(() => termFrame().evaluate(() => document.readyState === 'complete'));
  // The tree's folder `src` closed: the reveal opens it.
  const src = page.getByRole('tree', { name: 'Files' }).locator('[data-path="src"]');
  await src.waitFor({ timeout: 15_000 }).catch(() => undefined);
  if (
    (await src
      .locator('xpath=..')
      .getAttribute('aria-expanded')
      .catch(() => null)) === 'true'
  )
    await src.click();

  const hashBefore = await page.evaluate(() => location.hash);
  const pagesBefore = ctx.pages().length;
  if (framed) await termFrame().evaluate(() => (globalThis.__revealMark = 'kept'));
  if (framed) await reveal('src/app.txt');
  const shown = framed && (await until(async () => (await focusedRow()) === 'src/app.txt'));
  await shoot(page, 'project-panels-reveal.png');
  const kept =
    framed &&
    (await termFrame()
      .evaluate(() => globalThis.__revealMark === 'kept')
      .catch(() => false));
  const result = {
    framed,
    shown,
    kept,
    tabs: ctx.pages().length - pagesBefore,
    hash: await page.evaluate(() => location.hash),
  };
  check(
    PROJECT_SHOW_IN_PROJECTS_ALONE,
    shown && kept && result.tabs === 0 && result.hash === hashBefore,
    JSON.stringify(result),
  );

  // A path not in the folder: the tree says so; one that climbs out, or another window's message: nothing.
  if (framed) await reveal('src/gone.txt');
  const gone = framed && (await until(() => page.locator('[data-reveal-note]').isVisible()));
  const note = gone ? (await page.locator('[data-reveal-note]').innerText()).trim() : null;
  await page.evaluate(() => window.postMessage({ type: 'terminal/reveal', path: 'src/new.txt' }, location.origin));
  if (framed) await reveal('../../etc/passwd');
  await sleep(1_000);
  const stray = await focusedRow();
  check(
    'project panels: «Show in Projects» of a path not in the folder — the tree’s line; a path climbing out, another window’s message — nothing (D102)',
    gone &&
      note === 'This path isn’t in the folder any more.' &&
      stray !== 'src/new.txt' &&
      ctx.pages().length === pagesBefore,
    JSON.stringify({ gone, note, stray }),
  );
};
