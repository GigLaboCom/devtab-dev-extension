#!/usr/bin/env node
// The story film's companion (./capture.mjs): the e2e's fake Native Messaging host (../../e2e-projects/fake-host.mjs,
// the scripted companion) with its one project dressed as the film's — the contract's fixture `repo` in `~/fx` becomes
// `ledger-api` in `~/work`, as the demo names it. Only names in what the host sends are changed; frames from Chrome go
// through untouched. Started by Chrome through the wrapper ./capture.mjs writes (DEVTAB_FAKE_HOST_DIR set there).

import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = join(dirname(fileURLToPath(import.meta.url)), '../../e2e-projects/fake-host.mjs');
const NAMES = [
  ['"~/fx/repo"', '"~/work/ledger-api"'],
  ['"~/fx"', '"~/work"'],
  ['"name":"repo"', '"name":"ledger-api"'],
  ['"name":"fx"', '"name":"Work"'],
  ['"locationName":"fx"', '"locationName":"Work"'],
];
const dress = text => NAMES.reduce((t, [from, to]) => t.split(from).join(to), text);

const child = spawn(process.execPath, [HOST, ...process.argv.slice(2)], { stdio: ['pipe', 'pipe', 'inherit'] });
process.stdin.pipe(child.stdin);
let pending = Buffer.alloc(0);
child.stdout.on('data', data => {
  pending = Buffer.concat([pending, data]);
  while (pending.length >= 4) {
    const size = pending.readUInt32LE(0);
    if (pending.length < 4 + size) break;
    const body = Buffer.from(dress(pending.subarray(4, 4 + size).toString('utf8')), 'utf8');
    pending = pending.subarray(4 + size);
    const head = Buffer.alloc(4);
    head.writeUInt32LE(body.length);
    process.stdout.write(Buffer.concat([head, body]));
  }
});
child.on('exit', code => process.stdout.write('', () => process.exit(code ?? 0)));
process.stdin.on('end', () => child.stdin.end());
