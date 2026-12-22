// The live take of the film about the right button (docs repository: video/terminal-right-button/README.md): git refuses a
// push and prints the command to run; it is selected, the right button copies it, the right button on the prompt pastes
// it, Enter runs it; then the same with a commit's hash; then the right button elsewhere: the menu. Everything on the
// screen is real: the extension, the companion, zsh and git; `origin` is a bare repository in the same temporary folder.
// Usage: PLAYWRIGHT_BROWSERS_PATH=… node scripts/promo/rightclick/capture.mjs <dist> <companion tree> <prepare.sh> <out>

import { onStage, sleep, until } from '../studio/stage.mjs';

const [dist, tree, prepare, out] = process.argv.slice(2);
if (!out) throw new Error('usage: capture.mjs <dist> <companion tree> <prepare.sh> <out dir>');

await onStage(
  {
    dist,
    tree,
    prepare,
    out,
    name: 'rightclick',
    storage: { terminalSettings: { version: 1, fontSize: 18 } },
  },
  async ({ page, base, settle, terminal, copied, look, record }) => {
    await page.goto(`${base}#/terminal`);
    await settle();
    await page
      .getByRole('button', { name: /sidebar/i })
      .first()
      .click();
    await sleep(700);
    const { lines, last, box, grid, cell, shell } = await terminal();
    await shell();
    await sleep(600);
    await look('0');
    const prompt = /ledger %$/;
    const right = { button: 'right' };
    await record({ x: box.x + 900, y: box.y + 520 }, async ({ cue, glide, click, type, enter }) => {
      const screens = {};
      const keep = async name => (screens[name] = await lines());
      const row = (rows, start) => rows.findIndex(line => line.trimStart().startsWith(start));
      const inputRow = rows => rows.findLastIndex(line => line !== '');
      await sleep(700);
      await type('push', 'git push', 60);
      await sleep(250);
      await enter('push-enter');
      await until('the refusal', async () => (await lines()).some(l => l.includes('--set-upstream')));
      await until('the prompt', async () => prompt.test(await last()));
      cue('refused');
      await sleep(900);
      let rows = await keep('refused');
      const hint = row(rows, 'git push --set-upstream');
      const from = rows[hint].indexOf('git');
      await glide(cell(from, hint, 0.1), 700);
      await sleep(150);
      cue('select');
      await page.mouse.down();
      await glide(cell(rows[hint].length - 1, hint, 0.95), 1000);
      await page.mouse.up();
      cue('selected');
      await sleep(600);
      await click('copy', right);
      await until('the copy', async () => (await copied())?.startsWith('git push --set'), 5000);
      await sleep(700);
      await look('1');
      await glide(cell(40, inputRow(rows)), 650);
      await sleep(250);
      await click('paste', right);
      await until('the paste', async () => (await last()).includes('% git push --set'), 5000);
      cue('pasted');
      await keep('pasted');
      await sleep(900);
      await look('2');
      await enter('run');
      await until('the push', async () => (await lines()).some(l => l.includes('set up to track')));
      cue('pushed');
      await sleep(1600);
      await keep('pushed');
      await look('3');

      // ---- the same with a hash
      await type('clear', 'clear', 25);
      await enter('clear-enter');
      await until('an empty screen', async () => (await lines()).filter(Boolean).length === 1);
      await sleep(300);
      await type('log', 'git log --oneline', 30);
      await enter('log-enter');
      await until('the log', async () => (await lines()).some(l => l.startsWith('b5aea61')));
      await sleep(700);
      rows = await keep('log');
      const hash = row(rows, 'f35fffc');
      await glide(cell(3, hash), 500);
      await sleep(150);
      cue('double', { at: cell(3, hash) });
      await page.mouse.dblclick(cell(3, hash).x, cell(3, hash).y);
      await sleep(500);
      await click('copy2', right);
      await until('the hash', async () => (await copied()) === 'f35fffc', 5000);
      await sleep(400);
      await type('show', 'git show --stat ', 30);
      await glide(cell(48, inputRow(rows)), 500);
      await sleep(150);
      await click('paste2', right);
      await until('the second paste', async () => (await last()).endsWith('--stat f35fffc'), 5000);
      cue('pasted2');
      await keep('pasted2');
      await sleep(600);
      await enter('run2');
      await until('the commit', async () => (await lines()).some(l => l.includes('3 files changed')));
      cue('shown');
      await sleep(1200);
      rows = await keep('shown');
      await look('4');

      // ---- anywhere else: the menu
      await glide(cell(60, row(rows, 'Date:')), 600);
      await sleep(200);
      await click('menu', right);
      await sleep(1500);
      await look('5');
      await page.keyboard.press('Escape');
      await sleep(600);
      return { grid, frame: box, screens };
    });
  },
);
