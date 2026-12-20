// The Projects introduction (onboarding-projects; run by scripts/e2e-onboarding.mjs, `--only=onboarding-projects`) in
// the checks' build — Pro, the demo's projects, the onboardings only on request — in a browser of its own
// (./kit.mjs), as a person meets it:
//   - the first visit, turned on by the checks' switch: not over the page «New project» (a task from elsewhere), then
//     over the section's home — a dialog, modal, the focus inside, «Step 1 of 5»; once: not again after a reload;
//   - the cards in their order, the demo's own card telling the truth about the examples (and «Reset the examples»,
//     the notice's button, by its name), Next and Back said by the live region, Escape as Skip, Skip, Done — each
//     outcome written apart, with the card and the version;
//   - the same height on every card, in English and in Russian;
//   - every place a card names is there: the real action «New project…» opens the page «New project» (a project made
//     there makes six, and the toolbar menu then has «All projects…»), the menu's «New project…» and «All projects…»
//     by those words, a project's «Project settings…», the path to Settings → Projects & Companion;
//   - «Set up the companion» on its card opens the companion's onboarding over the introduction, which stays on its
//     card, records nothing meanwhile, takes the focus back on the button and goes on; on the connection bar it opens
//     the companion's onboarding over Projects;
//   - again from the section's head («Show the introduction again») and from Settings → About;
//   - the dark theme and Russian, every card shot in both themes and in Russian (onboarding-projects-*.png);
//   - with the companion connected (a second browser, the scripted companion granted): its card says so with «Add a
//     folder…» and has no «Set up the companion», the examples' card no reset;
//   - not one console error.
// Waits are limited only against a hang; what passes is the behaviour.

/* global document, chrome, location, getComputedStyle -- page.evaluate callbacks run in the pages */

const CARDS = ['what', 'examples', 'start', 'companion', 'places'];
const TITLES = {
  what: 'A project is one piece of work',
  examples: 'These projects are examples',
  start: 'Start from the tabs you have open',
  companion: 'Folders come with the companion',
  places: 'Where things are',
};
const RU_TITLES = {
  what: 'Проект — это одна работа',
  examples: 'Эти проекты — примеры',
  start: 'Начните с открытых вкладок',
  companion: 'Папки — вместе с компаньоном',
  places: 'Где что находится',
};
/** Only against a hang: the page's own work after a press. */
const LIMIT = 15_000;

export const run = async ({ chromium, dist, check, shoot, sleep, openKit }) => {
  const kit = await openKit({ chromium, dist, name: 'projects', granted: false });
  const say = (name, ok, detail) => check(`onboarding projects: ${name}`, ok, detail);
  try {
    const page = await kit.open('#/');
    const frame = kit.frame(page);
    const goto = async hash => {
      await page.goto(`${kit.base}${hash}`);
      await page.locator('#root > *').first().waitFor({ timeout: LIMIT });
    };
    const home = async () => {
      await goto('#/projects');
      // By its id: while a dialog is open the page behind it is hidden from the accessibility tree.
      await page.locator('#projects-title').waitFor({ timeout: LIMIT });
    };
    const record = async () => (await kit.records(page)).projects ?? null;
    const version = await page.evaluate(() => chrome.runtime.getManifest().version);
    const cardsShown = () =>
      frame.dialog.locator('.kit-onboarding-card').evaluateAll(cs => cs.map(c => c.dataset.card));
    const focusInside = () =>
      page.evaluate(() => !!document.activeElement?.closest('[role="dialog"][data-onboarding="projects"]'));
    /** Next until the card wanted; the cards' order is the checks' (CARDS). */
    const reach = async card => {
      for (let i = 0; i < CARDS.length && (await frame.card()) !== card; i++) await frame.press('next');
      return frame.reach(card, LIMIT);
    };
    const replay = async () => {
      await home();
      await page.locator('[data-onboarding-replay="projects"]').click();
      return frame.open(true, LIMIT);
    };
    /** Every card shot as it is now: `onboarding-projects-<card>-<look>.png`. */
    const shootAll = async look => {
      const heights = [];
      for (const card of CARDS) {
        await reach(card);
        await sleep(250);
        heights.push((await frame.heights()).dialog);
        await shoot(page, `onboarding-projects-${card}-${look}.png`);
      }
      return heights;
    };

    // ---- the first visit -----------------------------------------------------------------------------------------
    await kit.autoShow(page, true);
    await kit.forget(page);
    await goto('#/projects/new');
    await page.locator('[data-new-project-form]').waitFor({ timeout: LIMIT });
    say(
      'the first visit to the page «New project» does not show it: the person came there with something to do',
      !(await frame.open(true, 1_500)),
    );
    await home();
    const shown = await frame.open(true, LIMIT);
    const first = shown
      ? {
          id: await frame.id(),
          card: await frame.card(),
          title: await frame.title(),
          name: await frame.name(),
          modal: await frame.dialog.getAttribute('aria-modal'),
          focus: await focusInside(),
          dots: await frame.dots(),
          cards: await cardsShown(),
        }
      : null;
    say(
      'the first visit to the home shows it: a modal dialog named by its first card, the focus inside, «Step 1 of 5»',
      !!first &&
        first.id === 'projects' &&
        first.card === 'what' &&
        first.title === TITLES.what &&
        first.name === TITLES.what &&
        first.modal === 'true' &&
        first.focus &&
        first.dots.length === 5 &&
        first.dots[0].label === 'Step 1 of 5' &&
        first.dots[0].current === 'step',
      JSON.stringify(first),
    );
    say(
      'the demo’s build shows five cards, the examples’ own second',
      JSON.stringify(first?.cards) === JSON.stringify(CARDS),
      JSON.stringify(first?.cards),
    );

    // ---- Next, Back, the examples' truth, Escape -------------------------------------------------------------------
    await frame.press('next');
    await frame.reach('examples', LIMIT);
    const examples = {
      said: await frame.said(),
      text: await frame.text(),
      reset: await page.locator('[data-reset-examples]').innerText(),
    };
    say(
      'Next: the examples’ card, said by the live region; it names the notice’s «Reset the examples» as the notice does',
      examples.said === `Step 2 of 5: ${TITLES.examples}` &&
        examples.text.includes('invented projects') &&
        examples.text.includes(`“${examples.reset}”`) &&
        examples.reset === 'Reset the examples',
      JSON.stringify(examples),
    );
    await frame.press('back');
    say('Back: the first card again', await frame.reach('what', LIMIT));
    await page.keyboard.press('Escape');
    const closed = await frame.open(false, LIMIT);
    const escaped = await record();
    say(
      'Escape skips it: closed, «skipped» on the first card with the version',
      closed &&
        escaped?.outcome === 'skipped' &&
        escaped.step === 0 &&
        escaped.card === 'what' &&
        escaped.version === version &&
        typeof escaped.at === 'number',
      JSON.stringify(escaped),
    );
    await home();
    say('shown once: not again after a reload', !(await frame.open(true, 1_500)));

    // ---- again from the head; the height; Done -----------------------------------------------------------------------
    say('«Show the introduction again» at the home’s head shows it again', await replay());
    const light = await shootAll('light');
    say(
      'the frame is as high on every card (English)',
      light.length === 5 && light.every(h => Math.abs(h - light[0]) < 1),
      JSON.stringify(light),
    );
    const places = await frame.text();
    const pathText = await frame.dialog.locator('[data-onboarding-path="#/settings/projects"]').innerText();
    say(
      'the places’ card names the menu’s «New project…» and «All projects…», «Project settings…» and the path to Settings',
      places.includes('“New project…”') &&
        places.includes('“All projects…”') &&
        places.includes('“Project settings…”') &&
        pathText === 'Settings → Projects & Companion',
      places,
    );
    say('the last card has no Skip', (await frame.button('skip').count()) === 0);
    await frame.press('done');
    await frame.open(false, LIMIT);
    const done = await record();
    say(
      'Done finishes it: «finished» on the last card',
      done?.outcome === 'finished' && done.step === 4 && done.card === 'places',
      JSON.stringify(done),
    );

    // ---- Skip ------------------------------------------------------------------------------------------------------
    await replay();
    await reach('start');
    await frame.press('skip');
    await frame.open(false, LIMIT);
    const skipped = await record();
    say(
      'Skip: «skipped» on the card it was pressed on',
      skipped?.outcome === 'skipped' && skipped.step === 2 && skipped.card === 'start',
      JSON.stringify(skipped),
    );

    // ---- the real action: «New project…» --------------------------------------------------------------------------
    await replay();
    await reach('start');
    const action = frame.dialog.locator('[data-onboarding-action="new-project"]');
    const label = await action.innerText();
    await action.click();
    await page.locator('[data-new-project-form]').waitFor({ timeout: LIMIT });
    const left = {
      hash: await page.evaluate(() => location.hash),
      record: await record(),
      open: await frame.dialog.count(),
    };
    say(
      '«New project…» on its card leaves it for the page «New project»',
      label === 'New project…' &&
        left.hash === '#/projects/new' &&
        left.open === 0 &&
        left.record?.outcome === 'skipped' &&
        left.record.card === 'start',
      JSON.stringify({ label, ...left }),
    );
    await page.locator('[data-new-project-name]').fill('Onboarding check');
    await page.locator('[data-new-project-create]').click();
    await page.waitForFunction(() => /^#\/projects\/e_/.test(location.hash), null, { timeout: LIMIT });

    // ---- the places named are there ----------------------------------------------------------------------------------
    const menu = await kit.ctx.newPage();
    await menu.goto(`chrome-extension://${kit.id}/src/popup/index.html`);
    await menu.locator('[data-item]').first().waitFor({ timeout: LIMIT });
    await menu.locator('[data-item="all-projects"]').waitFor({ timeout: LIMIT });
    const items = {
      newProject: await menu.locator('[data-item="project-from-open-tabs-new"]').innerText(),
      allProjects: await menu.locator('[data-item="all-projects"]').innerText(),
    };
    await menu.close();
    say(
      'the toolbar menu has «New project…» and, with six projects, «All projects…» — the words the card says',
      items.newProject.trim() === 'New project…' && items.allProjects.trim() === 'All projects…',
      JSON.stringify(items),
    );
    await goto('#/projects/p_demo0ledgr');
    await page.locator('[data-project-menu]').click();
    const settingsItem = await page.locator('[data-item="project-settings"]').innerText();
    await page.keyboard.press('Escape');
    say(
      'a project’s menu has «Project settings…», the words the card says',
      settingsItem.trim() === 'Project settings…',
      settingsItem,
    );
    await replay();
    await reach('places');
    await frame.dialog.locator('[data-onboarding-path="#/settings/projects"]').click();
    await page.waitForFunction(() => location.hash.startsWith('#/settings/projects'), null, { timeout: LIMIT });
    const area = await page.locator('[role="tab"][data-state="active"]').innerText();
    const pathed = await record();
    say(
      'the path leaves it for Settings → Projects & Companion (finished: it is the last card)',
      area.trim() === 'Projects & Companion' && pathed?.outcome === 'finished' && pathed.card === 'places',
      JSON.stringify({ area, pathed }),
    );

    // ---- Settings → About ------------------------------------------------------------------------------------------
    await goto('#/settings/about');
    await page.locator('[data-introduction="projects"] button').click();
    await page.waitForFunction(() => location.hash.startsWith('#/projects'), null, { timeout: LIMIT });
    say(
      'Settings → About shows it again, over Projects',
      (await frame.open(true, LIMIT)) && (await frame.card()) === 'what',
    );
    await page.keyboard.press('Escape');
    await frame.open(false, LIMIT);

    // ---- the hand-off to the companion's onboarding -----------------------------------------------------------------
    // The companion's opens over the introduction, which stays on its card and goes on from there when it closes.
    await replay();
    await reach('companion');
    const companionCard = await frame.text();
    const before = await record();
    const projectsDialog = page.locator('[role="dialog"][data-onboarding="projects"]');
    await projectsDialog.locator('[data-onboarding-action="set-up-companion"]').click();
    const companion = page.locator('[role="dialog"][data-onboarding="companion"]');
    const handed = await companion
      .waitFor({ timeout: LIMIT })
      .then(() => true)
      .catch(() => false);
    const under = {
      open: await projectsDialog.count(),
      card: await projectsDialog.getAttribute('data-card'),
      record: await record(),
      purpose: await page.locator('[data-companion-purpose]').getAttribute('data-companion-purpose'),
    };
    say(
      '«Set up the companion» on its card opens the companion’s onboarding for the projects over it; it stays on its card, nothing recorded',
      handed &&
        !companionCard.includes('is connected') &&
        under.open === 1 &&
        under.card === 'companion' &&
        under.purpose === 'projects' &&
        JSON.stringify(under.record) === JSON.stringify(before),
      JSON.stringify({ handed, ...under, companionCard }),
    );
    await page.keyboard.press('Escape');
    await companion.waitFor({ state: 'detached', timeout: LIMIT }).catch(() => undefined);
    await sleep(250);
    const back = {
      open: await projectsDialog.count(),
      card: await projectsDialog.getAttribute('data-card').catch(() => null),
      focus: await page.evaluate(
        () => !!document.activeElement?.matches('[role="dialog"][data-onboarding="projects"] [data-companion-set-up]'),
      ),
      record: await record(),
      companionRecord: (await kit.records(page)).companion ?? null,
    };
    say(
      'Escape on the companion’s onboarding comes back to the introduction on the same card, the focus on «Set up the companion»',
      back.open === 1 &&
        back.card === 'companion' &&
        back.focus &&
        JSON.stringify(back.record) === JSON.stringify(before) &&
        !!back.companionRecord?.outcome,
      JSON.stringify(back),
    );
    await frame.press('next');
    say('it goes on from there: Next shows the places', await frame.reach('places', LIMIT));
    await frame.press('done');
    await frame.open(false, LIMIT);
    const after = await record();
    say(
      'it records when it really ends: «finished» on the last card, back in Projects',
      after?.outcome === 'finished' &&
        after.card === 'places' &&
        (await page.evaluate(() => location.hash)).startsWith('#/projects') &&
        (await page.getByRole('heading', { name: 'Projects', level: 1 }).isVisible()),
      JSON.stringify(after),
    );
    await home();
    const bar = page.getByRole('group', { name: 'Companion', exact: true });
    const barButton = bar.locator('[data-companion-set-up]');
    const barLabel = (await barButton.count()) ? await barButton.innerText() : null;
    // Read before the press: the dialog it opens hides the page behind from the accessibility tree.
    const connect = await bar.getByRole('button', { name: 'Connect the companion', exact: true }).count();
    await barButton.click();
    const fromBar = await companion
      .waitFor({ timeout: LIMIT })
      .then(() => true)
      .catch(() => false);
    say(
      'the connection bar without the permission has «Set up the companion» beside «Connect the companion»; it opens the companion’s onboarding',
      barLabel === 'Set up the companion' && connect === 1 && fromBar,
      JSON.stringify({ barLabel, connect, fromBar }),
    );
    await page.keyboard.press('Escape');
    await companion.waitFor({ state: 'detached', timeout: LIMIT }).catch(() => undefined);

    // ---- the dark theme --------------------------------------------------------------------------------------------
    await kit.scheme(page, 'dark');
    await replay();
    const background = await frame.dialog.evaluate(d => getComputedStyle(d).backgroundColor);
    const lum = rgb => {
      const [r, g, b] = (rgb.match(/[\d.]+/g) ?? []).map(Number);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    await shootAll('dark');
    say('in the dark theme the frame is dark', lum(background) < 80, background);
    await page.keyboard.press('Escape');
    await frame.open(false, LIMIT);
    await kit.scheme(page, 'light');

    // ---- Russian ----------------------------------------------------------------------------------------------------
    await kit.language(page, 'ru');
    await home().catch(() => undefined);
    await goto('#/projects');
    await page.locator('[data-onboarding-replay="projects"]').click();
    await frame.open(true, LIMIT);
    const ru = { title: await frame.title(), next: await frame.button('next').innerText(), dots: await frame.dots() };
    const ruHeights = await shootAll('ru');
    const ruPlaces = await frame.text();
    say(
      'in Russian: the cards’ words and the frame’s, the places named by the menu’s keys',
      ru.title === RU_TITLES.what &&
        ru.next === 'Далее' &&
        ru.dots[0].label === 'Шаг 1 из 5' &&
        ruPlaces.includes(RU_TITLES.places) &&
        ruPlaces.includes('«Новый проект…»'),
      JSON.stringify({ ...ru, ruPlaces }),
    );
    say(
      'the frame is as high on every card (Russian)',
      ruHeights.length === 5 && ruHeights.every(h => Math.abs(h - ruHeights[0]) < 1),
      JSON.stringify(ruHeights),
    );
    await page.keyboard.press('Escape');
    await frame.open(false, LIMIT);
    await kit.language(page, 'auto');

    // ---- the switch off: only on request ---------------------------------------------------------------------------
    await kit.autoShow(page, false);
    await kit.forget(page, 'projects');
    await home();
    say('in the checks’ build without the switch it shows only on request', !(await frame.open(true, 1_500)));
    await page.close();
    say('not one console error', kit.errors.length === 0, kit.errors.join('\n').slice(0, 2_000));
  } finally {
    await kit.close();
  }

  // ---- the companion connected --------------------------------------------------------------------------------------
  const connected = await openKit({ chromium, dist, name: 'projects-connected', granted: true });
  try {
    const page = await connected.open('#/projects');
    const frame = connected.frame(page);
    await page.waitForFunction(() => document.querySelector('.kit-projects')?.dataset.connection === 'ready', null, {
      timeout: LIMIT,
    });
    await page.locator('[data-onboarding-replay="projects"]').click();
    await frame.open(true, LIMIT);
    const cards = await frame.dialog.locator('.kit-onboarding-card').evaluateAll(cs => cs.map(c => c.dataset.card));
    for (let i = 0; i < cards.length && (await frame.card()) !== 'companion'; i++) await frame.press('next');
    await frame.reach('companion', LIMIT);
    const text = await frame.text();
    const action = await frame.dialog.locator('[data-onboarding-action="set-up-companion"]').count();
    const examplesReset = await frame.dialog.locator('[data-card="examples"] [data-onboarding-line="reset"]').count();
    await shoot(page, 'onboarding-projects-companion-connected-light.png');
    check(
      'onboarding projects: with the companion connected its card says so, «Add a folder…», no «Set up the companion»; the examples no reset',
      text.includes('The companion is connected') &&
        text.includes('“Add a folder…”') &&
        action === 0 &&
        examplesReset === 0,
      JSON.stringify({ cards, text, action, examplesReset }),
    );
    check(
      'onboarding projects: with the companion connected the bar has no «Set up the companion»',
      (await page.locator('[data-companion-set-up]').count()) === 0,
    );
    await page.close();
    check(
      'onboarding projects (connected): not one console error',
      connected.errors.length === 0,
      connected.errors.join('\n').slice(0, 2_000),
    );
  } finally {
    await connected.close();
  }
};
