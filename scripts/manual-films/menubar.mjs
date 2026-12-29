// The companion's menu bar program, played by the stage: the released companion shows no window itself. For «Choose a
// folder…» it asks that program for the system's window, on a connection the program keeps (`folder-window` on
// admin.sock), and takes the folder the person chose there; the program's menu is drawn from the state it asks for
// (`menu-bar`), and a choice in it is a request. This process does those three. What the companion then does, and what the
// page shows, is theirs.
//
// Lines of JSON. Out: { ready } once, { asked } — the window is wanted, { answered } to a request. In: { window: … } — how
// the window ended, { request: … } — one request on a connection of its own, one at a time.
//
// Run in the companion's run/ folder: a socket's path holds 104 bytes, so it is reached by its name.

import { connect } from 'node:net';
import { createInterface } from 'node:readline';

const frame = value => {
  const body = Buffer.from(JSON.stringify(value));
  const head = Buffer.alloc(4);
  head.writeUInt32LE(body.length);
  return Buffer.concat([head, body]);
};
const say = value => process.stdout.write(`${JSON.stringify(value)}\n`);
/** A connection that begins with a request; every answer goes to `hear`. */
const open = (request, hear) => {
  const socket = connect('admin.sock');
  let got = Buffer.alloc(0);
  socket.on('connect', () => socket.write(frame(request)));
  socket.on('data', data => {
    got = Buffer.concat([got, data]);
    while (got.length >= 4 && got.length >= 4 + got.readUInt32LE(0)) {
      const end = 4 + got.readUInt32LE(0);
      const value = JSON.parse(got.subarray(4, end).toString('utf8'));
      got = got.subarray(end);
      hear(value, socket);
    }
  });
  return socket;
};

let first = true;
const kept = open({ command: 'folder-window' }, value => {
  say(first ? { ready: value } : { asked: value });
  first = false;
});
kept.on('error', e => say({ failed: String(e) }));
kept.on('close', () => process.exit(0));

createInterface({ input: process.stdin }).on('line', line => {
  const { window, request } = JSON.parse(line);
  if (window) return kept.write(frame(window));
  let answered = false;
  const answer = value => {
    if (!answered) say({ answered: value });
    answered = true;
  };
  open(request, (value, socket) => {
    answer(value);
    socket.end();
  })
    .on('error', e => answer({ outcome: 'error', message: String(e) }))
    .on('close', () => answer({ outcome: 'error', message: 'no answer' }));
});
process.stdin.on('end', () => kept.end());
