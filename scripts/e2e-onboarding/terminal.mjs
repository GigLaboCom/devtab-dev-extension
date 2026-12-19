// The terminal's introduction (extension/src/app/onboarding/terminal/) in the checks' build, run by
// scripts/e2e-onboarding.mjs (`--only=onboarding-terminal`), on the scripted companion through the kit (./kit.mjs):
//   the first visit — nothing while the build's switch is off; with it on and no record, the introduction over the
//     Terminal section, the keyboard in the dialog and kept there while the terminal's frame loads behind it (inert);
//     its four cards, the readiness the frame said, Back, the step said, Escape (skipped, with the card), the keyboard
//     back to the terminal's frame; once ended, not again; Skip;
//   «Set up the companion» — the companion's onboarding for the terminal over the introduction, which waits under it
//     and has the keyboard back when it closes; the same from the terminal page's own stand-in;
//   allowed — «Show the introduction again» in the terminal's help (its key), «Open the terminal»: finished, the
//     keyboard to the terminal's canvas;
//   Settings → About → Introductions — «Show the introduction again» opens Terminal with it; Russian.
// Screenshots of every card in the light theme (the terminal off), the dark one (allowed) and in Russian:
// onboarding-terminal-*.png.

/* global document, location, getComputedStyle */

import { MAC, MOD } from '../e2e-platform.mjs';

const STATE_TIMEOUT_MS = 20_000;
/** Only against a hang: the module is ~10 MB of wasm and gpui starts the browser's graphics first. */
const MODULE_TIMEOUT_MS = 60_000;
const CARDS = ['shell', 'paths', 'rightButton', 'start'];
const HELP_KEY = `${MOD}+Slash`;

export const run = async ({ chromium, dist, check, shoot, sleep, openKit }) => {
  const kit = await openKit({ chromium, dist, name: 'terminal', mode: { terminal: 'off' }, granted: true });
  const own = page => page.locator('[role="dialog"][data-onboarding="terminal"]');
  const companion = page => page.locator('[role="dialog"][data-onboarding="companion"]');
  const frameOf = page => page.frameLocator('iframe[src*="/src/terminal/index.html"]');
  const pageFrame = page => page.frames().find(f => f.url().endsWith('/src/terminal/index.html'));
  const until = async (test, ms = STATE_TIMEOUT_MS) => {
    const end = Date.now() + ms;
    for (;;) {
      if (
        await Promise.resolve()
          .then(test)
          .catch(() => false)
      )
        return true;
      if (Date.now() > end) return false;
      await sleep(50);
    }
  };
  /** The section's frame shows `kind` (its <body data-section>). */
  const reach = (page, kind) =>
    frameOf(page)
      .locator(`body[data-section="${kind}"]`)
      .waitFor({ state: 'attached', timeout: STATE_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
  const moduleReady = page =>
    frameOf(page)
      .locator('body[data-workspace] #placeholder[hidden]')
      .waitFor({ state: 'attached', timeout: MODULE_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
  const shown = (page, on = true, timeout = STATE_TIMEOUT_MS) =>
    own(page)
      .waitFor({ state: on ? 'visible' : 'detached', timeout })
      .then(() => true)
      .catch(() => false);
  const cardOf = page => own(page).getAttribute('data-card');
  const textOf = async page => (await own(page).locator('[data-current]').innerText()).replace(/\s+/g, ' ').trim();
  const press = (page, kind) => own(page).locator(`[data-onboarding-button="${kind}"]`).click();
  /** Where the keyboard is: in the introduction, on the terminal's frame, elsewhere. */
  const focusOf = page =>
    page.evaluate(() => {
      const active = document.activeElement;
      if (active?.matches('[role="dialog"][data-onboarding="terminal"] [data-current] [data-companion-set-up]'))
        return 'introduction: set up';
      if (active?.closest('[role="dialog"][data-onboarding="terminal"]')) return 'introduction';
      if (active?.closest('[role="dialog"][data-onboarding="companion"]')) return 'companion';
      if (active?.matches('iframe[src*="/src/terminal/index.html"]')) return 'terminal';
      return active?.tagName ?? 'none';
    });
  const record = async page => (await kit.records(page)).terminal;
  /** A fresh page at the Terminal section with the real first visit: the switch on, no record. */
  const firstVisit = async (page, hash = '#/terminal') => {
    await kit.autoShow(page, true);
    await kit.forget(page, 'terminal');
    await page.close();
    return kit.open(hash);
  };
  /** The card change has ended: the current card whole, the others gone (the frame's cross-fade). */
  const settled = page =>
    page
      .waitForFunction(
        () => {
          const cards = [
            ...document.querySelectorAll('[role="dialog"][data-onboarding="terminal"] .kit-onboarding-card'),
          ];
          return (
            cards.length > 0 &&
            cards.every(c =>
              c.hasAttribute('data-current')
                ? getComputedStyle(c).opacity === '1'
                : getComputedStyle(c).opacity === '0' && getComputedStyle(c).visibility === 'hidden',
            )
          );
        },
        null,
        { timeout: STATE_TIMEOUT_MS },
      )
      .then(() => true)
      .catch(() => false);
  /** Every card shot in turn from the first, `prefix` naming them; back on the first card. */
  const shootCards = async (page, prefix) => {
    for (const [i, id] of CARDS.entries()) {
      await until(async () => (await cardOf(page)) === id);
      await settled(page);
      await shoot(page, `onboarding-terminal-${prefix}-${i + 1}-${id}.png`);
      if (i < CARDS.length - 1) await press(page, 'next');
    }
    for (let i = 0; i < CARDS.length - 1; i++) await press(page, 'back');
  };

  try {
    // ---- the build's switch off: a first visit shows nothing (the other steps meet no dialog) -------------------------
    let page = await kit.open('#/terminal');
    const offReached = await reach(page, 'off');
    check(
      'onboarding terminal: in the checks’ build, without the stored switch, the Terminal section opens without its introduction',
      offReached && !(await shown(page, true, 1_500)),
    );

    // ---- the real first visit: the introduction over the section, the keyboard in it -----------------------------
    page = await firstVisit(page);
    const opened = await shown(page);
    await reach(page, 'off');
    // The frame has loaded behind the dialog: it must not have taken the keyboard.
    await sleep(500);
    const inert = await page.evaluate(
      () => document.querySelector('iframe[src*="/src/terminal/index.html"]')?.closest('[inert]') !== null,
    );
    check(
      'onboarding terminal: the first visit shows the introduction over Terminal — «A real shell, in a tab», the keyboard in the dialog, the terminal’s frame inert behind it and not taking the keyboard as it loads',
      opened &&
        (await cardOf(page)) === 'shell' &&
        (await own(page).locator('[data-current] [data-onboarding-title]').innerText()) === 'A real shell, in a tab' &&
        (await own(page).getAttribute('aria-modal')) === 'true' &&
        (await focusOf(page)) === 'introduction' &&
        inert,
      `${await focusOf(page)}, inert ${inert}`,
    );
    const offStatus = await until(
      async () =>
        (await own(page).locator('[data-terminal-readiness="off"]').innerText()) ===
        'Not ready yet: the terminal is off on this computer.',
    );
    const shellText = await textOf(page);
    check(
      'onboarding terminal: the first card says what it needs (`devtab terminal allow`), the readiness the frame said (off) and offers «Set up the companion»',
      offStatus &&
        shellText.includes(
          'The terminal runs in the DevTab.Dev Companion and opens shells only once you allow it with devtab terminal allow',
        ) &&
        (await own(page).locator('[data-current] [data-companion-set-up]').innerText()) === 'Set up the companion',
      shellText.slice(0, 240),
    );
    await shootCards(page, 'light');

    await press(page, 'next');
    const pathsText = await textOf(page);
    const menu = await own(page)
      .locator('[data-current] .kit-onboarding-terminal-menu-row')
      .evaluateAll(rows => rows.map(r => r.textContent));
    const gesture = MAC ? '⌘-click' : 'Ctrl-click';
    const fourth = MAC ? '⌘⌥⇧-click' : 'Ctrl+Alt+Shift-click';
    const fileManager = MAC ? 'Finder' : process.platform === 'win32' ? 'File Explorer' : 'file manager';
    check(
      'onboarding terminal: «Paths are links» names this system’s gestures and draws a path’s menu with every action and its keys',
      pathsText.includes(`${gesture} opens one, ${fourth} shows it in Projects`) &&
        menu.length === 5 &&
        menu[0] === `Open in editor${gesture}` &&
        menu[2] === `Show in Projects${fourth}` &&
        menu[3].startsWith(`Show in ${fileManager}`) &&
        menu[4] === 'Copy path',
      JSON.stringify(menu),
    );

    await press(page, 'next');
    const rightText = await textOf(page);
    check(
      'onboarding terminal: «The right button» as its setting says (copy, paste or the menu), Control-click on a Mac, the way to its setting',
      rightText.includes('With text selected, the right button copies it.') &&
        rightText.includes('Change it in Settings → Terminal → Right button.') &&
        rightText.includes('On a Mac, Control-click is the right button too.') === MAC &&
        (await own(page).locator('[data-current] [data-onboarding-path]').getAttribute('href')) ===
          '#/settings/terminal/terminal-right-button',
      rightText.slice(0, 240),
    );

    await press(page, 'next');
    const startText = await textOf(page);
    check(
      'onboarding terminal: «Your first shell», not ready — what opens it, «Set up the companion», the help’s key; «Done», no Skip',
      startText.includes('Once the companion is set up and the terminal is allowed, your first shell opens here.') &&
        startText.includes('in the terminal shows all its keys, and this introduction again.') &&
        (await own(page).locator('[data-current] [data-companion-set-up]').count()) === 1 &&
        (await own(page).locator('[data-onboarding-button="done"]').innerText()) === 'Done' &&
        (await own(page).locator('[data-onboarding-button="skip"]').count()) === 0,
      startText.slice(0, 240),
    );

    await press(page, 'back');
    const said = await until(
      async () => (await own(page).locator('[data-onboarding-said]').innerText()) === 'Step 3 of 4: The right button',
    );
    check('onboarding terminal: Back to the third card, the step said', said && (await cardOf(page)) === 'rightButton');

    // With less motion nothing moves: the cards change without a transition.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const still = await own(page)
      .locator('[data-current]')
      .evaluate(c => {
        const style = getComputedStyle(c);
        return (
          style.transitionProperty === 'none' || style.transitionDuration.split(',').every(d => parseFloat(d) === 0)
        );
      });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    check('onboarding terminal: with prefers-reduced-motion the cards change without a transition', still);

    await page.keyboard.press('Escape');
    const closed = await shown(page, false);
    const escaped = await record(page);
    const focusBack = await until(async () => (await focusOf(page)) === 'terminal', 5_000);
    check(
      'onboarding terminal: Escape is Skip — closed, «skipped» on the card shown with the version, the keyboard back to the terminal’s frame',
      closed &&
        escaped?.outcome === 'skipped' &&
        escaped.step === 2 &&
        escaped.card === 'rightButton' &&
        typeof escaped.version === 'string' &&
        escaped.version !== '' &&
        focusBack,
      `${JSON.stringify(escaped)}, focus ${await focusOf(page)}`,
    );

    await page.reload();
    await reach(page, 'off');
    check(
      'onboarding terminal: once ended, the next visit opens Terminal without it',
      !(await shown(page, true, 1_500)),
    );

    page = await firstVisit(page);
    await shown(page);
    await press(page, 'skip');
    await shown(page, false);
    const skipped = await record(page);
    check(
      'onboarding terminal: Skip on the first card writes «skipped», step 0',
      skipped?.outcome === 'skipped' && skipped.step === 0 && skipped.card === 'shell',
      JSON.stringify(skipped),
    );

    // ---- «Set up the companion»: the companion's onboarding over the introduction, which waits under it ------------
    page = await firstVisit(page);
    await shown(page);
    await own(page).locator('[data-current] [data-companion-set-up]').click();
    const handedOff = await companion(page)
      .waitFor({ state: 'visible', timeout: STATE_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
    check(
      'onboarding terminal: «Set up the companion» opens the companion’s onboarding for the terminal over the introduction, the keyboard in it',
      handedOff &&
        (await page.locator('[data-companion-purpose="terminal"]').count()) === 1 &&
        (await own(page).count()) === 1 &&
        (await until(async () => (await focusOf(page)) === 'companion', 5_000)),
      await focusOf(page),
    );
    await page.keyboard.press('Escape');
    const companionGone = await companion(page)
      .waitFor({ state: 'detached', timeout: STATE_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
    check(
      'onboarding terminal: the companion’s onboarding closed, the introduction is still there, on its card, the keyboard back on the card’s «Set up the companion»',
      companionGone &&
        (await own(page).isVisible()) &&
        (await cardOf(page)) === 'shell' &&
        (await until(async () => (await focusOf(page)) === 'introduction: set up', 5_000)) &&
        (await record(page)) === undefined,
      await focusOf(page),
    );
    await page.keyboard.press('Escape');
    await shown(page, false);

    // The terminal page's own «Set up the companion» (the stand-in, off) asks the main page for it.
    await frameOf(page).locator('[data-companion-set-up]').click();
    const fromFrame = await companion(page)
      .waitFor({ state: 'visible', timeout: STATE_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
    check(
      'onboarding terminal: the terminal page’s «Set up the companion» (off) opens the companion’s onboarding for the terminal over the section',
      fromFrame && (await page.locator('[data-companion-purpose="terminal"]').count()) === 1,
    );
    await page.keyboard.press('Escape');
    await companion(page).waitFor({ state: 'detached', timeout: STATE_TIMEOUT_MS });
    await page.close();

    // ---- allowed: the help's «Show the introduction again», «Open the terminal» ------------------------------------
    await kit.freshMode({ terminal: 'allow', terminalShell: 'quiet' });
    page = await kit.open('#/terminal');
    await kit.scheme(page, 'dark');
    const ready = await moduleReady(page);
    check(
      'onboarding terminal: allowed, once ended — the workspace, no introduction',
      ready && (await own(page).count()) === 0,
    );
    const canvas = frameOf(page).locator('body > canvas');
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: Math.round(box.width * 0.5), y: Math.round(box.height * 0.6) } });
    await page.keyboard.press(HELP_KEY);
    const link = frameOf(page).locator('[data-help-link="introduction"]');
    const linked = await link
      .waitFor({ state: 'visible', timeout: STATE_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
    const linkText = linked ? await link.innerText() : '';
    if (linked) await link.click();
    const replayed = await shown(page);
    check(
      'onboarding terminal: the terminal’s help (its key) has «Show the introduction again», which shows it again over the section',
      linkText === 'Show the introduction again' && replayed,
      linkText,
    );
    const readyStatus = await until(
      async () =>
        (await own(page).locator('[data-terminal-readiness="ready"]').innerText()) ===
        'Ready: the companion is connected and the terminal is allowed.',
    );
    check(
      'onboarding terminal: allowed, the first card says ready and offers no «Set up the companion»',
      readyStatus && (await own(page).locator('[data-current] [data-companion-set-up]').count()) === 0,
    );
    await shootCards(page, 'dark');
    for (let i = 0; i < CARDS.length - 1; i++) await press(page, 'next');
    const openButton = own(page).locator('[data-onboarding-button="done"]');
    const openLabel = await openButton.innerText();
    await openButton.click();
    await shown(page, false);
    const finished = await record(page);
    const toTerminal = await until(async () => (await focusOf(page)) === 'terminal', 5_000);
    const inFrame = await pageFrame(page)?.evaluate(() => document.activeElement?.tagName);
    check(
      'onboarding terminal: ready, «Open the terminal» finishes it («finished», the last card) and gives the terminal’s canvas the keyboard',
      openLabel === 'Open the terminal' &&
        finished?.outcome === 'finished' &&
        finished.step === 3 &&
        finished.card === 'start' &&
        toTerminal &&
        inFrame === 'CANVAS',
      `${openLabel}, ${JSON.stringify(finished)}, ${await focusOf(page)} / ${inFrame}`,
    );

    // ---- Settings → About, in Russian ------------------------------------------------------------------------------
    await kit.scheme(page, 'light');
    await kit.language(page, 'ru');
    await page.evaluate(() => (location.hash = '#/settings/about'));
    const entry = page.locator('[data-introduction="terminal"]');
    const listed = await entry
      .waitFor({ state: 'visible', timeout: STATE_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
    const entryText = listed ? (await entry.innerText()).replace(/\s+/g, ' ').trim() : '';
    if (listed) await entry.getByRole('button').click();
    const fromAbout = await shown(page);
    check(
      'onboarding terminal: Settings → About lists Terminal with its «Show the introduction again» in Russian, which opens Terminal with its introduction in Russian',
      entryText.includes('Терминал') &&
        fromAbout &&
        (await page.evaluate(() => location.hash)) === '#/terminal' &&
        (await own(page).locator('[data-current] [data-onboarding-title]').innerText()) ===
          'Настоящая оболочка во вкладке',
      entryText,
    );
    await shootCards(page, 'ru');
    await page.keyboard.press('Escape');
    await shown(page, false);
    await kit.language(page, 'en');

    check(
      'onboarding terminal: no console error on the extension’s pages',
      kit.errors.length === 0,
      kit.errors.slice(0, 3).join(' | '),
    );
  } finally {
    await kit.close();
  }
};
