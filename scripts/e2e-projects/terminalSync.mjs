// One session, many views (docs: specs/project-panels.md), in the built extension against the fake host, run by
// scripts/e2e-projects.mjs after ./terminalPanel.mjs (and alone: PROJECTS_ALONE). The project's terminal panel opens S1
// in the project's folder; the Terminal section, in a second page, opens S2. The section's sessions' place says S1 is
// «Shown in repo», «from repo», with «Go to repo» and the line on what Attach does; the section attaches S1 (a second
// view, the panel keeps it). S1 ended in the panel (prefix, Shift+X) — the section's tab of it closes too. Back the
// other way: the panel's place says S2 is «Shown in Terminal», the panel attaches S2, the section ends it from its
// place — the panel's tab closes. Screenshots: the section's place, the panel's place, the section after S1 ended.

/* global document, location, chrome -- page.evaluate callbacks run in the pages */

const PROJECT = 'p_abcdefgh23';
const PREFIX = 'Control+Shift+Space';

export const runProjectTerminalSync = async ({ ctx, base, page, check, shoot, sleep, logOf, waitState }) => {
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method === method);
  const until = async (test, ms = 15_000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await sleep(200);
    }
    return false;
  };
  const termFrame = (p, project) =>
    p.frames().find(f => f.url().includes('/terminal/index.html') && f.url().includes('project=') === project);
  /** The page's module, imported in the terminal page's frame (the page's own instance: the same module URL). */
  const withModule = f =>
    f.evaluate(async () => {
      if (globalThis.__term) return true;
      const queue = [...document.querySelectorAll('script[src]')].map(script => script.src);
      const seen = new Set();
      while (queue.length > 0 && seen.size < 500) {
        const url = queue.shift();
        if (seen.has(url)) continue;
        seen.add(url);
        const text = await (await fetch(url)).text();
        if (text.includes('__wbindgen') && text.includes('pane_feed')) {
          globalThis.__term = await import(url);
          return true;
        }
        for (const [, path] of text.matchAll(/["'`](\.{1,2}\/[\w./-]+?\.js)["'`]/g))
          queue.push(new URL(path, url).href);
      }
      return false;
    });
  const tabsOf = async f => JSON.parse(await f.evaluate(() => globalThis.__term.state())).tabs.length;
  const rowOf = (f, session) => f.locator(`[data-session="${session}"]`);

  // The panel's terminal, afresh: S1.
  await page.evaluate(async id => {
    await chrome.storage.local.remove(`projects.tiles.${id}`);
    localStorage.removeItem(`projects-tiles-cache.${id}`);
  }, PROJECT);
  await page.evaluate(h => (location.hash = h), '#/projects');
  await page.evaluate(h => (location.hash = h), `#/projects/${PROJECT}`);
  await waitState(page, 'ready');
  await page
    .locator('.kit-projects-switches')
    .getByRole('button', { name: 'Terminal', exact: true })
    .and(page.locator('[aria-pressed]'))
    .click();
  await page.locator('iframe.kit-projects-terminal-frame').waitFor({ timeout: 15_000 });
  await until(() => termFrame(page, true) !== undefined);
  const pf = termFrame(page, true);
  await until(() => withModule(pf).catch(() => false));
  // A tab of its own (the panel may keep the earlier checks' tabs): a new shell in the project's folder.
  await sleep(1_000);
  let from = logOf().length;
  await pf.evaluate(() => globalThis.__term.act(JSON.stringify({ action: 'newTab' })));
  await until(() => calls(from, 'terminal.attach').length > 0);
  const s1 = calls(from, 'terminal.attach')[0]?.params?.session;
  const panelBefore = await tabsOf(pf);

  // The Terminal section in a second page: S2; its place says where S1 is.
  from = logOf().length;
  const section = await ctx.newPage();
  await section.goto(`${base}#/terminal`);
  await until(() => calls(from, 'terminal.attach').length > 0, 30_000);
  const s2 = calls(from, 'terminal.attach')[0]?.params?.session;
  await section.evaluate(h => (location.hash = h), '#/terminal/sessions');
  const sf = termFrame(section, false);
  await until(async () => (await rowOf(sf, s1).count()) === 1 && (await rowOf(sf, s1).innerText()).includes('repo'));
  const s1Row = (await rowOf(sf, s1).innerText()).replace(/\s+/g, ' ');
  const hint = (await sf.locator('[data-place-attach-hint]').count()) === 1;
  const goRepo = (await rowOf(sf, s1).getByRole('button', { name: 'Go to repo' }).count()) === 1;
  await shoot(section, 'project-panels-sync-section-place.png');
  check(
    'project panels: the Terminal section’s place — the panel’s session «Shown in repo», «from repo», «Go to repo»; the line on what Attach does',
    s1Row.includes('Shown in repo') && s1Row.includes('from repo') && goRepo && hint,
    s1Row,
  );

  // The section attaches S1: a second view of it, the panel keeps its own.
  await rowOf(sf, s1).getByRole('button', { name: 'Attach' }).click();
  await withModule(sf);
  await until(async () => (await tabsOf(sf)) === 2);
  const mirrored = (await tabsOf(sf)) === 2 && (await tabsOf(pf)) === panelBefore;

  // S1 ended in the panel: the section's tab of it closes too.
  await page.bringToFront();
  await page.locator('iframe.kit-projects-terminal-frame').click();
  from = logOf().length;
  await page.keyboard.press(PREFIX);
  await page.keyboard.press('Shift+X');
  const endButton = pf.getByRole('button', { name: 'End', exact: true });
  if (await until(async () => (await endButton.count()) > 0, 1_500)) await endButton.first().click();
  const ended = await until(() => calls(from, 'terminal.end').some(c => c.params?.session === s1));
  await section.bringToFront();
  const followed = await until(async () => (await tabsOf(sf)) === 1, 10_000);
  await shoot(section, 'project-panels-sync-section-after-end.png');
  check(
    'project panels: a session ended in the project’s terminal — the Terminal section’s tab of it closes too',
    mirrored && ended && followed,
    `mirrored ${mirrored}, ended ${ended}, section tabs ${await tabsOf(sf)}`,
  );

  // The other way: the panel's place says S2 is shown in Terminal; the panel attaches it; the section ends it.
  await page.bringToFront();
  await page.locator('iframe.kit-projects-terminal-frame').click();
  await page.keyboard.press(PREFIX);
  await page.keyboard.press('s');
  await until(
    async () => (await rowOf(pf, s2).count()) === 1 && (await rowOf(pf, s2).innerText()).includes('Terminal'),
  );
  const s2Row = (await rowOf(pf, s2).innerText()).replace(/\s+/g, ' ');
  await shoot(page, 'project-panels-sync-panel-place.png');
  const before = await tabsOf(pf);
  await rowOf(pf, s2).getByRole('button', { name: 'Attach' }).click();
  const panelMirror = await until(async () => (await tabsOf(pf)) === before + 1);
  const panelTabs = await tabsOf(pf);
  await section.bringToFront();
  await section.evaluate(h => (location.hash = h), '#/terminal/sessions');
  await until(async () => (await rowOf(sf, s2).count()) === 1);
  from = logOf().length;
  await rowOf(sf, s2).getByRole('button', { name: 'End', exact: true }).click();
  const confirm = sf.getByRole('dialog').getByRole('button', { name: 'End', exact: true });
  if (await until(async () => (await confirm.count()) > 0, 1_500)) await confirm.click();
  const endedThere = await until(() => calls(from, 'terminal.end').some(c => c.params?.session === s2));
  await page.bringToFront();
  const panelFollowed = await until(async () => (await tabsOf(pf)) === panelTabs - 1, 10_000);
  check(
    'project panels: the panel’s place says the section’s session is «Shown in Terminal»; attached there and ended in the section — the panel’s tab closes too',
    s2Row.includes('Shown in Terminal') && panelMirror && endedThere && panelFollowed,
    `${s2Row}; panel tabs ${before} → ${panelTabs} → ${await tabsOf(pf)}, ended ${endedThere}`,
  );
  await section.close();
};
