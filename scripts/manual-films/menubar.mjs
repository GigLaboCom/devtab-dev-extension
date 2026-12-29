// The menu bar program's part in «Choose a folder…», played by the stage: the released companion shows no window itself —
// it asks its menu bar program for the system's window, on a connection that program keeps (`folder-window` on
// admin.sock), and takes the folder the person chose there. This process keeps that connection, tells the stage of each
// request (a line of JSON on stdout) and gives back what was answered in the drawn window (a line on stdin). What the
// companion then does with the folder, and what the page shows, is theirs.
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

const socket = connect('admin.sock');
let got = Buffer.alloc(0);
let first = true;
socket.on('connect', () => socket.write(frame({ command: 'folder-window' })));
socket.on('data', data => {
  got = Buffer.concat([got, data]);
  while (got.length >= 4 && got.length >= 4 + got.readUInt32LE(0)) {
    const end = 4 + got.readUInt32LE(0);
    const value = JSON.parse(got.subarray(4, end).toString('utf8'));
    got = got.subarray(end);
    say(first ? { ready: value } : { asked: value });
    first = false;
  }
});
socket.on('error', e => say({ failed: String(e) }));
socket.on('close', () => process.exit(0));
createInterface({ input: process.stdin }).on('line', line => socket.write(frame(JSON.parse(line))));
process.stdin.on('end', () => socket.end());
