// The live take of the film «Show in Projects» (docs repository: video/terminal-paths/README.md): the sample project's page
// with its terminal; make prints an error with a path; the same file is dug for in the tree, folder by folder; then the
// path itself is right-clicked → Show in Projects, the tree opens to the row, Enter opens the file; then git status and a
// ⌘-click on a folder. Everything on the screen is real: the extension, the companion, zsh, git, make and clang.
// Usage: PLAYWRIGHT_BROWSERS_PATH=… node scripts/promo/paths/capture.mjs <dist> <companion tree> <prepare.sh> <out>

/* global document, location, NodeFilter, getComputedStyle -- page.evaluate callbacks run in the pages */

import { onStage, sleep, until } from '../studio/stage.mjs';

const [dist, tree, prepare, out] = process.argv.slice(2);
if (!out) throw new Error('usage: capture.mjs <dist> <companion tree> <prepare.sh> <out dir>');

await onStage(
  {
    dist,
    tree,
    prepare,
    out,
    name: 'paths',
    storage: { terminalSettings: { version: 1, fontSize: 15 } },
  },
  async ({ page, base, settle, terminal, look, record }) => {
    await page.goto(`${base}#/projects`);
    await settle();
    await look('list');
    await page.getByText('ledger', { exact: true }).first().click();
    const files = page.getByRole('tree', { name: 'Files' });
    const at = path => files.locator(`[data-path="${path}"]`);
    await at('src').waitFor({ timeout: 20_000 });
    await settle();
    await page
      .getByRole('button', { name: /collapse sidebar|hide sidebar|toggle sidebar/i })
      .first()
      .click()
      .catch(() => {});
    await at('README.md').click();
    await sleep(1500);
    await page
      .locator('.kit-projects-switches')
      .getByRole('button', { name: 'Terminal', exact: true })
      .and(page.locator('[aria-pressed="false"]'))
      .click();
    await sleep(1500);
    await settle();
    await look('panel');
    console.log(
      await page.evaluate(() =>
        [...document.querySelectorAll('[role="separator"]')].map(e => {
          const r = e.getBoundingClientRect();
          return `${e.getAttribute('aria-label')} ${e.getAttribute('aria-orientation')} ${[r.x, r.y, r.width, r.height]}`;
        }),
      ),
      await page.evaluate(() => location.hash),
    );
    // The panel made taller: the terminal is half of the film.
    const edge = await page.evaluate(() => {
      const f = document.querySelector('iframe.kit-projects-terminal-frame').getBoundingClientRect();
      const s = [...document.querySelectorAll('[role="separator"][aria-orientation="horizontal"]')]
        .map(e => e.getBoundingClientRect())
        .filter(r => r.width > 300 && r.y < f.y)
        .at(-1);
      return s && { x: s.x + s.width / 2, y: s.y + s.height / 2 };
    });
    if (edge) {
      await page.mouse.move(edge.x, edge.y);
      await page.mouse.down();
      await page.mouse.move(edge.x, 492, { steps: 12 });
      await page.mouse.up();
      await sleep(800);
    }
    const { lines, last, box, grid, cell, focus, shell } = await terminal();
    await shell();
    await sleep(500);
    await look('ready');
    const prompt = /ledger %$/;
    const middle = async (path, dx = 60) => {
      const r = await at(path).boundingBox();
      return { x: r.x + Math.min(dx, r.width / 2), y: r.y + r.height / 2 };
    };
    const rects = {};
    /** A row and its label's text as it stands: the film's own letters land on it. */
    const keepRow = async path =>
      (rects[path] = await at(path).evaluate(row => {
        const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        const label = row.getAttribute('data-path').split('/').at(-1);
        let node = walk.nextNode();
        while (node && node.textContent.trim() !== label) node = walk.nextNode();
        const range = document.createRange();
        range.selectNodeContents(node);
        const box = ({ x, y, width, height }) => ({ x, y, width, height });
        const { fontSize, fontWeight, fontFamily, color } = getComputedStyle(node.parentElement);
        return {
          row: box(row.getBoundingClientRect()),
          text: box(range.getBoundingClientRect()),
          style: { fontSize, fontWeight, fontFamily, color },
        };
      }));
    const clear = async () => {
      await focus();
      await page.keyboard.type('clear\n');
      await until('an empty screen', async () => (await lines()).filter(Boolean).length === 1);
    };
    await record({ x: box.x + 700, y: box.y + 260 }, async ({ cue, glide, click, type, enter }) => {
      const screens = {};
      const keep = async name => (screens[name] = await lines());
      const find = (rows, text) => {
        const row = rows.findIndex(line => line.includes(text));
        return [rows[row].indexOf(text), row];
      };
      await sleep(600);
      await type('make', 'make', 90);
      await sleep(200);
      await enter('make-enter');
      await until(
        'the error',
        async () => prompt.test(await last()) && (await lines()).some(l => l.includes('error:')),
      );
      cue('error');
      await sleep(1200);
      const rows = await keep('error');
      const [column, row] = find(rows, 'src/billing/invoice/totals.c:13');

      // ---- before: digging
      for (const path of ['src', 'src/billing', 'src/billing/invoice']) {
        await at(path).waitFor();
        await glide(await middle(path), 480);
        await click('dig');
        await sleep(330);
      }
      await at('src/billing/invoice/totals.c').waitFor();
      await look('dug');
      await glide(await middle('src/billing/invoice/due.c', 90), 350);
      await glide(await middle('src/billing/invoice/totals.c', 90), 900);
      cue('dug');
      await sleep(700);
      cue('cut-1');
      await at('src').click();
      await sleep(500);
      await focus();
      await sleep(500);
      cue('cut-1-end');

      // ---- the path itself
      await sleep(300);
      await glide(cell(column + 12, row), 800);
      await sleep(450);
      await click('menu', { button: 'right' });
      await sleep(900);
      await look('menu');
      cue('menu-open');
      // The menu is as tall as the panel: it starts at its top; «Show in Projects» is the third row, of 27 px.
      await glide({ x: cell(column + 12, row).x + 90, y: box.y + 17 + 2 * 27 }, 600);
      await sleep(600);
      await look('item');
      await click('show');
      await until(
        'the row',
        () =>
          page.evaluate(
            () =>
              document.activeElement?.closest?.('.kit-projects-row')?.getAttribute('data-path') ===
              'src/billing/invoice/totals.c',
          ),
        6000,
      );
      cue('shown');
      for (const path of ['src', 'src/billing', 'src/billing/invoice', 'src/billing/invoice/totals.c'])
        await keepRow(path);
      await sleep(400);
      await look('shown');
      await sleep(1300);
      await enter('open');
      await until('the file', () => page.evaluate(() => decodeURIComponent(location.hash).endsWith('totals.c')), 8000);
      cue('opened');
      await sleep(2200);
      await look('opened');

      // ---- a folder
      cue('cut-2');
      await at('src').click();
      await clear();
      await sleep(500);
      cue('cut-2-end');
      await type('status', 'git status', 45);
      await enter('status-enter');
      await until('the status', async () => (await lines()).some(l => l.includes('discounts/')));
      await sleep(900);
      const [c2, r2] = find(await keep('status'), 'src/billing/discounts/');
      await glide(cell(c2 + 11, r2), 700);
      cue('hold');
      await page.keyboard.down('Meta');
      await sleep(900);
      await look('hold');
      await click('folder');
      await page.keyboard.up('Meta');
      await until(
        'the folder',
        () =>
          page.evaluate(
            () =>
              document.activeElement?.closest?.('.kit-projects-row')?.getAttribute('data-path') ===
              'src/billing/discounts',
          ),
        6000,
      );
      cue('folder-shown');
      await keepRow('src/billing/discounts');
      await sleep(500);
      await look('folder');
      await sleep(2000);
      return { grid, frame: box, screens, rects, path: [column, row], folder: [c2, r2] };
    });
  },
);
