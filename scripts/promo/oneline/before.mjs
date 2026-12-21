// The «before» of the film «Copy as one line»: runs the film's simulation (docs repository: video/one-line/simulate.sh,
// real bash and zsh whose PATH holds stubs only) and keeps what the shells print as screens of styled text, for
// ./composition.js to draw. A small model of a terminal reads the output: text, colours, cursor moves, erasing — what
// these shells send at a prompt. Each scene: the prompt before the paste, the pasted lines before Enter, the end.
// Usage: node scripts/promo/oneline/before.mjs <docs>/video/one-line/simulate.sh <out.json>

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [simulate, out] = process.argv.slice(2);
if (!simulate || !out) throw new Error('usage: before.mjs <simulate.sh> <out.json>');
const COLUMNS = 100;
const SCENES = [
  { id: 'kubectl', shell: 'zsh', paste: 'auto' },
  { id: 'curl', shell: 'bash', paste: 'auto' },
  { id: 'docker', shell: 'zsh', paste: 'plain' },
  { id: 'git', shell: 'zsh', paste: 'plain' },
  { id: 'pipe', shell: 'bash', paste: 'auto' },
];

class Screen {
  rows = [[]];
  x = 0;
  y = 0;
  style = '';
  wrap = false;
  put(ch) {
    if (this.wrap) {
      this.x = 0;
      this.down();
    }
    const row = this.rows[this.y];
    while (row.length < this.x) row.push([' ', '']);
    row[this.x] = [ch, this.style];
    this.wrap = this.x === COLUMNS - 1;
    if (!this.wrap) this.x++;
  }
  /** The cursor within its row and up: a wrap that was due is off. */
  to(x, y = this.y) {
    this.x = Math.max(0, x);
    this.y = Math.max(0, y);
    this.wrap = false;
  }
  down() {
    this.wrap = false;
    this.y++;
    while (this.rows.length <= this.y) this.rows.push([]);
  }
  sgr(codes) {
    const on = new Set(this.style.split(' ').filter(Boolean));
    for (const code of codes.length ? codes : [0]) {
      if (code === 0) on.clear();
      else if (code === 1) on.add('b');
      else if (code === 2) on.add('d');
      else if (code === 7) on.add('r');
      else if (code === 22) {
        on.delete('b');
        on.delete('d');
      } else if (code === 27) on.delete('r');
      else if (code >= 30 && code <= 39) {
        for (const c of [...on]) if (c.startsWith('c')) on.delete(c);
        if (code !== 39) on.add(`c${code - 30}`);
      }
    }
    this.style = [...on].sort().join(' ');
  }
  read(text) {
    const tokens = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[([?>]?)([\d;]*)([A-Za-z])|\x1b[=>]|[\s\S]/gu; // eslint-disable-line no-control-regex
    for (const [token, mark, args, final] of text.matchAll(tokens)) {
      if (final && !mark) {
        const n = args.split(';').filter(Boolean).map(Number);
        const by = n[0] || 1;
        if (final === 'm') this.sgr(n);
        else if (final === 'A') this.to(this.x, this.y - by);
        else if (final === 'B') for (let i = 0; i < by; i++) this.down();
        else if (final === 'C') this.to(this.x + by);
        else if (final === 'D') this.to(this.x - by);
        else if (final === 'K') this.rows[this.y].length = Math.min(this.rows[this.y].length, this.x);
        else if (final === 'J') {
          this.rows[this.y].length = Math.min(this.rows[this.y].length, this.x);
          this.rows.length = this.y + 1;
        } else throw new Error(`a sequence the model does not know: ${JSON.stringify(token)}`);
      } else if (token === '\r') this.to(0);
      else if (token === '\n') this.down();
      else if (token === '\b') this.to(this.x - 1);
      else if (token >= ' ' && !token.startsWith('\x1b')) this.put(token);
    }
  }
  /** The rows as runs of one style: [[text, style], …]. */
  runs() {
    const rows = this.rows.map(row => {
      const runs = [];
      for (const [ch, style] of row)
        if (runs.length && runs.at(-1)[1] === style) runs.at(-1)[0] += ch;
        else runs.push([ch, style]);
      while (runs.length && !runs.at(-1)[1].includes('r') && !runs.at(-1)[0].trim()) runs.pop();
      return runs;
    });
    while (rows.length && !rows.at(-1).length) rows.pop();
    return rows;
  }
}

const record = ({ id, shell, paste }) =>
  new Promise((done, fail) => {
    const chunks = [];
    const args = ['--shell', shell, '--paste', paste, '--no-source', '--no-clear', '--cols', String(COLUMNS), id];
    const child = spawn('bash', [simulate, ...args], { stdio: ['ignore', 'pipe', 'inherit'] });
    const began = Date.now();
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', text => chunks.push({ t: Date.now() - began, text }));
    child.on('exit', code => {
      if (code !== 0) return fail(new Error(`${id}: simulate.sh ended with ${code}`));
      // Three groups of output with the simulation's pauses between them: the prompt, the paste, Enter and its answers.
      const screen = new Screen();
      const states = [];
      let last = chunks[0].t;
      for (const { t, text } of chunks) {
        if (t - last > 500) states.push(screen.runs());
        last = t;
        // What the simulation sends after the shell is gone (the modes put back) draws nothing.
        screen.read(text);
      }
      states.push(screen.runs());
      done({ id, shell, states });
    });
  });

const scenes = await Promise.all(SCENES.map(record));
writeFileSync(out, JSON.stringify({ columns: COLUMNS, scenes }, null, 1));
for (const { id, shell, states } of scenes)
  console.log(
    `== ${id} (${shell}), ${states.length} states\n${states
      .at(-1)
      .map(r => r.map(([s]) => s).join(''))
      .join('\n')}`,
  );
