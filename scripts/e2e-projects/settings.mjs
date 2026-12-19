// Settings → Projects & Companion against the scripted companion (./companion.mjs through ./fake-host.mjs), run by
// scripts/e2e-projects.mjs (the checks' build, with the example projects) and ./noDemo.mjs (the build without them): a
// page of its own on `#/settings/projects`, in the state the fake host is set to — the sentence and the one action, the
// version, what the companion decides shown with the command beside it (and no control that would set it), a copy
// button that copies the command (into a stand-in of the page's clipboard, never the machine's), a companion that
// reports less, and the companion's update (its sentence, its buttons, its three settings with their commands). Returns what it saw; the caller checks what its state should show. Screenshots
// `settings-projects-<name>-<scheme>-<width>.png` (light wide always; dark and narrow with `looks`).

/* global document, window -- page.evaluate callbacks run in the page */

const CONNECTED = new Set(['ready', 'ready-empty', 'not-initialised']);

export const companionArea = async ({ ctx, base, state, name, shoot, sleep, errors, looks = false, copy = false }) => {
  const page = await ctx.newPage();
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}#/settings/projects`);
  await page.waitForFunction(
    s => {
      const row = document.querySelector('[data-setting="companion-connection"]');
      return row?.getAttribute('data-state') === s && !row.hasAttribute('data-connecting');
    },
    state,
    { timeout: 20_000 },
  );
  if (CONNECTED.has(state)) {
    await page.locator('[data-setting="companion-decides"][data-report="read"]').waitFor({ timeout: 15_000 });
    await page.locator('[data-settings="updates"]:not([data-updates="reading"])').waitFor({ timeout: 15_000 });
  }
  await sleep(300);
  const decides = page.locator('[data-setting="companion-decides"]');
  const seen = await page.evaluate(() => {
    const row = document.querySelector('[data-setting="companion-connection"]');
    const decided = document.querySelector('[data-setting="companion-decides"]');
    return {
      intro: document.querySelector('[data-companion-intro]')?.textContent ?? '',
      sentence: row.querySelector('[role="status"]')?.textContent ?? '',
      row: row.textContent,
      // The row's actions; a command's copy button is the command's, listed with it in `commands`.
      buttons: [...row.querySelectorAll('button:not([data-slot="copy-button"])')].map(b => b.textContent),
      commands: [...row.querySelectorAll('[data-command]')].map(c => c.getAttribute('data-command')),
      permission: document.querySelector('[data-setting="companion-permission"]')?.textContent ?? '',
      lines: Object.fromEntries(
        [...decided.querySelectorAll('[data-companion-line]')].map(l => [
          l.getAttribute('data-companion-line'),
          {
            text: l.textContent,
            commands: [...l.querySelectorAll('[data-command]')].map(c => c.getAttribute('data-command')),
          },
        ]),
      ),
      decides: decided.textContent,
      controls: decided.querySelectorAll('[role="switch"], input, select, [role="radio"], [role="combobox"]').length,
      own: [...document.querySelectorAll('[data-settings="open-files"] [role="switch"]')].map(s =>
        s.getAttribute('aria-checked'),
      ),
      updates: (() => {
        const block = document.querySelector('[data-settings="updates"]');
        if (!block) return null;
        return {
          state: block.getAttribute('data-updates'),
          sentence: block.querySelector('[data-setting="companion-updates"] .kit-settings-label')?.textContent ?? '',
          buttons: [...block.querySelectorAll('button')]
            .filter(b => !b.getAttribute('aria-label')?.startsWith('Copy'))
            .map(b => b.textContent),
          lines: Object.fromEntries(
            [...block.querySelectorAll('[data-companion-line]')].map(l => [
              l.getAttribute('data-companion-line'),
              [...l.querySelectorAll('[data-command]')].map(c => c.getAttribute('data-command')),
            ]),
          ),
          controls: block.querySelectorAll('[role="switch"], input, select, [role="radio"], [role="combobox"]').length,
        };
      })(),
    };
  });
  if (copy) {
    // The page's clipboard, stood in for: the copy button writes the command there, never to the machine's clipboard.
    await page.evaluate(() => {
      window.__copied = [];
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: text => (window.__copied.push(text), Promise.resolve()) },
      });
    });
    const button = decides.locator('[data-companion-line="executes"] button').first();
    if (await button.count()) {
      await button.click();
      await sleep(200);
    }
    seen.copied = await page.evaluate(() => window.__copied);
  }
  await shoot(page, `settings-projects-${name}-light-wide.png`);
  if (looks)
    for (const [scheme, width] of [
      ['light', 860],
      ['dark', 1440],
      ['dark', 860],
    ]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await sleep(350);
      await shoot(page, `settings-projects-${name}-${scheme}-${width === 1440 ? 'wide' : 'narrow'}.png`);
    }
  await page.close();
  return seen;
};
