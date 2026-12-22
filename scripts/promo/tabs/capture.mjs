// The live take of the film «Forty tabs» (docs repository: video/project-tabs/README.md): forty real tabs of four tasks;
// the page «New project» takes the tabs of one task, and they go into the project's tab group; the same for the other
// three; then an empty window, the project's page and «Reopen» — its tabs are back in their group; then another project,
// and the first group folds. Chrome's own tab strip is not in a page's picture: what Chrome says of its tabs and groups
// (chrome.tabs, chrome.tabGroups) is kept with every step, and the film draws the strip from it.
// The tabs are public documentation pages, loaded from the network once a take.
// Usage: PLAYWRIGHT_BROWSERS_PATH=… node scripts/promo/tabs/capture.mjs <dist> <companion tree> <prepare.sh> <out> <tabs.txt>

/* global document, chrome, getComputedStyle -- page.evaluate callbacks run in the pages */

import { onStage, sleep, until } from '../studio/stage.mjs';
import { readFileSync } from 'node:fs';

const [dist, tree, prepare, out, list] = process.argv.slice(2);
if (!list) throw new Error('usage: capture.mjs <dist> <companion tree> <prepare.sh> <out dir> <tabs.txt>');
const urls = readFileSync(list, 'utf8')
  .split('\n')
  .filter(line => line.startsWith('http'));
const TASKS = [
  { name: 'postgres-17', colour: 'blue', of: /postgresql\.org/ },
  { name: 'http3', colour: 'green', of: /rfc9114|rfc9000|rfc9204|rfc9001|http3|HTTP\/3|QUIC/ },
  { name: 'release-2.4', colour: 'orange', of: /semver|keepachangelog|conventionalcommits|git-scm/ },
  { name: 'k8s-probes', colour: 'purple', of: /kubernetes\.io|wiki\/Kubernetes/ },
];

await onStage(
  {
    dist,
    tree,
    prepare,
    out,
    name: 'tabs',
    granted: ['nativeMessaging', 'tabs', 'tabGroups'],
    storage: {
      'projectTabGroup.keep': true,
      'projectTabGroup.fold': true,
      // «Recently closed» on: `tabs` stays with the extension, so no page of the take asks for it again.
      startSettings: { version: 2, newTab: 'start', parts: { recentlyClosed: true }, order: [] },
    },
  },
  async ({ ctx, page, base, settle, look, record }) => {
    page.setDefaultTimeout(8000);
    await page.goto(`${base}#/projects`);
    await settle();
    await page
      .getByRole('button', { name: /collapse sidebar|hide sidebar|toggle sidebar/i })
      .first()
      .click()
      .catch(() => {});
    await page.evaluate(async all => {
      for (const url of all) await chrome.tabs.create({ url, active: false });
    }, urls);
    const strip = () =>
      page.evaluate(async () => ({
        tabs: (await chrome.tabs.query({ currentWindow: true })).map(t => ({
          id: t.id,
          title: t.title,
          url: (t.url || t.pendingUrl || '').replace(/^chrome-extension:.*/, ''),
          group: t.groupId,
          active: t.active,
        })),
        groups: (await chrome.tabGroups.query({})).map(g => ({
          id: g.id,
          title: g.title,
          color: g.color,
          collapsed: g.collapsed,
        })),
      }));
    await until('the titles', () =>
      page.evaluate(async () =>
        (await chrome.tabs.query({ currentWindow: true })).every(t => t.status === 'complete' && t.title),
      ),
    ).catch(() => console.log('some pages are still loading'));
    const strips = {};
    const keep = async name => {
      strips[name] = await strip();
      const { tabs, groups } = strips[name];
      console.log(name, tabs.length, groups.map(g => `${g.title}:${g.color}:${g.collapsed}`).join(' '));
    };
    const form = async p => {
      await p.goto(`${base}#/projects`);
      await p.getByText('New project', { exact: true }).first().click();
      await p.locator('[data-new-project-form]').waitFor();
      await p.getByText('Tabs I choose', { exact: true }).click();
      const show = p.getByRole('button', { name: 'Show my tabs' });
      await show.or(p.locator('[data-tab-row]').first()).waitFor();
      if (await show.count()) await show.click();
      await p.locator('[data-tab-row]').first().waitFor();
      await sleep(300);
    };
    const swatch = (p, colour) =>
      p.locator('[data-new-project-form]').getByRole('radio', { name: new RegExp(`^${colour}$`, 'i') });
    await form(page);
    await sleep(500);
    await look('form');
    const middle = async (target, dx) => {
      const r = await target.boundingBox();
      return { x: r.x + (dx ?? r.width / 2), y: r.y + r.height / 2 };
    };
    await record({ x: 700, y: 400 }, async ({ cue, glide, click, type }) => {
      const picked = [];
      const rects = {};
      await keep('forty');
      await sleep(800);
      const [first, ...others] = TASKS;
      // ---- the tabs of one task
      const rows = await page.evaluate(() =>
        [...document.querySelectorAll('[data-tab-row]')].map(row => ({
          id: Number(row.getAttribute('data-tab-row')),
          text: row.textContent,
        })),
      );
      for (const row of rows.filter(r => first.of.test(r.text))) {
        const box = page.locator(`[data-tab-row="${row.id}"]`).getByRole('checkbox');
        await box.scrollIntoViewIfNeeded();
        await sleep(120);
        await glide(await middle(box), 200);
        await click('pick');
        picked.push(row.id);
        await sleep(160);
        if (picked.length === 3) await look('picking');
      }
      await sleep(400);
      cue('picked');
      const name = page.locator('[data-new-project-name]');
      await name.scrollIntoViewIfNeeded();
      await name.click({ clickCount: 3 });
      await sleep(200);
      await type('name', first.name, 55);
      await sleep(300);
      await swatch(page, first.colour)
        .click()
        .catch(e => console.log('swatch', e.message.split('\n')[0]));
      await sleep(400);
      cue('named');
      await look('named');
      const create = page.locator('[data-new-project-create]');
      await create.scrollIntoViewIfNeeded();
      await sleep(400);
      cue('ready');
      await look('ready');
      await glide(await middle(create), 500);
      await sleep(200);
      await click('create');
      await until('the group', async () => (await strip()).groups.some(g => g.title === first.name));
      await sleep(900);
      cue('made');
      await look('made');
      rects.title = await page.evaluate(name => {
        const walker = document.createTreeWalker(document.querySelector('main') ?? document.body, 4);
        while (walker.nextNode()) {
          if (walker.currentNode.textContent.trim() !== name) continue;
          const range = document.createRange();
          range.selectNodeContents(walker.currentNode);
          const { x, y, width, height } = range.getBoundingClientRect();
          const { fontSize, fontWeight, lineHeight } = getComputedStyle(walker.currentNode.parentElement);
          if (width) return { x, y, width, height, fontSize, fontWeight, lineHeight };
        }
        return null;
      }, first.name);
      await keep('one');
      await sleep(900);

      // ---- the other three, each from a tab of its own
      const pages = [];
      for (const [i, task] of others.entries()) {
        const p = await ctx.newPage();
        pages.push(p);
        p.setDefaultTimeout(8000);
        await form(p).catch(async error => {
          await p.screenshot({ path: `${out}/look-stuck.png` });
          throw error;
        });
        for (const row of await p.locator('[data-tab-row]').all())
          if (task.of.test(await row.textContent())) await row.getByRole('checkbox').click();
        await p.locator('[data-new-project-name]').fill(task.name);
        await swatch(p, task.colour)
          .click()
          .catch(() => {});
        await p.locator('[data-new-project-create]').click();
        await until('its group', async () => (await strip()).groups.some(g => g.title === task.name));
        await sleep(900);
        await keep(['two', 'three', 'four'][i]);
      }

      // ---- the next morning: an empty window, and the project again
      await page.bringToFront();
      await page.goto(`${base}#/projects`);
      await sleep(500);
      await page.evaluate(async () => {
        const me = await chrome.tabs.getCurrent();
        await chrome.tabs.remove((await chrome.tabs.query({})).filter(t => t.id !== me.id).map(t => t.id));
      });
      await page.evaluate(async () => {
        const me = await chrome.tabs.getCurrent();
        if (me.groupId !== -1) await chrome.tabs.ungroup(me.id);
      });
      await page.reload();
      await sleep(1500);
      await keep('morning');
      cue('morning');
      await look('morning');
      await sleep(700);
      const row = page.getByText(first.name, { exact: true }).first();
      await glide(await middle(row), 600);
      await click('open');
      const reopen = page.getByRole('button', { name: 'Reopen', exact: true });
      await reopen.waitFor();
      await sleep(900);
      cue('opened');
      await look('opened');
      await keep('opened');
      await sleep(400);
      rects.reopen = await reopen.boundingBox();
      await glide(await middle(reopen), 700);
      await sleep(300);
      await click('reopen');
      await until('its tabs', async () => (await strip()).tabs.length === 8);
      await sleep(1500);
      cue('back');
      await look('back');
      await keep('back');
      await sleep(1800);

      // ---- another project: the first group folds
      const other = await ctx.newPage();
      await other.goto(`${base}#/projects`);
      await other.getByText(others[0].name, { exact: true }).first().click();
      await other.getByRole('button', { name: 'Reopen', exact: true }).click();
      await until('the other tabs', async () => (await strip()).tabs.length === 16);
      await sleep(1500);
      await keep('switched');
      return { strips, picked, rects, tasks: TASKS.map(({ name, colour }) => ({ name, colour })) };
    });
  },
);
