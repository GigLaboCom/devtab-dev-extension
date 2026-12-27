#!/usr/bin/env node
// A fake Native Messaging host for the Projects e2e (scripts/e2e-projects.mjs): Chrome starts it in place of the
// companion's relay, it speaks Chrome's frames on stdin / stdout (a 32-bit length in the machine's byte order, then
// UTF-8 JSON) and answers as the companion would — the scripted companion of ./companion.mjs, seeded from the
// contract's vectors (extension/src/projects/api/companion-api-v1/vectors/).
//
// Steered through a folder (DEVTAB_FAKE_HOST_DIR, set by the wrapper the e2e writes):
//   mode.json      read at start: { "mode": "normal" | "empty" | "fresh" | "version" | "not-running", "hostile", "big",
//                  "methods": "all" | "stage3" | "stage6", "confirm", "identity", "contentFlag", "limits",
//                  "openFiles", "disk", "opened", "log", "scratches", "scratchesAtStart", "fetches", "completions",
//                  "symbols", "symbolIndex", "indexing", "terminal": "off" | "watch" | "allow" | false,
//                  "terminalLimits", "terminalPeerKnown", "terminalShell": "echo" | "quiet", "terminalPaths",
//                  "terminalSystemOpen", "terminalSystemBrowser", "terminalImages": { "<text>": { "file": "<path of
//                  a sample>", "place" } } — read again from the disk by every call,
//                  "terminalLost": { "afterMs": n | null } (the time limit of sessions without a view at the start),
//                  "terminalNotify": { "menuBar": true | false }, "marks": false, "renames": false, "groups": false (a
//                  companion before the labels, before the history across renames, before the groups of copies),
//                  "trash": true (a companion with a Trash: `file.delete`), "profiles": { "others": [{ name, projects,
//                  scratches }] } | { "unavailable": true } | false (browser profiles there are already, a record of
//                  them that cannot be read, a companion before them), "folderWindow": true | { "available": false } (a
//                  companion with a window for choosing a folder, ./folderWindow.mjs) }
//                  (./companion.mjs)
//   cmd-<n>.json   commands, taken once by the running host (one with "for": "<origin>" only by the host of that
//                  extension, when two run): { "event": { name, project, data } },
//                  { "addFile": { project, path, text } }, { "changeOnDisk": { project, path, text } },
//                  { "failNext": { method, code, data, stream, hang } }, { "confirm": answer }, { "identity": … },
//                  { "gap": { project, from, to, paths, cause } } (the companion was not running, or with `cause`
//                  "lost-events" it ran and the system did not report some changes: `history.gap`),
//                  { "mark": { project, name, timeMs } } (a label put with `devtab history label`: `history.changed`),
//                  { "call": { method, params } } (a method asked by another page, such as a folder's deletion, which
//                  this page offers nowhere; logged as `called`),
//                  { "addInTerminal": { project, write } } (`devtab add [--write]` run in the project's folder),
//                  { "openFile": { …file, "emit": true|false } } (a file opened from the system; `emit` sends
//                  `open.requested` if the page told `page.activity`), { "changeOpenedOnDisk": { file, text } },
//                  { "replaceOpened": { file } }, { "openedPoint": { file, label, text, content } } (a copy in an
//                  opened file's history), { "expireTokens": true }, { "symbols": [declarations] } (the server's
//                  index from now on, D64), { "indexing": true|false } (the server starts or ends building its index:
//                  `symbols.changed`),
//                  { "terminalPosition": "off" | "watch" | "allow" } (the person moves the terminal's position:
//                  `terminal.changed`, the page's sessions end in `off`), { "terminalRestart": true } (the companion
//                  started again: its sessions are gone and the port is lost; the next host answers `session-gone`),
//                  { "personSession": { title, text } } (a session of `devtab run` with that output),
//                  { "terminalOutput": { session, text } }, { "terminalExit": { session, code } },
//                  { "terminalClock": ms } (the terminal's clock moves on: the companion looks at its sessions without
//                  a view and ends those whose time ran out), { "terminalLostAfter": word } (the person runs
//                  `devtab terminal lost-after <word>`),
//                  { "terminalReveal": notice } (the person clicked a notification `terminal.notify` asked for),
//                  { "terminalTell": true } (`terminal.changed` again with the same state: the page answers with
//                  `terminal.state`, behind everything the companion sent it before — the e2e's barrier),
//                  { "folderWindow": { "available": true|false } | { "choose": end } } (the menu bar that shows the
//                  window for choosing a folder started or closed; the person ended that window),
//                  { "exit": true } (the port is lost without a word),
//                  { "stop": { "forMs": n } } (the companion stops as when its server fails: the relay says
//                  `not-running` and exits, and every host started in the next n ms waits as the relay does — up to
//                  5 s — and says `not-running` again while the companion is down), { "allowPush": true } (the
//                  person ran `devtab push-allow`), { "pushElsewhere": { project, commits } } (someone else pushed
//                  to the remote's branch: what a fetch brings, ./companion.mjs), { "hold": { "method": m } } (the calls of `m` wait unanswered,
//                  in order, until { "release": true } answers them: a state the page is in while it waits for an
//                  answer lasts as long as the check needs to see it; a command holding both runs `hold` first)
//   down-until     written by `stop`: until when the companion is down (ms since the epoch)
//   terminal-position  the terminal's position once it was moved (by the page or a command): a host started later
//                  starts in it, as the companion keeps its position in a file
//   terminal-sessions.json  the terminal's sessions and their kept output, written as the host exits and read by the
//                  host started next: the sessions live in the companion, not in the relay Chrome starts (a lost port
//                  leaves them running), with the time limit of sessions without a view and the terminal's clock. Not written when mode.json changed while the host ran (a new mode starts
//                  afresh); `terminalRestart` leaves none
//   log.jsonl      what happened: start (with the caller's origin), each frame in (type, id, method; the parameters of a
//                  commit, a rollback, a save — a text by its length —, of adding a project, of a push and of
//                  `log.write` — the records the page sent —, of `scratch.write` (a text by its length), `scratch.read`,
//                  `scratch.rename`, `completion.names`, `completion.paths`, `symbols.find` and `symbols.outline`;
//                  `install` of a `hello`), each call held
//                  and released, the parameters of `terminal.open` (its size and where it starts), `terminal.attach`, `terminal.resize`, `terminal.end`,
//                  `terminal.lease` and `terminal.setLostAfter`, each session the time limit ended, the terminal's
//                  acknowledgements and inputs (by their length, never the text), each move of its position (before
//                  and after), each link of the output asked about or opened (`terminal-link`: the method, the action,
//                  an address's scheme, the text's length — never the text), each image read (`terminal-image`: its
//                  id and the answer's length — never the bytes), stdin's end, exit
// Nothing else is read or written; the host never touches the network.
import {
  appendFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCompanion } from './companion.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIR = process.env.DEVTAB_FAKE_HOST_DIR;
if (!DIR) process.exit(2);
const VECTORS = resolve(HERE, '../../extension/src/projects/api/companion-api-v1/vectors');

const log = record =>
  appendFileSync(join(DIR, 'log.jsonl'), `${JSON.stringify({ at: Date.now(), pid: process.pid, ...record })}\n`);
const MODE_FILE = join(DIR, 'mode.json');
/** The mode as this host read it: the sessions are kept for the next host only while it is the same. */
const modeSeen = () =>
  existsSync(MODE_FILE) ? `${statSync(MODE_FILE).mtimeMs}:${readFileSync(MODE_FILE, 'utf8')}` : '';
const modeAtStart = modeSeen();
const options = existsSync(MODE_FILE) ? JSON.parse(readFileSync(MODE_FILE, 'utf8')) : {};
const vectors = Object.fromEntries(
  readdirSync(VECTORS)
    .filter(f => f.endsWith('.json'))
    .map(f => [f, JSON.parse(readFileSync(join(VECTORS, f), 'utf8'))]),
);
const POSITION_FILE = join(DIR, 'terminal-position');
const keptPosition = existsSync(POSITION_FILE) ? readFileSync(POSITION_FILE, 'utf8').trim() : null;
const SESSIONS_FILE = join(DIR, 'terminal-sessions.json');
const keptSessions = existsSync(SESSIONS_FILE) ? JSON.parse(readFileSync(SESSIONS_FILE, 'utf8')) : null;
const companion = createCompanion({
  vectors,
  ...options,
  ...(keptPosition && options.terminal !== false && { terminal: keptPosition }),
  ...(keptSessions && options.terminal !== false && { terminalKept: keptSessions }),
  // Step 22: an image's sample, read from the disk as it is now.
  terminalReadFile: file => new Uint8Array(readFileSync(file)),
  note: record => {
    log(record);
    if (record.event === 'terminal-position') writeFileSync(POSITION_FILE, String(record.after));
  },
});
/** The extension that started this host (Chrome passes its origin), or null. */
const ORIGIN = process.argv.slice(2).find(a => a.startsWith('chrome-extension://')) ?? null;
log({ event: 'start', origin: ORIGIN, options });

/** The companion refused the `hello`: it hangs up, and the relay ends with it. */
let refused = false;
const send = frame => {
  if (frame.type === 'error' && frame.id === null) refused = true;
  const body = Buffer.from(JSON.stringify(frame), 'utf8');
  const head = Buffer.alloc(4);
  head.writeUInt32LE(body.length);
  process.stdout.write(Buffer.concat([head, body]));
  if (frame.type === 'chunk') log({ event: 'out', type: 'chunk', id: frame.id, seq: frame.seq, bytes: body.length });
};
/** The sessions left for the host started next — none when the mode changed meanwhile. */
const keepSessions = () => {
  if (options.terminal !== false && modeSeen() === modeAtStart)
    writeFileSync(SESSIONS_FILE, JSON.stringify(companion.terminal.keep()));
  else rmSync(SESSIONS_FILE, { force: true });
};
const quit = code => {
  keepSessions();
  log({ event: 'exit', code });
  process.stdout.write('', () => process.exit(code));
};

/** Until when the companion is down (`stop`); 0: it is up. */
const downUntil = () =>
  existsSync(join(DIR, 'down-until')) ? Number(readFileSync(join(DIR, 'down-until'), 'utf8')) : 0;
const notRunning = message => send({ type: 'error', id: null, error: { code: 'not-running', message } });
/** The relay's wait for the supervisor's socket after asking launchd to start it. */
const RELAY_WAIT_MS = 5_000;
/** Calls held unanswered (`hold`) until `release`: the method, and the frames in the order they came. */
let holding = null;

let buffer = Buffer.alloc(0);
process.stdin.on('data', data => {
  buffer = Buffer.concat([buffer, data]);
  while (buffer.length >= 4) {
    const length = buffer.readUInt32LE(0);
    if (buffer.length < 4 + length) break;
    let frame;
    try {
      frame = JSON.parse(buffer.subarray(4, 4 + length).toString('utf8'));
    } catch {
      frame = null;
    }
    buffer = buffer.subarray(4 + length);
    // What a commit, a rollback and a save were asked: the e2e checks the selection and the paths sent.
    const asked = [
      'git.commit',
      'git.rollback',
      'file.save',
      'project.requestAdd',
      'file.read',
      'history.restore',
      'history.project',
      'history.file',
      'history.putMark',
      'history.renameMark',
      'history.deleteMark',
      'history.group',
      'file.rename',
      'diff.sides',
      'openFile.claim',
      'openFile.save',
      'openFile.restore',
      'page.activity',
      'git.push',
      'log.write',
      'scratch.write',
      'scratch.read',
      'scratch.rename',
      'profile.choose',
      'profile.setName',
      'profile.setBrowser',
      'profile.addProject',
      'project.chooseFolder',
      'completion.names',
      'completion.paths',
      'symbols.find',
      'symbols.outline',
      'git.log',
      'git.show',
      'git.changes',
      'git.diff',
      'git.blame',
      'git.blockHistory',
      'git.graph.open',
      'git.graph.rows',
      'git.graph.find',
      'git.graph.containing',
      'git.checkout',
      'git.createBranch',
      'git.renameBranch',
      'git.deleteBranch',
      'terminal.open',
      'terminal.attach',
      'terminal.resize',
      'terminal.end',
      'terminal.lease',
      'terminal.setLostAfter',
      // project-folders-tree: which folders a page holds (lazy roots) and searches, in what order.
      'events.subscribe',
      'events.unsubscribe',
      'tree.list',
      'git.status',
      'project.state',
      'search.start',
    ].includes(frame?.method)
      ? { params: { ...frame.params, ...(frame.params?.text !== undefined && { text: frame.params.text.length }) } }
      : {};
    // The installation's number a `hello` said (step O3): the e2e checks it is made once and kept.
    const said = frame?.type === 'hello' ? { install: frame.install ?? null, profile: frame.profile ?? null } : {};
    log({ event: 'in', type: frame?.type, id: frame?.id, method: frame?.method, ...asked, ...said });
    if (holding && frame?.type === 'call' && frame.method === holding.method) {
      holding.frames.push(frame);
      log({ event: 'held', id: frame.id, method: frame.method });
      continue;
    }
    // The companion is down: the relay waits for it, then says so and exits — or finds it back and goes on.
    const down = frame?.type === 'hello' ? downUntil() - Date.now() : 0;
    if (down > 0) {
      setTimeout(
        () => {
          if (downUntil() > Date.now()) {
            log({ event: 'down' });
            notRunning('the companion is not running; run `devtab doctor`');
            quit(1);
          } else void companion.handle(frame, send);
        },
        Math.min(down, RELAY_WAIT_MS),
      );
      continue;
    }
    void companion.handle(frame, send).then(() => {
      // As the relay does: after its last word about the connection it exits.
      if (frame?.type === 'hello' && options.mode !== undefined && ['not-running', 'version'].includes(options.mode))
        quit(1);
      else if (frame?.type === 'hello' && refused) {
        // The extension says `hello` again to another host at once: this one takes no command and keeps no session.
        log({ event: 'exit', code: 1, refused: true });
        process.stdout.write('', () => process.exit(1));
      }
    });
  }
});
process.stdin.on('end', () => {
  log({ event: 'stdin-end' });
  quit(0);
});

// The e2e's commands.
setInterval(() => {
  for (const name of readdirSync(DIR)
    .filter(f => /^cmd-\d+\.json$/.test(f))
    .sort()) {
    const file = join(DIR, name);
    // A command `for` one extension's origin is left to that extension's host: two extensions' hosts may run at once.
    let addressed;
    try {
      addressed = JSON.parse(readFileSync(file, 'utf8')).for;
    } catch {
      continue;
    }
    if (addressed !== undefined && addressed !== ORIGIN) continue;
    try {
      renameSync(file, `${file}.taken-${process.pid}`);
    } catch {
      continue;
    }
    const command = JSON.parse(readFileSync(`${file}.taken-${process.pid}`, 'utf8'));
    log({ event: 'command', command: Object.keys(command) });
    if (command.hold) holding = { method: command.hold.method, frames: [] };
    if (command.addFile) companion.addFile(command.addFile.project, command.addFile.path, command.addFile.text);
    if (command.changeOnDisk)
      companion.changeOnDisk(command.changeOnDisk.project, command.changeOnDisk.path, command.changeOnDisk.text);
    if (command.failNext) {
      const { method, code, data, ...rest } = command.failNext;
      companion.failNext(method, code, data, rest);
    }
    if (command.confirm) companion.setConfirm(command.confirm);
    if ('identity' in command) companion.setIdentity(command.identity);
    if (command.gap) {
      const { project, from, to, paths, cause } = command.gap;
      companion.gap(project, from, to, paths, cause);
    }
    if (command.mark) {
      const { project, ...spec } = command.mark;
      log({ event: 'mark', mark: companion.mark(project, spec) });
    }
    if (command.call)
      companion.call(command.call.method, command.call.params).then(
        result => log({ event: 'called', method: command.call.method, result }),
        error => log({ event: 'called', method: command.call.method, error: { code: error.code } }),
      );
    if (command.addInTerminal) companion.addInTerminal(command.addInTerminal.project, command.addInTerminal.write);
    if (command.openFile) {
      const { emit, ...spec } = command.openFile;
      const { token } = companion.offerFile(spec);
      if (emit)
        log({ event: 'emit', name: 'open.requested', sent: companion.emit('open.requested', null, { token }, send) });
    }
    if (command.changeOpenedOnDisk)
      companion.changeOpenedOnDisk(command.changeOpenedOnDisk.file, command.changeOpenedOnDisk.text);
    if (command.replaceOpened) companion.replaceOpened(command.replaceOpened.file);
    if (command.openedPoint) {
      const { file, ...spec } = command.openedPoint;
      companion.openedPoint(file, spec);
    }
    if (command.expireTokens) companion.expireTokens();
    if (command.symbols) companion.setSymbols(command.symbols);
    if ('indexing' in command) companion.setIndexing(command.indexing);
    if (command.folderWindow) {
      const { available, choose } = command.folderWindow;
      if (available !== undefined) companion.folderWindow.setAvailable(available);
      if (choose) log({ event: 'folder-window', ended: companion.folderWindow.choose(choose) });
    }
    if (command.event) {
      const { name: event, project, data } = command.event;
      log({ event: 'emit', name: event, sent: companion.emit(event, project, data, send) });
    }
    if (command.release && holding) {
      const { frames } = holding;
      holding = null;
      for (const held of frames) {
        log({ event: 'released', id: held.id, method: held.method });
        void companion.handle(held, send);
      }
    }
    if (command.allowPush) companion.allowPush();
    if (command.pushElsewhere) companion.pushElsewhere(command.pushElsewhere.project, command.pushElsewhere.commits);
    if (command.stop) {
      writeFileSync(join(DIR, 'down-until'), String(Date.now() + (command.stop.forMs ?? 0)));
      notRunning('the companion stopped; run `devtab doctor`');
      quit(1);
    }
    if (command.terminalPosition) companion.terminalPosition(command.terminalPosition);
    try {
      if (command.personSession)
        log({ event: 'person-session', session: companion.personSession(command.personSession) });
    } catch (error) {
      log({ event: 'person-session', refused: error.code ?? String(error) });
    }
    if (command.terminalOutput) companion.terminalOutput(command.terminalOutput.session, command.terminalOutput.text);
    if (command.terminalExit) companion.terminalExit(command.terminalExit.session, command.terminalExit.code);
    if (typeof command.terminalClock === 'number') companion.terminalClock(command.terminalClock);
    if (command.terminalLostAfter) companion.terminalLostAfter(command.terminalLostAfter);
    if (command.terminalReveal)
      log({
        event: 'terminal-reveal',
        notice: command.terminalReveal,
        sent: companion.terminalReveal(command.terminalReveal),
      });
    if (command.terminalTell) companion.terminalTell();
    if (command.terminalRestart) {
      companion.terminalRestart();
      quit(1);
    }
    if (command.exit) quit(1);
  }
}, 50);
