// The companion's onboarding in the built extension (extension/src/app/onboarding/companion/), against the scripted
// companion (scripts/e2e-projects/fake-host.mjs), in a browser of its own (./kit.mjs):
//   1. nothing opens by itself in the checks' build; «Set up the companion» in Settings → Projects & Companion opens it
//      over the tab: a modal dialog named by its card, the focus inside and kept there, the dots labelled, every card
//      in the frame's one cell (as high as the highest), each change of card said; Next, Back, Copy into the page's
//      stand-in, «Connect the companion» asking Chrome from the click; Escape skips — the record says on which card —
//      and the focus goes back to the button;
//   2. Chrome's permission granted: the cards follow the companion's state — not installed (the install card, «Next»
//      held), found when the page comes back into view but not set up (`devtab init` asked for), set up (the last
//      card), stopped (back to connecting, with `devtab doctor`), running again; Done records it finished;
//   3. shown again from Settings → About → Introductions: from the beginning; Skip;
//   4. dark (the system's scheme), Russian, reduced motion; the frame as high as its highest card in each; on Windows
//      the install card as it was (the install page and `devtab init`);
//   5. the purposes, where this build has their buttons (`data-companion-set-up` in Projects' bar and in the Terminal
//      section's page, B's and C's):
//      opened on the step left (not set up: installing; not running: connecting), then the project's step moving on when
//      the companion lists a project, the terminal's when it is allowed — the onboarding then back in the section it was opened from; in
//      English and Russian, each card shot in both themes; said as skipped where the build has none;
//   and no console error on the way. Screenshots (--shots): onboarding-companion/<card>-<light|dark>-<en|ru>.png.
//
// The install card on macOS and Linux, in a build with the install script's link (CEB_LINK_INSTALL_SCRIPT, read from
// the build under test): while the companion is not found or not known to be, the one command that installs it —
// `curl -fsSL <script> | sh -s -- --extension-id <this copy's id>`, the copy being unpacked, never the store's — with
// Copy, the install page under it; found but not set up, `devtab init`; Settings → Projects & Companion, not installed,
// the same command. A build without the link: the card as it was, said so.

/* global document, window, getComputedStyle -- page.evaluate callbacks run in the pages */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const catalogue = (code, area) =>
  JSON.parse(readFileSync(join(ROOT, 'extension/src/i18n/locales', code, `${area}.json`), 'utf8'));
const EN = catalogue('en', 'onboarding');
const RU = catalogue('ru', 'onboarding');
const SETTINGS = catalogue('en', 'settings');
const step = (text, n, total) => text.frame.step.replace('{step}', n).replace('{total}', total);
/** The install page's anchor for the system the browser runs on (src/shared/companionInstall.tsx). */
const ANCHOR = process.platform === 'darwin' ? 'macos' : process.platform === 'win32' ? 'windows' : 'linux';

/**
 * The install script's link the build under test carries (its product links, `virtual:product-links`, are in its JS as
 * an object), or null when it has none.
 */
const builtInstallScript = dist => {
  const scripts = dir =>
    readdirSync(dir).flatMap(name => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? scripts(path) : path.endsWith('.js') ? [path] : [];
    });
  for (const file of scripts(dist)) {
    const found = /\binstallScript["']?:\s*["'](https:\/\/[^"'\s]+)["']/.exec(readFileSync(file, 'utf8'));
    if (found) return found[1];
  }
  return null;
};

export const run = async ({ chromium, dist, check, shoot, sleep, openKit }) => {
  const T = 'onboarding companion';
  const kit = await openKit({
    chromium,
    dist,
    name: 'companion',
    mode: { mode: 'empty', methods: 'all' },
    granted: false,
  });
  // The one-line install this copy shows: unpacked, its id is never the store's, so the command passes it.
  const script = builtInstallScript(dist);
  const installCommand =
    script && ANCHOR !== 'windows' ? `curl -fsSL ${script} | sh -s -- --extension-id ${kit.id}` : null;
  /** The commands the card shown offers, as their Copy buttons copy them. */
  const commandsOf = frame =>
    frame.dialog
      .locator('[data-current] [data-onboarding-command]')
      .evaluateAll(cs => cs.map(c => c.getAttribute('data-onboarding-command')));
  /** A screenshot once the card's change has finished moving (a card fades in). */
  const shot = async (page, name) => {
    await page
      .waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'), null, { timeout: 2_000 })
      .catch(() => undefined);
    await shoot(page, `onboarding-companion/${name}.png`);
  };
  try {
    // ---- 1. Opened from Settings, the frame as a person meets it -------------------------------------------------
    let page = await kit.open('#/settings/projects');
    const row = page.locator('[data-setting="companion-connection"]');
    await row.locator('[data-companion-set-up]').waitFor({ timeout: 20_000 });
    let frame = kit.frame(page);
    check(
      `${T}: nothing opens by itself in the checks’ build; Settings offers «Set up the companion» without the permission`,
      (await row.getAttribute('data-state')) === 'no-permission' && !(await frame.open(true, 1_000)),
      await row.innerText(),
    );
    const setUp = row.locator('[data-companion-set-up]');
    await setUp.click();
    const opened = await frame.open();
    const a11y = opened
      ? await frame.dialog.evaluate(d => ({
          role: d.getAttribute('role'),
          modal: d.getAttribute('aria-modal'),
          focusInside: d.contains(document.activeElement),
          outsideHidden: [...document.body.children].some(
            c => !c.contains(d) && (c.getAttribute('aria-hidden') === 'true' || c.hasAttribute('inert')),
          ),
        }))
      : null;
    check(
      `${T}: «Set up the companion» opens a modal dialog over the tab, named by its first card, the focus inside`,
      opened &&
        (await frame.card()) === 'what' &&
        (await frame.name()) === EN.companion.what.title &&
        a11y?.role === 'dialog' &&
        a11y.modal === 'true' &&
        a11y.focusInside &&
        a11y.outsideHidden,
      JSON.stringify({ card: opened && (await frame.card()), name: opened && (await frame.name()), a11y }),
    );
    const dots = await frame.dots();
    check(
      `${T}: the dots are labelled by step, the current one marked (four cards from Settings)`,
      dots.length === 4 &&
        dots.every((d, i) => d.label === step(EN, i + 1, 4)) &&
        dots.map(d => d.current).join() === 'step,,,',
      JSON.stringify(dots),
    );
    const heights = await frame.heights();
    check(
      `${T}: every card is laid in the frame’s one cell — each as high as the cell, the highest one’s height`,
      heights.cards.length === 4 && heights.cards.every(h => Math.abs(h - heights.cell) <= 1),
      JSON.stringify(heights),
    );
    // Tab never leaves the dialog.
    for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
    check(
      `${T}: the focus stays in the dialog (12 × Tab)`,
      await frame.dialog.evaluate(d => d.contains(document.activeElement)),
    );
    await shot(page, 'what-light-en');

    await frame.press('next');
    await frame.reach('install');
    const said = await frame.said();
    // Not known to be installed (no permission yet): the one command, or — without the script's link — `devtab init`.
    const offered = installCommand ?? 'devtab init';
    const shownCommands = await commandsOf(frame);
    const copy = frame.dialog.locator('[data-current] [data-onboarding-command] button').first();
    await copy.click();
    await page.waitForFunction(() => (window.__copied ?? []).length > 0, null, { timeout: 5_000 }).catch(() => null);
    const install = frame.dialog.locator('[data-current] a[data-companion-install]');
    const installHref = (await install.count()) ? await install.getAttribute('href') : null;
    const installText = await frame.text();
    check(
      `${T}: Next → installing, said as «${step(EN, 2, 4)}: ${EN.companion.install.title}»; Copy writes \`${offered}\` to the page’s stand-in`,
      said === `${step(EN, 2, 4)}: ${EN.companion.install.title}` &&
        JSON.stringify(shownCommands) === JSON.stringify([offered]) &&
        JSON.stringify(await kit.copied(page)) === JSON.stringify([offered]),
      JSON.stringify({ said, shownCommands, copied: await kit.copied(page) }),
    );
    check(
      installCommand
        ? `${T}: the one-line install — «${EN.companion.install.run}», the command with this unpacked copy’s id (--extension-id ${kit.id}), «${EN.companion.install.byHand.replace('{link}', SETTINGS.companion.installLink)}» under it`
        : `${T}: a build without the install script’s link: the card as before — the install page and \`devtab init\``,
      installCommand
        ? installText.includes(EN.companion.install.run) &&
            installText.includes(EN.companion.install.byHand.replace('{link}', SETTINGS.companion.installLink)) &&
            !installText.includes(EN.companion.install.init)
        : installText.includes(EN.companion.install.init),
      `${script ?? 'no install script in this build'}; ${installText}`,
    );
    check(
      `${T}: the install card leads to the site’s install page for this system when the build has a site (its links are an input)`,
      installHref === null || new RegExp(`^https://[^/]+/docs/companion/install/#${ANCHOR}$`).test(installHref),
      installHref ?? 'no site in this build: no link',
    );
    await shot(page, 'install-light-en');
    await frame.press('back');
    const back = await frame.reach('what');
    await frame.press('next');
    await frame.press('next');
    const atConnect = await frame.reach('connect');
    check(`${T}: Back returns to the card before; Next twice reaches connecting`, back && atConnect);
    await shot(page, 'connect-light-en');
    await frame.dialog.locator('[data-onboarding-action="connect"]').click();
    const asking = await frame.dialog
      .getByText(SETTINGS.companion.asked)
      .waitFor({ timeout: 5_000 })
      .then(() => true)
      .catch(() => false);
    check(
      `${T}: «Connect the companion» asks Chrome from the click (the prompt stays open without a person); Next held`,
      asking && (await frame.button('next').isDisabled()),
      await frame.text(),
    );
    await page.keyboard.press('Escape');
    const closed = await frame.open(false);
    const skipped = (await kit.records(page)).companion;
    check(
      `${T}: Escape skips: closed, recorded as skipped on the card it was on, the focus back on the button`,
      closed &&
        skipped?.outcome === 'skipped' &&
        skipped.card === 'connect' &&
        skipped.step === 2 &&
        typeof skipped.version === 'string' &&
        skipped.version.length > 0 &&
        (await setUp.evaluate(b => b === document.activeElement)),
      JSON.stringify(skipped),
    );
    await page.close();

    // ---- 2. Granted: the cards follow the companion's state -------------------------------------------------------
    await kit.grant();
    kit.unregisterHost();
    page = await kit.open('#/settings/projects');
    frame = kit.frame(page);
    const notInstalledRow = page.locator('[data-setting="companion-connection"][data-state="not-installed"]');
    await notInstalledRow.waitFor({ timeout: 20_000 });
    // Settings, not installed: the same command as the card, with its own Copy.
    const rowCommands = await notInstalledRow
      .locator('[data-command]')
      .evaluateAll(cs => cs.map(c => c.getAttribute('data-command')));
    if (installCommand) {
      await notInstalledRow
        .getByRole('button', { name: SETTINGS.companion.copy.replace('{command}', installCommand) })
        .click();
      await page.waitForFunction(() => (window.__copied ?? []).length > 0, null, { timeout: 5_000 }).catch(() => null);
    }
    const rowText = (await notInstalledRow.innerText()).replace(/\s+/g, ' ');
    check(
      installCommand
        ? `${T}: Settings, not installed: «${EN.companion.install.run}» and the same command, copied by its button`
        : `${T}: Settings, not installed, in a build without the install script’s link: no command`,
      installCommand
        ? JSON.stringify(rowCommands) === JSON.stringify([installCommand]) &&
            rowText.includes(EN.companion.install.run) &&
            JSON.stringify(await kit.copied(page)) === JSON.stringify([installCommand])
        : rowCommands.length === 0,
      JSON.stringify({ rowCommands, copied: await kit.copied(page), rowText }),
    );
    await shot(page, 'settings-not-installed-light-en');
    await page.locator('[data-companion-set-up]').click();
    await frame.open();
    const notFound = await frame.reach('install');
    const notFoundCommands = await commandsOf(frame);
    check(
      `${T}: not installed → it opens on installing, says Chrome cannot find it, «Next» held; offers \`${installCommand ?? 'devtab init'}\``,
      notFound &&
        (await frame.text()).includes(EN.companion.install.missing) &&
        (await frame.button('next').isDisabled()) &&
        JSON.stringify(notFoundCommands) === JSON.stringify([installCommand ?? 'devtab init']),
      `${JSON.stringify(notFoundCommands)} ${await frame.text()}`,
    );
    await shot(page, 'install-missing-light-en');
    kit.registerHost();
    kit.setMode({ mode: 'fresh', methods: 'all' });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    const notSetUp = await frame.says(SETTINGS.companion.notInitialised, 20_000);
    const notSetUpCommands = await commandsOf(frame);
    check(
      `${T}: installed, found when the page comes back into view, never set up → still installing, \`devtab init\` asked for (no install command)`,
      notSetUp &&
        (await frame.card()) === 'install' &&
        (await frame.button('next').isDisabled()) &&
        JSON.stringify(notSetUpCommands) === JSON.stringify(['devtab init']) &&
        (await frame.text()).includes(EN.companion.install.init),
      `${JSON.stringify(notSetUpCommands)} ${await frame.text()}`,
    );
    await shot(page, 'install-not-set-up-light-en');
    await kit.freshMode({ mode: 'empty', methods: 'all' });
    const setUpDone = await frame.reach('done');
    check(
      `${T}: set up → the last card by itself, where to go next named as the sidebar names it`,
      setUpDone &&
        (await frame.text()).includes(EN.companion.done.settings) &&
        (await frame.dialog.locator('[data-current] [data-onboarding-path]').count()) === 2,
      await frame.text(),
    );
    await shot(page, 'done-light-en');
    await kit.freshMode({ mode: 'not-running', methods: 'all' });
    const stopped = await frame.reach('connect', 30_000);
    const stoppedText = stopped ? await frame.text() : '';
    check(
      `${T}: the companion stopped → back to connecting, said as Settings says it, with \`devtab doctor\``,
      stopped && stoppedText.includes(SETTINGS.companion.notRunning) && stoppedText.includes('devtab doctor'),
      stoppedText,
    );
    await shot(page, 'connect-not-running-light-en');
    await kit.freshMode({ mode: 'empty', methods: 'all' });
    const again = await frame.reach('done', 30_000);
    await frame.press('done');
    await frame.open(false);
    const finished = (await kit.records(page)).companion;
    check(
      `${T}: running again → the last card; Done records it finished there`,
      again && finished?.outcome === 'finished' && finished.card === 'done',
      JSON.stringify(finished),
    );

    // ---- 3. Shown again from Settings → About ---------------------------------------------------------------------
    await page.goto(`${kit.base}#/settings/about`);
    const introductions = page.locator('[data-setting="about-introductions"] [data-introduction="companion"]');
    await introductions.waitFor({ timeout: 20_000 });
    await introductions.getByRole('button', { name: EN.replay }).click();
    const replayed = (await frame.open()) && (await frame.reach('what'));
    await frame.press('skip');
    await frame.open(false);
    check(
      `${T}: Settings → About → «${EN.replay}» shows it again from the beginning; Skip records it skipped`,
      replayed && (await kit.records(page)).companion?.outcome === 'skipped',
      JSON.stringify((await kit.records(page)).companion),
    );

    // ---- 4. Dark, Russian, reduced motion -------------------------------------------------------------------------
    const replay = async () => {
      await introductions.waitFor({ timeout: 20_000 });
      await introductions.locator('button').click();
      await frame.open();
      await frame.reach('what');
    };
    /**
     * Every card of the frame shot, from the first to the last by Next (Next held on none: every step is taken), with
     * the dialog's height on each: the frame must not jump from card to card.
     */
    const shootAll = async suffix => {
      const cards = [];
      const tall = [];
      let installCard = null;
      for (let i = 0; i < 4; i++) {
        cards.push(await frame.card());
        tall.push((await frame.heights()).dialog);
        if ((await frame.card()) === 'install')
          installCard = { commands: await commandsOf(frame), text: await frame.text() };
        await shot(page, `${await frame.card()}-${suffix}`);
        if (i < 3) {
          await frame.press('next');
          await sleep(350);
        }
      }
      await frame.press('done');
      await frame.open(false);
      check(
        `${T}: ${suffix}: every card shown, the frame the same height on each`,
        cards.join() === 'what,install,connect,done' && tall.every(h => Math.abs(h - tall[0]) <= 1),
        `${cards.join()}; ${tall.map(h => Math.round(h)).join(', ')} px`,
      );
      // Set up and connected, shown again: the install card still shows how to install — the one command where the
      // build has it — in the page's language.
      const words = suffix.endsWith('-ru') ? RU : EN;
      check(
        `${T}: ${suffix}: the install card offers \`${installCommand ?? 'devtab init'}\`, in the page’s language`,
        JSON.stringify(installCard?.commands) === JSON.stringify([installCommand ?? 'devtab init']) &&
          installCard.text.includes(installCommand ? words.companion.install.run : words.companion.install.init),
        JSON.stringify(installCard),
      );
      return cards;
    };
    await replay();
    await shootAll('light-en');
    await kit.scheme(page, 'dark');
    await page.goto(`${kit.base}#/settings/about`);
    await replay();
    const dark = await page.locator('html').getAttribute('data-mode');
    check(`${T}: dark: the page follows the system’s scheme`, dark === 'dark', String(dark));
    await shootAll('dark-en');
    await kit.scheme(page, 'light');
    await kit.language(page, 'ru');
    await page.goto(`${kit.base}#/settings/about`);
    await replay();
    const ruName = await frame.name();
    const ruDots = await frame.dots();
    const ruHeights = await frame.heights();
    check(
      `${T}: Russian: the card, the buttons and the dots in Russian; the frame as high as its highest card`,
      ruName === RU.companion.what.title &&
        (await frame.button('skip').innerText()) === RU.frame.skip &&
        ruDots.every((d, i) => d.label === step(RU, i + 1, 4)) &&
        ruHeights.cards.every(h => h <= ruHeights.cell + 1),
      JSON.stringify({ ruName, ruDots, ruHeights }),
    );
    await shootAll('light-ru');
    await kit.scheme(page, 'dark');
    await replay();
    await shootAll('dark-ru');
    await kit.scheme(page, 'light');
    await kit.language(page, 'en');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${kit.base}#/settings/about`);
    await replay();
    // Nothing transitions: no property at all, or (the theme's rule for every element) 1 ms.
    const motion = await frame.dialog.evaluate(d =>
      [...d.querySelectorAll('.kit-onboarding-card, .kit-onboarding-dot')].map(e => {
        const style = getComputedStyle(e);
        return `${style.transitionProperty} ${style.transitionDuration}`;
      }),
    );
    check(
      `${T}: prefers-reduced-motion: nothing in the frame moves`,
      motion.length > 0 &&
        motion.every(v => {
          const [property, duration] = v.split(' ');
          return property === 'none' || duration.split(',').every(p => parseFloat(p) <= 0.001);
        }),
      [...new Set(motion)].join(' | '),
    );
    await frame.press('skip');
    await frame.open(false);
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    // ---- 4b. Windows: the install card as it was (no one-line install there yet) -----------------------------------
    {
      const windows = await kit.open('#/settings/about');
      // The browser said to run on Windows, as Chrome says it (src/terminal/system.ts reads these two).
      await windows.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'userAgentData', {
          configurable: true,
          get: () => ({ platform: 'Windows', brands: [], mobile: false }),
        });
        Object.defineProperty(Navigator.prototype, 'platform', { configurable: true, get: () => 'Win32' });
      });
      await windows.reload();
      const winFrame = kit.frame(windows);
      const intro = windows.locator('[data-setting="about-introductions"] [data-introduction="companion"]');
      await intro.waitFor({ timeout: 20_000 });
      await intro.locator('button').click();
      await winFrame.open();
      await winFrame.reach('what');
      await winFrame.press('next');
      const atInstall = await winFrame.reach('install');
      const winCommands = await commandsOf(winFrame);
      const winText = await winFrame.text();
      const winLink = winFrame.dialog.locator('[data-current] a[data-companion-install]');
      const link = (await winLink.count())
        ? { text: await winLink.innerText(), href: await winLink.getAttribute('href') }
        : null;
      const system = await windows.evaluate(() => navigator.userAgentData?.platform);
      check(
        `${T}: Windows: the install card as before — «${SETTINGS.companion.installWindows}», \`devtab init\`, no install command`,
        system === 'Windows' &&
          atInstall &&
          JSON.stringify(winCommands) === JSON.stringify(['devtab init']) &&
          winText.includes(EN.companion.install.body) &&
          winText.includes(EN.companion.install.init) &&
          !winText.includes(EN.companion.install.run) &&
          (link === null ||
            (link.text === SETTINGS.companion.installWindows &&
              /\/docs\/companion\/install\/#windows$/.test(link.href))),
        JSON.stringify({ system, winCommands, link, winText }),
      );
      await shot(windows, 'install-windows-light-en');
      await winFrame.press('skip');
      await winFrame.open(false);
      await windows.close();
    }

    // ---- 5. The purposes, where the build has their buttons ------------------------------------------------------
    // Opened while the companion is not running (the section offers «Set up the companion»): it opens on connecting;
    // running again with no project (or the terminal off), the purpose's step; the step taken, the last card.
    // [purpose, section, its button, the companion it starts from and the card that state shows, the purpose's card]
    const PURPOSES = [
      // Projects' own button in its connection bar (the empty list and its introduction may carry one too); the bar
      // offers it while the companion is not set up.
      ['projects', '#/projects', '.kit-projects-connection [data-companion-set-up]', 'fresh', 'install', 'folder'],
      // The terminal's, in the section's own page (an iframe) when it has no companion; it asks the page for it.
      ['terminal', '#/terminal', '[data-companion-set-up]', 'not-running', 'connect', 'terminal'],
    ];
    /** The first such button in the page or one of its frames, within the time given; null when there is none. */
    const offeredIn = async (selector, timeout) => {
      for (const until = Date.now() + timeout; Date.now() < until; await sleep(250))
        for (const f of page.frames()) {
          const found = f.locator(selector).first();
          if (await found.isVisible().catch(() => false)) return found;
        }
      return null;
    };
    /** Shot light, then dark (the system's scheme), back to light: `<name>-<light|dark>-<code>.png`. */
    const bothThemes = async (name, code) => {
      await shot(page, `${name}-light-${code}`);
      await kit.scheme(page, 'dark');
      await sleep(300);
      await shot(page, `${name}-dark-${code}`);
      await kit.scheme(page, 'light');
    };
    for (const [purpose, hash, selector, from, first, card] of PURPOSES)
      for (const code of ['en', 'ru']) {
        await kit.freshMode({ mode: from, methods: 'all', terminal: 'off' });
        await kit.language(page, code);
        await page.goto(`${kit.base}${hash}`);
        const button = await offeredIn(selector, 10_000);
        if (!button) {
          check(`${T}: ${purpose} (${code}): skipped — this build has no «Set up the companion» in ${hash} yet`, true);
          break;
        }
        await button.click();
        await frame.open();
        const opened = await frame.reach(first);
        await kit.freshMode({ mode: purpose === 'projects' ? 'empty' : 'normal', methods: 'all', terminal: 'off' });
        const reached = await frame.reach(card, 30_000);
        const held = reached && (await frame.button('next').isDisabled());
        await bothThemes(card, code);
        if (purpose === 'projects') await kit.freshMode({ mode: 'normal', methods: 'all', terminal: 'off' });
        else kit.command({ terminalPosition: 'allow' });
        const moved = await frame.reach('done', 30_000);
        const dots = (await frame.dots()).length;
        if (moved) await bothThemes(`done-${purpose}`, code);
        await frame.press('done');
        await frame.open(false);
        const where = await page.evaluate(() => window.location.hash);
        check(
          `${T}: ${purpose} (${code}): from ${hash} — five cards, opened on «${first}» (${from}), then its step («Next» held) once the companion runs set up, the last card by itself once the step is taken, and closed back into the section`,
          dots === 5 && opened && reached && held && moved && where.startsWith(hash),
          JSON.stringify({ dots, opened, reached, held, moved, where }),
        );
      }
    await kit.language(page, 'en');

    check(`${T}: no console error on the way`, kit.errors.length === 0, kit.errors.slice(0, 5).join(' | '));
  } finally {
    await kit.close();
  }
};
