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
//   4. dark (the system's scheme), Russian, reduced motion; the frame as high as its highest card in each;
//   5. the purposes, where this build has their buttons (`data-companion-set-up` in Projects' bar and in the Terminal
//      section's page, B's and C's):
//      opened on the step left (not set up: installing; not running: connecting), then the project's step moving on when
//      the companion lists a project, the terminal's when it is allowed — the onboarding then back in the section it was opened from; in
//      English and Russian, each card shot in both themes; said as skipped where the build has none;
//   and no console error on the way. Screenshots (--shots): onboarding-companion/<card>-<light|dark>-<en|ru>.png.

/* global document, window, getComputedStyle -- page.evaluate callbacks run in the pages */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const catalogue = (code, area) =>
  JSON.parse(readFileSync(join(ROOT, 'extension/src/i18n/locales', code, `${area}.json`), 'utf8'));
const EN = catalogue('en', 'onboarding');
const RU = catalogue('ru', 'onboarding');
const SETTINGS = catalogue('en', 'settings');
const step = (text, n, total) => text.frame.step.replace('{step}', n).replace('{total}', total);

export const run = async ({ chromium, dist, check, shoot, sleep, openKit }) => {
  const T = 'onboarding companion';
  const kit = await openKit({
    chromium,
    dist,
    name: 'companion',
    mode: { mode: 'empty', methods: 'all' },
    granted: false,
  });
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
    const copy = frame.dialog.locator('[data-current] [data-onboarding-command="devtab init"] button');
    await copy.click();
    await page.waitForFunction(() => (window.__copied ?? []).length > 0, null, { timeout: 5_000 }).catch(() => null);
    const install = frame.dialog.locator('[data-current] a[data-companion-install]');
    const installHref = (await install.count()) ? await install.getAttribute('href') : null;
    check(
      `${T}: Next → installing, said as «${step(EN, 2, 4)}: ${EN.companion.install.title}»; Copy writes \`devtab init\` to the page’s stand-in`,
      said === `${step(EN, 2, 4)}: ${EN.companion.install.title}` &&
        JSON.stringify(await kit.copied(page)) === JSON.stringify(['devtab init']),
      JSON.stringify({ said, copied: await kit.copied(page) }),
    );
    check(
      `${T}: the install card leads to the site’s install page when the build has a site (its links are an input)`,
      installHref === null || /^https:\/\/[^/]+\/docs\/companion\/install\/#(macos|linux|windows)$/.test(installHref),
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
    await page
      .locator('[data-setting="companion-connection"][data-state="not-installed"]')
      .waitFor({ timeout: 20_000 });
    await page.locator('[data-companion-set-up]').click();
    await frame.open();
    const notFound = await frame.reach('install');
    check(
      `${T}: not installed → it opens on installing, says Chrome cannot find it, «Next» held`,
      notFound &&
        (await frame.text()).includes(EN.companion.install.missing) &&
        (await frame.button('next').isDisabled()),
      await frame.text(),
    );
    await shot(page, 'install-missing-light-en');
    kit.registerHost();
    kit.setMode({ mode: 'fresh', methods: 'all' });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    const notSetUp = await frame.says(SETTINGS.companion.notInitialised, 20_000);
    check(
      `${T}: installed, found when the page comes back into view, never set up → still installing, \`devtab init\` asked for`,
      notSetUp && (await frame.card()) === 'install' && (await frame.button('next').isDisabled()),
      await frame.text(),
    );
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
      for (let i = 0; i < 4; i++) {
        cards.push(await frame.card());
        tall.push((await frame.heights()).dialog);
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
