// The extension's diagnostics for the companion (docs: research/logging.md §3.6, stages Л3 and Л4) in the built
// extension, against the fake host (./fake-host.mjs logs the records each `log.write` carried): nothing is ever sent to
// a companion that does not list `log.write`; to one that does (`log` in mode.json; Settings shows the level its
// `companion.state.log` names), with the page's setting at Warnings, an error nobody caught on the Projects page and a
// record another part kept in the session area reach it, with the page's visit and where each was written, and the
// session area is emptied. Run by scripts/e2e-projects.mjs
// on a connected page; it opens a page of its own (its thrown errors are the point, not the step's errors) and leaves
// the setting Off and the host as it found them.

/* global document, chrome -- page.evaluate callbacks run in the page */

/** A home folder on macOS, put together so that no such path stands in the sources. */
const HOME = ['', 'Users', 'someone'].join('/');

const sent = logOf => logOf().filter(r => r.event === 'in' && r.method === 'log.write');

export const runCompanionDiagnostics = async ({ ctx, base, check, sleep, logOf, setMode }) => {
  check(
    'projects: nothing is sent for diagnostics to a companion that does not accept them',
    sent(logOf).length === 0,
    `${sent(logOf).length} log.write call(s) so far`,
  );

  await setMode({ mode: 'normal', log: 'warn' });
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}#/settings/projects`);
    const row = page.locator('[data-setting="companion-diagnostics"][data-level]');
    await row.waitFor({ timeout: 15_000 });
    const level = await row.getAttribute('data-level');
    // The companion's own word (`companion.state.log.browser`): accepted up to warnings, and the command to turn it off.
    const accepted = await page
      .locator('[data-companion-line="browserLog"]')
      .textContent({ timeout: 15_000 })
      .catch(() => null);
    await page.evaluate(async () => {
      await chrome.storage.local.set({ 'diagnostics.send': 'warn' });
      // As the service worker keeps a record for the companion (src/shared/diagnostics/session.ts).
      await chrome.storage.session.set({
        'log.e2eWorker01.0': {
          ctx: 'worker',
          records: [{ t: Date.now(), level: 'warn', cat: 'licence', msg: 'check failed', fields: { code: 'offline' } }],
        },
      });
    });
    // The page follows a change made elsewhere: the choice shows Warnings.
    await page.locator('[data-setting="companion-diagnostics"][data-level="warn"]').waitFor({ timeout: 5_000 });
    const before = sent(logOf).length;
    await page.goto(`${base}#/projects`);
    await page.waitForFunction(
      () => document.querySelector('.kit-projects')?.getAttribute('data-connection') === 'ready',
      null,
      { timeout: 20_000 },
    );
    // Let the page's own diagnostics load (after its first render), then throw where nobody catches.
    await sleep(500);
    await page.evaluate(home => {
      setTimeout(() => {
        throw new Error(`e2e diagnostics from ${home}/secret`);
      }, 0);
      void Promise.reject(new TypeError('e2e rejection'));
    }, HOME);
    const records = () =>
      sent(logOf)
        .slice(before)
        .flatMap(r => (r.params?.records ?? []).map(record => ({ ...record, visit: r.params.visit })));
    const deadline = Date.now() + 10_000;
    while (
      Date.now() < deadline &&
      !(records().some(r => r.msg === 'uncaught error') && records().some(r => r.ctx === 'worker'))
    )
      await sleep(250);
    const all = records();
    const thrown = all.find(r => r.msg === 'uncaught error');
    const rejected = all.find(r => r.msg === 'unhandled rejection');
    const worker = all.find(r => r.ctx === 'worker');
    const left = await page.evaluate(async () =>
      Object.keys(await chrome.storage.session.get(null)).filter(k => k.startsWith('log.')),
    );
    check(
      'projects: diagnostics reach a companion that accepts them — an uncaught error, a rejection, another part’s record',
      level === 'off' &&
        /up to warnings/.test(accepted ?? '') &&
        /devtab log browser off/.test(accepted ?? '') &&
        thrown?.ctx === 'page' &&
        thrown.fields?.errorMessage === 'e2e diagnostics from ~/secret' &&
        rejected?.fields?.errorName === 'TypeError' &&
        worker?.msg === 'check failed' &&
        /^[A-Za-z0-9_-]{8,16}$/.test(thrown.visit ?? '') &&
        left.length === 0 &&
        !JSON.stringify(all).includes(HOME),
      `setting at first ${level}; the companion’s line «${accepted}»; ${all.length} record(s): ${JSON.stringify(all).slice(0, 600)}; ` +
        `left in the session area: ${left.length}`,
    );
  } finally {
    await page.evaluate(() => chrome.storage.local.remove('diagnostics.send')).catch(() => undefined);
    await page.close();
    await setMode({ mode: 'normal' });
  }
};
