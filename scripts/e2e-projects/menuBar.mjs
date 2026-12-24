// The companion's menu bar program as far as «Choose a folder…» needs it, played by the test against a REAL companion
// (./browserProfiles.mjs): one connection on the companion's `admin.sock` that says a window for choosing a folder can be
// shown (`folder-window`), hears each request of a page and answers it as the person would. Nothing shows on the screen:
// the program itself is not started.
//
// Frames as everywhere in the companion: four bytes of the length, then JSON.
import { createConnection } from 'node:net';

const framed = value => {
  const body = Buffer.from(JSON.stringify(value), 'utf8');
  const head = Buffer.alloc(4);
  head.writeUInt32LE(body.length);
  return Buffer.concat([head, body]);
};

/**
 * Connected to the companion's `admin.sock` at `socket` (a short path: the system takes about a hundred bytes); null when
 * this companion knows no such window. `asks` — what it was asked, in order; `answer` — `{ outcome: 'chosen', path }`,
 * `{ outcome: 'cancelled' }`; `close` — the program ended.
 */
export const playedMenuBar = socket =>
  new Promise((resolve, reject) => {
    const asks = [];
    const stream = createConnection(socket);
    let buffer = Buffer.alloc(0);
    let known = false;
    const bar = {
      asks,
      answer: value => void stream.write(framed(value)),
      close: () =>
        new Promise(ended => {
          stream.once('close', ended);
          stream.end();
          stream.destroySoon();
        }),
    };
    stream.on('connect', () => stream.write(framed({ command: 'folder-window' })));
    stream.on('data', piece => {
      buffer = Buffer.concat([buffer, piece]);
      while (buffer.length >= 4 && buffer.length >= 4 + buffer.readUInt32LE(0)) {
        const length = buffer.readUInt32LE(0);
        const frame = JSON.parse(buffer.subarray(4, 4 + length).toString('utf8'));
        buffer = buffer.subarray(4 + length);
        if (known) asks.push(frame);
        else {
          known = frame.outcome === 'ok';
          if (!known) stream.destroy();
          resolve(known ? bar : null);
        }
      }
    });
    stream.on('close', () => resolve(null));
    stream.on('error', reject);
  });
