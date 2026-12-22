// The live take of the film «One search» (docs repository: video/project-folders/README.md): four repositories, a project
// each, and the same search in each; then one project with all four — one tree, one search, a find opened and changed in
// its own repository, and a commit there. Everything on the screen is real: the extension, the companion and git.
// Usage: PLAYWRIGHT_BROWSERS_PATH=… node scripts/promo/folders/capture.mjs <dist> <companion tree> <prepare.sh> <out>

/* global document, NodeFilter, getComputedStyle -- page.evaluate callbacks run in the pages */

import { onStage, sleep, until } from '../studio/stage.mjs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const [dist, tree, prepare, out] = process.argv.slice(2);
if (!out) throw new Error('usage: capture.mjs <dist> <companion tree> <prepare.sh> <out dir>');
const REPOS = ['shop-web', 'shop-api', 'shop-infra', 'shop-docs'];
const FIELD = 'coupon_code';
/** The first line's top in the editor, page px under the editor's own. */
const LIFT = 6;

await onStage(
  { dist, tree, prepare, out, name: 'folders', folder: 'devtab-video', args: [], projects: REPOS },
  async ({ page, base, video, home, settle, look, record }) => {
    // Each repository has a remote, as a person's has: a bare copy in the same temporary home.
    for (const name of REPOS) {
      const git = (...args) =>
        execFileSync('/usr/bin/git', ['-C', join(video, name), ...args], {
          env: { HOME: home, PATH: '/usr/bin:/bin', GIT_CONFIG_NOSYSTEM: '1' },
          stdio: 'ignore',
        });
      git('init', '-q', '--bare', join(home, 'remotes', `${name}.git`));
      git('remote', 'add', 'origin', join(home, 'remotes', `${name}.git`));
      git('push', '-q', '-u', 'origin', 'main');
    }
    const box = page.locator('.kit-projects-search-form input:not([type="checkbox"])').first();
    const open = async name => {
      await page.goto(`${base}#/projects`);
      await page.getByText(name, { exact: true }).first().click();
      await page.getByRole('tree').first().waitFor({ timeout: 20_000 });
      await sleep(700);
    };
    page.setDefaultTimeout(8000);
    await page.goto(`${base}#/projects`);
    await settle();
    await look('list');
    await open('shop-web');
    await settle();
    await page
      .getByRole('button', { name: /collapse sidebar|hide sidebar|toggle sidebar/i })
      .first()
      .click()
      .catch(() => {});
    const find = page.locator('.kit-projects-switches').getByRole('button', { name: 'Find in files', exact: true });
    await find.click();
    await sleep(800);
    await look('find');
    const edge = await page.evaluate(() => {
      const f = document.querySelector('.kit-projects-search').getBoundingClientRect();
      const s = [...document.querySelectorAll('[role="separator"][aria-orientation="horizontal"]')]
        .map(e => e.getBoundingClientRect())
        .filter(r => r.width > 300 && r.y < f.y)
        .at(-1);
      return s && { x: s.x + s.width / 2, y: s.y + s.height / 2 };
    });
    await page.mouse.move(edge.x, edge.y);
    await page.mouse.down();
    await page.mouse.move(edge.x, 214, { steps: 12 });
    await page.mouse.up();
    /** The search of this project, done; its panel is opened if it is not. */
    const summary = page.locator('.kit-projects-search [role="status"]').first();
    const search = async () => {
      if (!(await box.count())) await find.click();
      await box.fill(FIELD);
      await page.keyboard.press('Enter');
      await until('the finds', async () => /match/.test(await summary.textContent()));
    };
    const middle = async (target, dx) => {
      const r = await target.boundingBox();
      return { x: r.x + (dx ?? r.width / 2), y: r.y + r.height / 2 };
    };
    /** Texts of the page as they stand: the film's own letters start from them. */
    const texts = selector =>
      page.evaluate(
        q =>
          [...document.querySelectorAll(q)].map(e => {
            const node = document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode();
            const range = document.createRange();
            range.selectNodeContents(node);
            const box = ({ x, y, width, height }) => ({ x, y, width, height });
            const { fontSize, fontWeight, fontFamily, color } = getComputedStyle(node.parentElement);
            return {
              name: node.textContent,
              text: box(range.getBoundingClientRect()),
              box: box(e.getBoundingClientRect()),
              style: { fontSize, fontWeight, fontFamily, color },
            };
          }),
        selector,
      );
    const menu = async item => {
      await page.locator('[data-project-menu]').click();
      await sleep(250);
      await look(`menu-${item.slice(0, 3)}`);
      await page.getByRole('menuitem', { name: item }).first().click();
    };

    await record({ x: 900, y: 600 }, async ({ cue, glide, click, type, enter }) => {
      const rects = {};
      await box.click();
      await sleep(500);
      await type('find', FIELD, 45);
      await enter('find-enter');
      await until('the finds', async () => /match/.test(await summary.textContent()));
      await sleep(700);
      cue('tab', { name: REPOS[0] });
      await sleep(500);
      for (const name of REPOS.slice(1)) {
        await open(name);
        await search();
        await page.mouse.move(900, 700);
        await sleep(400);
        cue('tab', { name });
        await look(name);
        await sleep(500);
      }

      // ---- one project with all four (cut)
      await open('shop-web');
      await menu('Rename…');
      await sleep(300);
      await page.keyboard.press('Meta+A');
      await page.keyboard.type('Shop');
      await look('rename');
      await page.keyboard.press('Enter');
      await sleep(600);
      for (const name of ['shop-api', 'shop-infra', 'shop-docs']) {
        await menu('Add a folder…');
        await page.locator('[data-project-folder-dialog][data-holders-read]').waitFor();
        await sleep(300);
        await look(`add-${name}`);
        await page.getByRole('button', { name: `Add ${name}`, exact: true }).click();
        await sleep(900);
      }
      // The project opened again, as on another day: its tree, the search empty.
      await open('Shop');
      await page.reload();
      await page.getByRole('tree').first().waitFor({ timeout: 20_000 });
      await sleep(1200);
      if (!(await box.count())) await find.click();
      await sleep(600);
      await page.mouse.move(900, 600);
      await sleep(400);
      rects.roots = await texts('.kit-projects-folder-root-name');
      rects.summary = null;
      cue('tree');
      await look('tree');
      await sleep(1200);
      await box.click();
      await sleep(300);
      await type('all', FIELD, 60);
      await sleep(250);
      cue('all-enter');
      await page.keyboard.press('Enter');
      await until(
        'four repositories',
        async () =>
          (await page.locator('[data-results-folder]').count()) === 4 && /match/.test(await summary.textContent()),
      );
      cue('found');
      await sleep(400);
      rects.found = await texts('.kit-projects-results-folder-name');
      rects.summary = (await texts('.kit-projects-search [role="status"]'))[0];
      await look('found');
      await sleep(2200);

      // ---- a find opens in its own repository
      const hit = page.locator('[data-results-folder]').filter({ hasText: 'shop-infra' }).locator('button').last();
      await glide({ x: 700, y: 640 }, 500);
      cue('scroll');
      for (let i = 0; i < 12; i += 1) {
        await page.mouse.wheel(0, 14);
        await sleep(25);
      }
      await sleep(400);
      rects.hit = await hit.boundingBox();
      await glide(await middle(hit, 150), 700);
      await sleep(300);
      await click('open');
      await sleep(500);
      cue('opened');
      await sleep(1200);
      // The panel folded away: the file at its full height.
      await find.click();
      await sleep(900);
      cue('file');
      await look('opened');
      const editor = await page.locator('iframe.kit-projects-frame').boundingBox();
      rects.editor = editor;
      // «      optional: [coupon_code]», line 8: 7.8 px a character, 20 px a line.
      await glide({ x: editor.x + 51 + 22 * 7.8, y: editor.y + 5 + 7.5 * 20 + LIFT }, 600);
      await click('word', { clickCount: 2 });
      await sleep(400);
      await look('word');
      await type('edit', 'promo_code', 60);
      await sleep(300);
      cue('save');
      await page.keyboard.press('Meta+S');
      await sleep(900);
      await look('saved');

      // ---- and the commit, in that repository
      await glide(await middle(page.locator('#projects-switch-commit')), 600);
      await click('commits');
      const group = page.locator('[data-commit-group]').filter({ hasText: 'shop-infra' });
      await sleep(700);
      if (!(await group.locator('#projects-commit-message').count())) await group.locator('button').first().click();
      await group.locator('#projects-commit-message').waitFor();
      await sleep(600);
      cue('group');
      await look('commit');
      await glide(await middle(group.locator('#projects-commit-message')), 500);
      await click('message');
      await type('say', 'Rename coupon_code to promo_code', 32);
      await sleep(250);
      rects.commit = await group.locator('[data-commit]').boundingBox();
      await glide(await middle(group.locator('[data-commit]')), 450);
      await sleep(250);
      await click('do-commit');
      await group.locator('[data-last="committed"]').waitFor();
      cue('committed');
      await sleep(1600);
      rects.last = await texts('.kit-projects-last-text');
      rects.groups = await texts('.kit-projects-commit-group-head .kit-projects-row-name');
      await look('committed');
      console.log(JSON.stringify(rects.last), JSON.stringify(rects.hit));
      await sleep(2000);
      return { rects };
    });
  },
);
