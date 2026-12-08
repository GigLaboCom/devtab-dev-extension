// The terminal's methods of the scripted companion (./companion.mjs): `terminal.state`, `terminal.setPosition`,
// `terminal.open`, `terminal.attach` (a stream), `terminal.ack`, `terminal.input`, `terminal.resize` and `terminal.end`
// as the contract has them (extension/src/projects/api/companion-api-v1/methods/terminal.*.schema.json): the position
// (`off`, `watch`, `allow`) and what each allows, the peer whose sandboxing the companion cannot tell (refused every
// method but `terminal.state`, which says `peerKnown: false`), the credit of each attachment, the lead, the event
// `terminal.changed` (never the same state twice in a row to one connection — the companion's own), the errors and
// their data. No pseudo-terminal and no program: each session runs a deterministic stand-in of a shell —
//
//   at the start           `$ `
//   printable bytes        echoed as they came (DEL erases one)
//   Enter after `exit`     `\r\n`, then the program exits with 0
//   Enter after `fail`     `\r\nfailed\r\n`, exits with 3
//   Enter after `busy`     `\r\n`, and `busy: true` until Ctrl+C (`^C\r\n$ `)
//   Enter after `flood N`  `\r\n`, N lines `line <i>\r\n` (i from 1; sent within the credit), then `$ `
//   Enter after `size`     `\r\n<rows> <columns>\r\n$ `
//   Enter after `title T`  `\r\n`, `ESC ] 0 ; T BEL` (the session's title becomes T), then `$ `
//   Enter after `signal S` `\r\n`, the signal S of SIGNALS (a program's notification, the shell's marks, a status, a
//                          progress — step 25), then `$ `
//   Enter after `keys`     `\r\nkeys: on\r\n`, then each input as it came, in hex — `keys <n>: <hex>\r\n`, n from 1 —
//                          until an input of `q` alone (`$ `): the bytes a key makes and the replies the terminal gives,
//                          read off the screen (step 19; the log keeps inputs by their length only)
//   Enter after anything   `\r\n$ `
//
// With `shell: 'quiet'` the stand-in says nothing at all — no prompt, no echo, no command — for the e2e of the
// module's workspace, whose panes get a session each and must stay as the module drew them.
//
// The output of a session is kept as the companion keeps it: the last `terminalRingBytes` bytes with their offsets (an
// attachment left behind them gets `skip`), sent in `output` frames of at most `terminalFrameBytes` bytes within the
// attachment's credit (`terminalCreditBytes` ahead of what it acknowledged). What the e2e steers — the position from
// the person's side, a restart, a session of the person (`devtab run`), a program's output and its exit — is what the
// object returns besides `methods`.
//
//   terminalMethods({ error, now, position, peerKnown, limits, shell, projectOf, checkPath, isFolder, changed, note,
//                     kept })
//
// The sessions live in the companion, not in the relay Chrome starts: `keep()` gives them as data (each session's
// record and its kept output) and `kept` starts with them, so a fake host started after another one went (the port
// lost, `exit`) finds the sessions the other left, as the companion's relay does. `restart()` ends them all.
//
// `changed(again)` is called after each change `terminal.changed` tells (the companion sends it to every connection;
// `again`: even when the position and the count stay — a session's views went to none or from none, or the time limit
// changed); `note(record)` gets what the fake host writes to its log: each acknowledgement and each input by its length,
// never the text typed, and each change of the position (before and after) and of the time limit.
//
// Step 21, links in the output: `terminal.resolvePath`, `terminal.openPath` and `terminal.openAddress`. Nothing is read
// from a disk and nothing is started: `paths` — `{ "<text>": { kind: "file" | "folder", place: {project, path} | null,
// image? } }` — are the paths that are there (the text without its `:12`, `:12:5`, `(12)`, `(12,5)`); `openPath` with
// `editor` gives the token of a file waiting to be opened (`offerFile`, the scripted host's open files: a file of a
// project at its line, a file outside them read-only); `reveal` and `system` only answer; `systemOpen: false` is a
// system with no program for the file (`open-unavailable`), `systemBrowser: false` one without a browser to hand an
// address to (`browser-unavailable`). Each call is noted by the length of its text (an address by its scheme too),
// never the text.
//
// Step 22, images from a path: `terminal.readImage`, and an image in `terminal.resolvePath` and `terminal.openPath`.
// `images` — `{ "<text>": { file | bytes, place: {project, path} | null } }` — are paths that are there whose sample's
// bytes say what they are, read again by every call (`readFile(file)`, the caller's: the fake host reads its disk, a
// unit test hands the bytes): PNG, JPEG, GIF, WebP, AVIF, BMP or ICO by their first bytes is an image (`image: true`;
// `openPath` with `editor` keeps it under an id `i_…` and answers `{opened: 'image', image}`; `readImage` gives its
// bytes), HEIC and TIFF are `unsupported-image`, anything else is a file as `paths` has them (an SVG opens as text).
// Larger than `maxTerminalImageBytes` is `too-large`.
//
// Paths with blanks: `terminal.findPath` — the companion's walk made simple, over `paths` (no disk): from each start
// in order, in each view asked (`plain`, `unescaped`, `percent`), the longest stretch from the start past the pointer
// that, its line suffix and trailing punctuation left out, is one of `paths` (as written, from a base, any blank equal
// to any other); the first start with one wins. Offsets in Unicode scalars, as the companion's. `openPath` takes
// `base` (a relative text is looked up under it), and a text with another blank than the path's is the path. `readImage` is noted by the image's id and the answer's length.
//
// Sessions without a view (step 23): a running session of the page with no attachment has its clock — since the last
// view left, or since it opened — and ends by itself (`ended`, as `terminal.end`) once it has had none for the time
// limit (`lostAfterMs`, 24 hours by default, `null`: never; `terminal.setLostAfter` changes it) and at least
// LOST_MIN_AWAKE_MS. The companion looks once a minute; here the look runs when the e2e moves the clock (`advance(ms)`,
// the fake host's `terminalClock`): the sessions' clock is `now` plus what was moved. `terminal.lease` names the
// attachments of one connection (the handler's `conn`) that open pages still hold: one older than LEASE_INTERVAL_MS it
// leaves out is detached (its stream ends with `cancelled`); a connection that leased once and not again for
// LEASE_GRACE_MS loses every attachment at the next look. The lease's time is the real clock (`leaseNow`): moving the
// sessions' clock does not stop the extension's worker from leasing, as it does not in the companion while the machine
// is awake.
//
// Step 25: `terminal.notify` answers `{notice, menuBar}` — `menuBar: 'running'` unless `notify: {menuBar: false}` —
// and `note`s its parameters without the program's words; `reveal(notice)` is the person's click on such a
// notification: `revealed({session, notice})` gets the event `terminal.reveal` to send (false: no such notification).
// `terminal.open` with `shellMarks: true` answers `marks: 'on'` (the stand-in marks nothing itself; `signal` does).

/** The terminal's methods, in the contract's order. */
export const TERMINAL_METHODS = [
  'terminal.state',
  'terminal.setPosition',
  'terminal.open',
  'terminal.attach',
  'terminal.ack',
  'terminal.input',
  'terminal.resize',
  'terminal.end',
  // Step 21: links in the output.
  'terminal.resolvePath',
  'terminal.findPath',
  'terminal.openPath',
  'terminal.openAddress',
  // Step 22: images from a path.
  'terminal.readImage',
  // Sessions without a view (step 23).
  'terminal.lease',
  'terminal.setLostAfter',
  // Step 25.
  'terminal.notify',
];

/** The time limit's words (`terminal.setLostAfter`, `devtab terminal lost-after`) and their milliseconds; null: never. */
export const LOST_AFTER_CHOICES = {
  '15m': 900_000,
  '1h': 3_600_000,
  '8h': 28_800_000,
  '24h': 86_400_000,
  '1w': 604_800_000,
  never: null,
};
/** The companion's default time limit: 24 hours. */
export const LOST_AFTER_DEFAULT_MS = 86_400_000;
/** A session without a view ends only once the companion was awake this long since its last view left. */
export const LOST_MIN_AWAKE_MS = 300_000;
/** How often the extension's worker leases its attachments; one older than this the lease leaves out is detached. */
export const LEASE_INTERVAL_MS = 60_000;
/** A connection that leased once and not again for this long loses every attachment. */
export const LEASE_GRACE_MS = 180_000;

/** The terminal's event. */
export const TERMINAL_EVENTS = ['terminal.changed', 'terminal.reveal'];

/** The terminal's limits as the companion announces them (`welcome.limits`, the overview's §6.6). */
export const TERMINAL_LIMITS = {
  maxTerminalSessions: 20,
  terminalRingBytes: 4_194_304,
  terminalFrameBytes: 65_536,
  terminalCreditBytes: 262_144,
  maxTerminalInputBytes: 65_536,
  maxTerminalColumns: 500,
  maxTerminalRows: 300,
  maxTerminalViewers: 8,
  terminalCallsPerSecond: 2_000,
  // Step 22: the largest image opened from a path.
  maxTerminalImageBytes: 5_242_880,
  // Paths with blanks (`terminal.findPath`).
  maxTerminalPathStarts: 8,
  maxTerminalPathBases: 4,
};

const POSITIONS = ['off', 'watch', 'allow'];
/** Step 25: `terminal.notify`'s kinds, needs and limits (`limits.maxTerminalNotice…`). */
const NOTICE_KINDS = ['waiting', 'finished', 'failed', 'message'];
const NOTICE_NEEDS = ['permission', 'question', 'auth'];
const NOTICE_TITLE_CHARS = 64;
const NOTICE_BODY_CHARS = 240;
const NOTICE_SECONDS_MAX = 604_800;
/** Exited sessions kept for their last screen; the oldest goes beyond it (`dropped`). */
const MAX_EXITED_KEPT = 10;
const TITLE_CHARS = 64;
/** The most lines `flood N` writes. */
const MAX_FLOOD = 1_000_000;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
const ESC = '\u001b';
const BEL = '\u0007';

/** Step 25: what `signal <name>` writes — the sequences a program or a shell sends to want attention. */
export const SIGNALS = {
  osc9: `${ESC}]9;Build finished${BEL}`,
  osc777: `${ESC}]777;notify;Build;All tests passed${BEL}`,
  osc99: `${ESC}]99;i=1:d=0:p=title;Deploy${ESC}\\${ESC}]99;i=1:d=1:p=body;Ready to go${ESC}\\`,
  html: `${ESC}]777;notify;<img src=x onerror=alert(1)>;<b>not bold</b>${BEL}`,
  bel: BEL,
  blocked: `${ESC}]7501;state=blocked:kind=question${BEL}`,
  working: `${ESC}]7501;state=working${BEL}`,
  done: `${ESC}]7501;state=done${BEL}`,
  progress: `${ESC}]9;4;1;40${BEL}`,
  prompt: `${ESC}]133;A${BEL}`,
  command: `${ESC}]133;C${BEL}`,
  finished: `${ESC}]133;D;0${BEL}`,
  failed: `${ESC}]133;D;1${BEL}`,
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** `t_` / `a_` and ten base32 characters, numbered: the order of the names is the order they were made. */
const idOf = (prefix, n) => {
  let text = '';
  for (let i = 0, rest = n; i < 10; i++, rest = Math.floor(rest / 32)) text = ALPHABET[rest % 32] + text;
  return prefix + text;
};

const toBase64 = bytes => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
/** The bytes of base64 text, or null when it is not base64. */
const fromBase64 = text => {
  if (typeof text !== 'string' || text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) return null;
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const schemaError = (error, field) =>
  error('invalid-params', "the parameters do not match the method's schema", { field });

/** Refuses a field the method does not have, a missing one and one of the wrong type. */
const strict = (error, params, fields) => {
  if (typeof params !== 'object' || params === null || Array.isArray(params)) throw schemaError(error, 'params');
  const unknown = Object.keys(params).find(k => !(k in fields));
  if (unknown !== undefined) throw schemaError(error, unknown);
  for (const [field, kind] of Object.entries(fields)) {
    const value = params[field];
    const optional = kind.endsWith('?');
    if (value === undefined || (optional && value === null)) {
      if (optional) continue;
      throw schemaError(error, field);
    }
    const type = kind.replace('?', '');
    const fits =
      type === 'int'
        ? Number.isSafeInteger(value) && value >= 0
        : type === 'object'
          ? typeof value === 'object'
          : typeof value === type;
    if (!fits) throw schemaError(error, field);
  }
};

// ---- step 22: an image by its first bytes (the companion's terminal/image.rs, never the file's name) ------------------

const IMAGE_MIME = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
};
const BMP_HEADER_SIZES = new Set([12, 40, 52, 56, 64, 108, 124]);
const HEIF_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis']);

/** `{ kind }` of an image the page shows; `kind: null` and `unsupported: 'heic' | 'tiff'`, or `kind: null` alone: another file. */
export const sniffSample = bytes => {
  const b = bytes.subarray(0, 64);
  const at = (offset, list) => list.every((v, i) => b[offset + i] === v);
  const ascii = (offset, text) => [...text].every((c, i) => b[offset + i] === c.charCodeAt(0));
  const u16le = offset => (b[offset] ?? 0) | ((b[offset + 1] ?? 0) << 8);
  const u32le = offset => (u16le(offset) | (u16le(offset + 2) << 16)) >>> 0;
  const u32be = offset =>
    (((b[offset] ?? 0) << 24) | ((b[offset + 1] ?? 0) << 16) | ((b[offset + 2] ?? 0) << 8) | (b[offset + 3] ?? 0)) >>>
    0;
  if (b.length >= 6 && (at(0, [0, 0, 1, 0]) || at(0, [0, 0, 2, 0])) && u16le(4) > 0) return { kind: 'ico' };
  if (ascii(0, 'BM') && BMP_HEADER_SIZES.has(u32le(14))) return { kind: 'bmp' };
  if (ascii(0, 'GIF87a') || ascii(0, 'GIF89a')) return { kind: 'gif' };
  if (ascii(0, 'RIFF') && ascii(8, 'WEBPVP')) return { kind: 'webp' };
  if (at(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { kind: 'png' };
  if (at(0, [0xff, 0xd8, 0xff])) return { kind: 'jpeg' };
  if (ascii(4, 'ftyp') && b.length >= 16) {
    const size = Math.min(u32be(0), b.length);
    const brand = offset => String.fromCharCode(...b.subarray(offset, offset + 4));
    const brands = [brand(8)];
    for (let offset = 16; offset + 4 <= size; offset += 4) brands.push(brand(offset));
    const avif = brands.some(x => x === 'avif' || x === 'avis');
    if (brands[0] === 'avif' || brands[0] === 'avis') return { kind: 'avif' };
    if ((brands[0] === 'mif1' || brands[0] === 'msf1') && avif) return { kind: 'avif' };
    if (HEIF_BRANDS.has(brands[0]) || brands[0] === 'mif1' || brands[0] === 'msf1')
      return { kind: null, unsupported: 'heic' };
  }
  if (at(0, [0x49, 0x49, 0x2a, 0x00]) || at(0, [0x4d, 0x4d, 0x00, 0x2a])) return { kind: null, unsupported: 'tiff' };
  return { kind: null };
};

/** The word of a time limit in milliseconds (null: never). */
const lostWord = ms => Object.keys(LOST_AFTER_CHOICES).find(word => LOST_AFTER_CHOICES[word] === ms) ?? String(ms);

export const terminalMethods = ({
  error,
  now = Date.now,
  position: startPosition = 'allow',
  peerKnown = true,
  limits = TERMINAL_LIMITS,
  shell = 'echo',
  projectOf = () => {
    throw error('not-found', 'no such project');
  },
  checkPath = () => undefined,
  isFolder = () => true,
  changed = () => undefined,
  note = () => undefined,
  kept = null,
  // Step 21: links in the output.
  paths = {},
  systemOpen = true,
  systemBrowser = true,
  offerFile = null,
  // Step 22: images from a path.
  images = {},
  readFile = () => {
    throw error('not-found', 'this companion reads no files');
  },
  lostAfterMs: startLostAfter = LOST_AFTER_DEFAULT_MS,
  leaseNow = Date.now,
  notify = { menuBar: true },
  revealed = () => undefined,
}) => {
  const limit = name => limits[name] ?? TERMINAL_LIMITS[name];
  /** What the e2e moved the sessions' clock by (`advance`); a host after another goes on from its clock. */
  let moved = kept?.movedMs ?? 0;
  const clock = () => now() + moved;
  // The companion keeps its time limit in a file (terminal-lost.json): a host after another one has the other's.
  let lostAfterMs = kept && kept.lostAfterMs !== undefined ? kept.lostAfterMs : startLostAfter;
  /** Each connection that leased: when it did last, by the real clock. */
  const leased = new Map();
  let position = startPosition;
  /** Step 25: the notifications asked for, by id: their session. */
  const notices = new Map();
  let noticesMade = 0;
  let positionSinceMs = 0;
  /** Sessions by id, in the order they started. */
  const sessions = new Map();
  /** Attachments by id. */
  const attachments = new Map();
  let made = 0;

  const visible = () => position !== 'off' && peerKnown;
  const running = () => [...sessions.values()].filter(s => s.state === 'running');
  /** What `terminal.changed` says to a connection now. */
  const told = () => ({ position, sessions: visible() ? running().length : 0 });

  /** The scope's checks the companion's dispatcher makes before a method's handler. */
  const admit = scope => {
    if (!peerKnown)
      throw error(
        'terminal-unsafe-peer',
        'the companion cannot tell that this caller is not sandboxed, so no terminal method is open to it',
      );
    if (scope === 'watch' && position === 'off')
      throw error('terminal-not-allowed', "the terminal's position is `off`; this needs `watch` or `allow`", {
        position,
        needs: 'watch',
      });
    if (scope === 'input' && position !== 'allow')
      throw error('terminal-not-allowed', `the terminal's position is \`${position}\`; this needs \`allow\``, {
        position,
        needs: 'allow',
      });
  };

  const sessionOf = id => {
    const session = sessions.get(id);
    if (!session) throw error('session-gone', 'the session is no longer there', { session: id });
    return session;
  };
  const attachmentOf = id => {
    const attachment = attachments.get(id);
    if (!attachment) throw error('session-gone', 'the attachment is no longer there', { attachment: id });
    return attachment;
  };
  const readOnly = session => {
    if (session.origin === 'person')
      throw error('session-read-only', 'the session runs in a terminal with devtab run', { session: session.id });
  };
  const size = (columns, rows) => {
    if (columns < 2 || columns > limit('maxTerminalColumns')) throw schemaError(error, 'columns');
    if (rows < 1 || rows > limit('maxTerminalRows')) throw schemaError(error, 'rows');
  };

  // ---- output and the attachments -----------------------------------------------------------------------------------

  /** The bytes `from` … `from + length` of a session's kept output. */
  const read = (session, from, length) => {
    const bytes = new Uint8Array(length);
    let filled = 0;
    for (const chunk of session.chunks) {
      const chunkEnd = chunk.offset + chunk.bytes.length;
      if (chunkEnd <= from || filled === length) continue;
      const at = Math.max(from + filled - chunk.offset, 0);
      const piece = chunk.bytes.subarray(at, Math.min(chunk.bytes.length, at + length - filled));
      bytes.set(piece, filled);
      filled += piece.length;
    }
    return bytes;
  };

  /** Sends an attachment what it may have; ends its stream once a session that ended has nothing more for it. */
  const pump = a => {
    const s = a.session;
    if (a.sent < s.start) {
      // What it was to get next fell out of the kept output: it goes on from the oldest kept byte.
      a.acked += s.start - a.sent;
      a.sent = s.start;
      a.part({ kind: 'skip', to: s.start });
    }
    while (a.sent < s.end) {
      const room = limit('terminalCreditBytes') - (a.sent - a.acked);
      if (room <= 0) return;
      const n = Math.min(s.end - a.sent, limit('terminalFrameBytes'), room);
      a.part({ kind: 'output', offset: a.sent, data: toBase64(read(s, a.sent, n)) });
      a.sent += n;
    }
    if (a.ending) finish(a, a.ending);
  };

  const finish = (a, end) => {
    if (!attachments.delete(a.id)) return;
    a.session.attachments.delete(a);
    leadGoes(a);
    a.resolve(end);
  };

  /** An attachment let go while its session runs (a cancel, a lease): the last view gone starts the session's clock. */
  const letGo = a => {
    if (!attachments.delete(a.id)) return false;
    a.session.attachments.delete(a);
    leadGoes(a);
    viewsGone(a.session);
    return true;
  };

  /** Whether a session has a clock: a running session of the page. */
  const clocked = session => session.origin === 'page' && session.state === 'running';

  const viewsGone = session => {
    if (session.attachments.size > 0 || !clocked(session) || session.withoutViewSince !== null) return;
    session.withoutViewSince = clock();
    changed(true);
  };

  /** When a session without a view ends by the time limit, at the earliest; null: it does not. */
  const endsAt = session =>
    session.withoutViewSince === null || lostAfterMs === null || !clocked(session)
      ? null
      : session.withoutViewSince + Math.max(lostAfterMs, LOST_MIN_AWAKE_MS);

  /** The lead detached: the oldest attachment left takes it. */
  const leadGoes = a => {
    if (!a.lead) return;
    const next = [...a.session.attachments][0];
    if (next && !next.lead) {
      next.lead = true;
      next.part({ kind: 'lead', lead: true });
    }
  };

  const write = (session, text) => {
    const bytes = typeof text === 'string' ? encoder.encode(text) : text;
    if (!bytes.length) return;
    session.chunks.push({ offset: session.end, bytes });
    session.end += bytes.length;
    // Only the last `terminalRingBytes` are kept.
    const keep = limit('terminalRingBytes');
    if (session.end - session.start > keep) {
      session.start = session.end - keep;
      while (session.chunks.length && session.chunks[0].offset + session.chunks[0].bytes.length <= session.start)
        session.chunks.shift();
    }
    for (const a of [...session.attachments]) pump(a);
  };

  /** A session's program ended (`exited`), or the companion ended the session (`ended`, `position`, `dropped`). */
  const stop = (session, reason, code = null) => {
    const wasRunning = session.state === 'running';
    session.state = 'exited';
    session.code = code;
    session.busy = false;
    session.withoutViewSince = null;
    for (const a of [...session.attachments]) {
      if (reason === 'exited') {
        // The rest of its output first, within the credit, then the end.
        a.ending = { reason, code };
        pump(a);
      } else finish(a, { reason, code });
    }
    // Exited sessions are kept for their last screen, the oldest beyond MAX_EXITED_KEPT goes.
    const exited = [...sessions.values()].filter(s => s.state === 'exited');
    for (const old of exited.slice(0, Math.max(0, exited.length - MAX_EXITED_KEPT))) drop(old);
    return wasRunning;
  };

  const drop = session => {
    for (const a of [...session.attachments]) finish(a, { reason: 'dropped', code: session.code });
    sessions.delete(session.id);
  };

  // ---- the stand-in of a shell ----------------------------------------------------------------------------------------

  /** What the shell does with a line ended by Enter: its output, and the exit code when it exits. */
  const command = (session, line) => {
    if (line === 'exit') return { out: '\r\n', exit: 0 };
    if (line === 'fail') return { out: '\r\nfailed\r\n', exit: 3 };
    if (line === 'busy') {
      session.busy = true;
      return { out: '\r\n' };
    }
    const flood = /^flood (\d{1,7})$/.exec(line);
    if (flood) {
      const lines = Math.min(Number(flood[1]), MAX_FLOOD);
      const out = ['\r\n'];
      for (let i = 1; i <= lines; i++) out.push(`line ${i}\r\n`);
      out.push('$ ');
      return { out: out.join('') };
    }
    if (line === 'size') return { out: `\r\n${session.rows} ${session.columns}\r\n$ ` };
    if (line === 'keys') {
      session.keys = 0;
      return { out: '\r\nkeys: on\r\n' };
    }
    const signal = /^signal (\w+)$/.exec(line);
    if (signal && Object.hasOwn(SIGNALS, signal[1])) return { out: `\r\n${SIGNALS[signal[1]]}$ ` };
    const title = /^title (.+)$/.exec(line);
    if (title) {
      session.title = title[1].slice(0, TITLE_CHARS);
      return { out: `\r\n${ESC}]0;${title[1]}${BEL}$ ` };
    }
    return { out: '\r\n$ ' };
  };

  /** The bytes typed into a session: one write of everything they make, then the exit if one came. */
  const type = (session, bytes) => {
    if (shell === 'quiet') return;
    if (Number.isInteger(session.keys)) {
      const quit = bytes.length === 1 && bytes[0] === 0x71;
      if (quit) session.keys = null;
      else session.keys += 1;
      const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      write(session, encoder.encode(quit ? '$ ' : `keys ${session.keys}: ${hex}\r\n`));
      return;
    }
    const out = [];
    let exit = null;
    for (const b of bytes) {
      if (session.busy) {
        if (b === 3) {
          session.busy = false;
          out.push(encoder.encode('^C\r\n$ '));
        }
        continue;
      }
      if (b === 13) {
        const line = decoder.decode(new Uint8Array(session.line));
        session.line = [];
        const done = command(session, line);
        out.push(encoder.encode(done.out));
        if (done.exit !== undefined) {
          exit = done.exit;
          break;
        }
      } else if (b === 3) {
        session.line = [];
        out.push(encoder.encode('^C\r\n$ '));
      } else if (b === 0x7f) {
        if (session.line.length) {
          session.line.pop();
          out.push(encoder.encode('\b \b'));
        }
      } else if (b >= 0x20) {
        session.line.push(b);
        out.push(Uint8Array.of(b));
      }
    }
    const all = new Uint8Array(out.reduce((n, piece) => n + piece.length, 0));
    out.reduce((at, piece) => (all.set(piece, at), at + piece.length), 0);
    write(session, all);
    if (exit !== null && stop(session, 'exited', exit)) changed();
  };

  // The sessions a host before this one left (`keep()`), with their kept output.
  if (kept && Array.isArray(kept.sessions)) {
    made = Number.isSafeInteger(kept.made) ? kept.made : 0;
    for (const k of kept.sessions) {
      const bytes = fromBase64(k.data) ?? new Uint8Array();
      sessions.set(k.id, {
        id: k.id,
        origin: k.origin,
        state: k.state,
        code: k.code,
        title: k.title,
        columns: k.columns,
        rows: k.rows,
        startedMs: k.startedMs,
        busy: k.busy,
        chunks: bytes.length ? [{ offset: k.start, bytes }] : [],
        start: k.start,
        end: k.start + bytes.length,
        line: k.line,
        withoutViewSince: k.withoutViewSince ?? null,
        attachments: new Set(),
      });
    }
  }

  const newSession = (origin, title, columns, rows) => {
    const session = {
      id: idOf('t_', ++made),
      origin,
      state: 'running',
      code: null,
      title,
      columns,
      rows,
      startedMs: clock(),
      busy: false,
      chunks: [],
      start: 0,
      end: 0,
      line: [],
      // `keys`: the inputs shown so far while the shell shows them (null: it does not).
      keys: null,
      // A session of the page opens without a view: its clock runs until one attaches.
      withoutViewSince: origin === 'page' ? clock() : null,
      attachments: new Set(),
    };
    sessions.set(session.id, session);
    return session;
  };

  const summary = s => ({
    busy: s.busy,
    code: s.code,
    columns: s.columns,
    end: s.end,
    origin: s.origin,
    rows: s.rows,
    session: s.id,
    startedMs: s.startedMs,
    state: s.state,
    title: s.title,
    viewers: s.attachments.size,
    withoutViewSinceMs: clocked(s) ? s.withoutViewSince : null,
    endsAtMs: endsAt(s),
  });

  /** Moves the position, as `devtab terminal`, the menu bar or the page does: what each position ends or changes. */
  const setPosition = (next, via) => {
    const before = position;
    if (before === next) return { changed: false, ended: 0 };
    position = next;
    positionSinceMs = clock();
    let ended = 0;
    if (next === 'off') {
      // The page's sessions end, the person's mirrors close; every stream ends with `position`; nothing is kept.
      for (const session of [...sessions.values()]) {
        if (session.origin === 'page' && session.state === 'running') ended++;
        for (const a of [...session.attachments]) finish(a, { reason: 'position', code: null });
        sessions.delete(session.id);
      }
    } else {
      const input = next === 'allow';
      for (const a of attachments.values())
        if (a.session.origin === 'page' && a.input !== input) {
          a.input = input;
          a.part({ kind: 'input', input });
        }
    }
    note({ event: 'terminal-position', before, after: next, via, ended });
    changed();
    return { changed: true, ended };
  };

  // ---- step 21: links in the output ---------------------------------------------------------------------------------

  function linkMethods() {
    const MAX_PATH_CHARS = 1_024;
    const MAX_ADDRESS_CHARS = 2_048;
    // eslint-disable-next-line no-control-regex
    const CONTROL = /[\u0000-\u001f\u007f]/;
    const textOf = params => {
      const text = params.text;
      if (text.length === 0 || text.length > MAX_PATH_CHARS || CONTROL.test(text)) throw schemaError(error, 'text');
      return text;
    };
    /** Any blank is any other (U+202F of a macOS screenshot's name is a space on the screen). */
    const blanks = text => text.replace(/\s/gu, ' ');
    const byBlanks = new Map(Object.keys(linkPaths).map(key => [blanks(key), key]));
    /** The key of `paths` a path's text names (from `folder` when relative), or undefined. */
    const keyOf = (text, folder = null) => {
      const full = folder !== null && !/^[/~]/.test(text) ? `${folder.replace(/\/$/, '')}/${text}` : text;
      return linkPaths[full] ? full : byBlanks.get(blanks(full));
    };
    /** The path the text names, its line and column (from 1), or null when it is not one of `paths`. */
    const pathOf = (text, folder = null) => {
      const suffix = /^(.+?)(?::(\d+)(?::(\d+))?|\((\d+)(?:,\s*(\d+))?\))$/.exec(text);
      const number = value => (value === undefined || Number(value) === 0 ? null : Number(value));
      const withSuffix = suffix && keyOf(suffix[1], folder);
      if (withSuffix)
        return {
          ...linkPaths[withSuffix],
          base: withSuffix,
          line: number(suffix[2] ?? suffix[4]),
          column: number(suffix[3] ?? suffix[5]),
        };
      const key = keyOf(text, folder);
      return key ? { ...linkPaths[key], base: key, line: null, column: null } : null;
    };
    const START_KINDS = ['root', 'quoted', 'line', 'word', 'style'];
    const VIEWS = ['plain', 'unescaped', 'percent'];
    /** A view of the text's scalars: its characters and, for each, its index in the text (one more: the length). */
    const viewOf = (chars, kind) => {
      const out = [];
      const from = [];
      for (let i = 0; i < chars.length; i++) {
        // `\ ` and the shell's other escapes: the character kept, its backslash dropped.
        if (kind === 'unescaped' && chars[i] === '\\' && /^[\s()'"&;$`!*?[\]{}<>|#\\]$/u.test(chars[i + 1] ?? '')) {
          from.push(i);
          out.push(chars[i + 1]);
          i++;
          continue;
        }
        if (
          kind === 'percent' &&
          chars[i] === '%' &&
          /^[0-9A-Fa-f]{2}$/.test((chars[i + 1] ?? '') + (chars[i + 2] ?? ''))
        ) {
          // ASCII only here: enough for `%20`.
          from.push(i);
          out.push(String.fromCharCode(parseInt(chars[i + 1] + chars[i + 2], 16)));
          i += 2;
          continue;
        }
        from.push(i);
        out.push(chars[i]);
      }
      from.push(chars.length);
      return { chars: out, from };
    };
    const SUFFIX = /^(?::(\d+)(?::(\d+))?|\((\d+)(?:,\s*(\d+))?\))/;
    const TRAILING = /[.,;:!?'")\]}]+$/;
    return {
      'terminal.resolvePath': params => {
        admit('input');
        strict(error, params, { session: 'string', text: 'string' });
        const text = textOf(params);
        sessionOf(params.session);
        note({ event: 'terminal-link', method: 'terminal.resolvePath', length: text.length });
        const found = pathOf(text);
        if (!found) return { found: false, reason: 'missing' };
        return {
          found: true,
          kind: found.kind,
          line: found.line,
          column: found.column,
          place: found.place ?? null,
          ...(found.kind === 'file' && isImage(found) && { image: true }),
        };
      },
      'terminal.findPath': params => {
        admit('input');
        strict(error, params, {
          session: 'string',
          text: 'string',
          hover: 'int',
          starts: 'object',
          bases: 'object?',
          views: 'object',
        });
        const text = textOf(params);
        const chars = Array.from(text);
        const { hover } = params;
        if (hover >= chars.length || /\s/u.test(chars[hover])) throw schemaError(error, 'hover');
        const starts = params.starts;
        if (
          !Array.isArray(starts) ||
          starts.length === 0 ||
          starts.length > limit('maxTerminalPathStarts') ||
          starts.some(s => !Number.isSafeInteger(s?.at) || s.at > hover || !START_KINDS.includes(s.kind))
        )
          throw schemaError(error, 'starts');
        const bases = params.bases ?? [];
        if (
          !Array.isArray(bases) ||
          bases.length > limit('maxTerminalPathBases') ||
          bases.some(b => typeof b !== 'string')
        )
          throw schemaError(error, 'bases');
        const views = params.views;
        if (!Array.isArray(views) || views.length === 0 || views.some(v => !VIEWS.includes(v)))
          throw schemaError(error, 'views');
        sessionOf(params.session);
        note({ event: 'terminal-link', method: 'terminal.findPath', length: chars.length, starts: starts.length });
        for (const start of starts) {
          for (const kind of views) {
            const view = viewOf(chars, kind);
            const at = view.from.indexOf(start.at);
            const under = view.from.findIndex((index, i) => index <= hover && hover < view.from[i + 1]);
            if (at < 0 || under < 0) continue;
            // The longest stretch first: from the end of the view back to the pointer.
            for (let end = view.chars.length; end > under; end--) {
              let piece = view.chars.slice(at, end).join('');
              const trimmed = piece.replace(TRAILING, '');
              const cut = Array.from(piece).length - Array.from(trimmed).length;
              if (cut > 0 && end - cut <= under) continue;
              piece = trimmed;
              const pathEnd = end - cut;
              const folders = start.kind === 'root' ? [null] : [null, ...bases];
              for (const [place, folder] of folders.entries()) {
                const key = keyOf(kind === 'percent' ? piece.replace(/^file:\/\//, '') : piece, folder);
                if (!key) continue;
                const found = linkPaths[key];
                const suffix = SUFFIX.exec(view.chars.slice(pathEnd).join(''));
                const number = value => (value === undefined ? null : Number(value));
                return {
                  found: true,
                  start: view.from[at],
                  end: view.from[pathEnd],
                  kind: found.kind,
                  line: suffix ? number(suffix[1] ?? suffix[3]) : null,
                  column: suffix ? number(suffix[2] ?? suffix[4]) : null,
                  place: found.place ?? null,
                  base: folder === null ? null : place - 1,
                  view: kind,
                  ...(found.kind === 'file' && isImage(found) && { image: true }),
                };
              }
            }
          }
        }
        return { found: false, reason: 'missing' };
      },
      'terminal.openPath': params => {
        admit('input');
        strict(error, params, { session: 'string', text: 'string', action: 'string', base: 'string?' });
        if (!['editor', 'reveal', 'system'].includes(params.action)) throw schemaError(error, 'action');
        const text = textOf(params);
        sessionOf(params.session);
        note({ event: 'terminal-link', method: 'terminal.openPath', action: params.action, length: text.length });
        const found = pathOf(text, params.base ?? null);
        if (!found) throw error('not-found', 'the path is not there');
        // A folder is shown in the file manager whatever was asked.
        if (found.kind === 'folder' || params.action === 'reveal') return { opened: 'reveal' };
        if (params.action === 'system') {
          if (!systemOpen)
            throw error('open-unavailable', 'no program of the system opens this file', { reason: 'no-association' });
          return { opened: 'system' };
        }
        const image = openImage(found);
        if (image) return image;
        if (!offerFile) throw error('not-found', 'this companion opens no files');
        const at = {
          ...(found.line !== null && { line: found.line - 1 }),
          ...(found.column !== null && { column: found.column - 1 }),
        };
        const name = found.base.split('/').pop() || found.base;
        const { token } = found.place
          ? offerFile({ project: found.place.project, path: found.place.path, ...at })
          : offerFile({
              name,
              displayPath: found.base,
              mode: 'read',
              reason: 'requested',
              via: 'terminal-page',
              ...at,
            });
        return { opened: 'editor', token };
      },
      'terminal.openAddress': params => {
        admit('watch');
        strict(error, params, { url: 'string' });
        const url = params.url;
        const scheme = /^([a-z]+):\/\/[^/\s]/i.exec(url)?.[1]?.toLowerCase();
        if (
          url.length > MAX_ADDRESS_CHARS ||
          /\s/.test(url) ||
          CONTROL.test(url) ||
          !['http', 'https'].includes(scheme)
        )
          throw schemaError(error, 'url');
        note({ event: 'terminal-link', method: 'terminal.openAddress', scheme, length: url.length });
        if (!systemBrowser)
          throw error('browser-unavailable', 'no browser of the system to hand it to', { reason: 'no-opener' });
        return { opened: true };
      },
    };
  }

  // ---- step 22: images from a path ----------------------------------------------------------------------------------

  /** The paths of the links: `paths`, and each image as a file of its place (its bytes say the rest). */
  const linkPaths = {
    ...paths,
    ...Object.fromEntries(
      Object.entries(images).map(([text, sample]) => [text, { kind: 'file', place: sample.place ?? null, sample }]),
    ),
  };
  const IMAGE_ID = /^i_[a-z2-7]{10}$/;
  const MAX_OPEN_IMAGES = 64;
  /** The images opened, by id (the oldest first), and the id of each image's text. */
  const openImages = new Map();
  const imageIds = new Map();
  let imagesMade = 0;
  /** A sample's bytes now, or null when it is gone. */
  const sampleBytes = sample => {
    try {
      return sample.bytes ? Uint8Array.from(sample.bytes) : new Uint8Array(readFile(sample.file));
    } catch {
      return null;
    }
  };
  /** Whether a path the links found is an image now (a sample's bytes, or the flag of `paths`). */
  function isImage(found) {
    if (!found.sample) return !!found.image;
    const bytes = sampleBytes(found.sample);
    return !!bytes && sniffSample(bytes).kind !== null;
  }
  const unsupported = format =>
    error(
      'unsupported-image',
      format === 'other'
        ? 'the file is no longer an image the page shows'
        : `Chrome does not show ${format.toUpperCase()} images`,
      { format },
    );
  const tooLarge = size =>
    error('too-large', 'the file is larger than the companion shows', {
      size,
      limit: limit('maxTerminalImageBytes'),
    });
  /** `openPath` with `editor` on an image: its id; null for a file that is not one (it opens as `paths` has it). */
  function openImage(found) {
    if (!found.sample) return null;
    const bytes = sampleBytes(found.sample);
    if (!bytes) throw error('not-found', 'the path is not there');
    const sniffed = sniffSample(bytes);
    if (sniffed.unsupported) throw unsupported(sniffed.unsupported);
    if (!sniffed.kind) return null;
    if (bytes.length > limit('maxTerminalImageBytes')) throw tooLarge(bytes.length);
    let id = imageIds.get(found.base);
    if (!id || !openImages.has(id)) {
      id = idOf('i_', ++imagesMade);
      imageIds.set(found.base, id);
    } else openImages.delete(id);
    openImages.set(id, { base: found.base, sample: found.sample });
    for (const oldest of openImages.keys()) {
      if (openImages.size <= MAX_OPEN_IMAGES) break;
      openImages.delete(oldest);
    }
    return { opened: 'image', image: id };
  }
  const imageMethods = () => ({
    'terminal.readImage': params => {
      admit('input');
      strict(error, params, { image: 'string' });
      if (!IMAGE_ID.test(params.image))
        throw error('invalid-params', 'image is i_ and 10 base32 characters, as terminal.openPath gives it', {
          field: 'image',
        });
      const open = openImages.get(params.image);
      if (!open) throw error('not-found', 'no such image for this page: open it again from the terminal');
      const bytes = sampleBytes(open.sample);
      if (!bytes) throw error('not-found', 'no such file or folder');
      if (bytes.length > limit('maxTerminalImageBytes')) throw tooLarge(bytes.length);
      const sniffed = sniffSample(bytes);
      if (!sniffed.kind) throw unsupported(sniffed.unsupported ?? 'other');
      const data = toBase64(bytes);
      note({ event: 'terminal-image', method: 'terminal.readImage', image: params.image, length: data.length });
      return {
        name: open.base.split('/').pop() || open.base,
        type: IMAGE_MIME[sniffed.kind],
        size: bytes.length,
        mtimeMs: now(),
        place: open.sample.place ?? null,
        data,
      };
    },
  });

  const methods = {
    'terminal.state': params => {
      strict(error, params, {});
      return {
        lostAfterMs,
        peerKnown,
        position,
        positionSinceMs,
        sessions: visible()
          ? [...sessions.values()].sort((a, b) => a.startedMs - b.startedMs || (a.id < b.id ? -1 : 1)).map(summary)
          : [],
      };
    },
    'terminal.setPosition': params => {
      admit('switch');
      strict(error, params, { position: 'string' });
      if (!POSITIONS.includes(params.position)) throw schemaError(error, 'position');
      const moved = setPosition(params.position, 'page');
      return { position, positionSinceMs, ...moved };
    },
    'terminal.open': (params, { after }) => {
      admit('input');
      strict(error, params, {
        columns: 'int',
        rows: 'int',
        start: 'object',
        background: 'string?',
        shellMarks: 'boolean?',
      });
      size(params.columns, params.rows);
      if (params.background != null && !['dark', 'light'].includes(params.background))
        throw schemaError(error, 'background');
      const start = params.start;
      if (start === null || Array.isArray(start)) throw schemaError(error, 'start');
      if (start.kind === 'home') strict(error, start, { kind: 'string' });
      else if (start.kind === 'project') {
        strict(error, start, { kind: 'string', project: 'string', path: 'string?' });
        projectOf(start.project);
        if (start.path != null) {
          checkPath(start.path);
          if (!isFolder(start.project, start.path)) throw error('not-found', 'no such folder in the project');
        }
      } else if (start.kind === 'like') {
        strict(error, start, { kind: 'string', session: 'string' });
        sessionOf(start.session);
      } else throw schemaError(error, 'start.kind');
      if (running().length >= limit('maxTerminalSessions'))
        throw error('too-many-sessions', 'too many terminal sessions run', {
          limit: limit('maxTerminalSessions'),
          withoutView: running().filter(r => r.withoutViewSince !== null).length,
        });
      const session = newSession('page', 'sh', params.columns, params.rows);
      if (shell !== 'quiet') write(session, '$ ');
      after(changed);
      note({
        event: 'terminal-open',
        session: session.id,
        shellMarks: params.shellMarks === true,
        columns: params.columns,
        rows: params.rows,
      });
      return { session: session.id, title: session.title, marks: params.shellMarks === true ? 'on' : 'off' };
    },
    'terminal.attach': (params, { id, send, onCancel, conn = null }) => {
      admit('watch');
      strict(error, params, { session: 'string', from: 'int?' });
      const session = sessionOf(params.session);
      if (params.from != null && params.from > session.end) throw schemaError(error, 'from');
      if (session.attachments.size >= limit('maxTerminalViewers'))
        throw error('too-many-sessions', 'too many attachments of the session', { limit: limit('maxTerminalViewers') });
      const from = params.from == null || params.from < session.start ? session.start : params.from;
      const truncated = params.from != null && params.from < session.start;
      let seq = 0;
      return new Promise((resolve, reject) => {
        const a = {
          id: idOf('a_', ++made),
          session,
          sent: from,
          acked: from,
          input: session.origin === 'page' && position === 'allow',
          lead: ![...session.attachments].some(other => other.lead),
          ending: null,
          part: data => send({ type: 'stream', id, seq: seq++, data }),
          resolve,
          // Whose it is (`terminal.lease`), and since when, by the lease's clock.
          conn,
          at: leaseNow(),
          cancel: () => {
            if (letGo(a)) reject(error('cancelled', 'the attachment was cancelled'));
          },
        };
        attachments.set(a.id, a);
        session.attachments.add(a);
        // The first view stops the session's clock.
        if (session.withoutViewSince !== null && clocked(session)) {
          session.withoutViewSince = null;
          changed(true);
        }
        onCancel(() => a.cancel());
        a.part({
          kind: 'start',
          attachment: a.id,
          session: session.id,
          from,
          end: session.end,
          truncated,
          columns: session.columns,
          rows: session.rows,
          input: a.input,
          lead: a.lead,
        });
        if (session.state === 'exited') a.ending = { reason: 'exited', code: session.code };
        pump(a);
      });
    },
    'terminal.ack': params => {
      admit('watch');
      strict(error, params, { attachment: 'string', bytes: 'int' });
      const a = attachmentOf(params.attachment);
      if (params.bytes < 1 || params.bytes > a.sent - a.acked) throw schemaError(error, 'bytes');
      a.acked += params.bytes;
      note({ event: 'terminal-ack', attachment: a.id, bytes: params.bytes });
      pump(a);
      return {};
    },
    'terminal.input': params => {
      admit('input');
      strict(error, params, { attachment: 'string', data: 'string' });
      const a = attachmentOf(params.attachment);
      readOnly(a.session);
      if (a.session.state !== 'running') throw error('session-gone', 'the session ended', { session: a.session.id });
      const bytes = fromBase64(params.data);
      if (!bytes || bytes.length < 1 || bytes.length > limit('maxTerminalInputBytes')) throw schemaError(error, 'data');
      if (!a.lead) {
        for (const other of a.session.attachments)
          if (other.lead) {
            other.lead = false;
            other.part({ kind: 'lead', lead: false });
          }
        a.lead = true;
        a.part({ kind: 'lead', lead: true });
      }
      note({ event: 'terminal-input', attachment: a.id, bytes: bytes.length });
      type(a.session, bytes);
      return {};
    },
    'terminal.resize': params => {
      admit('input');
      strict(error, params, { attachment: 'string', columns: 'int', rows: 'int' });
      const a = attachmentOf(params.attachment);
      readOnly(a.session);
      size(params.columns, params.rows);
      if (!a.lead) return { applied: false };
      a.session.columns = params.columns;
      a.session.rows = params.rows;
      for (const other of a.session.attachments)
        other.part({ kind: 'resize', columns: params.columns, rows: params.rows });
      return { applied: true };
    },
    'terminal.end': (params, { after }) => {
      admit('input');
      strict(error, params, { session: 'string' });
      const session = sessionOf(params.session);
      readOnly(session);
      if (session.state === 'exited') {
        drop(session);
        return { ended: false };
      }
      stop(session, 'ended');
      after(changed);
      return { ended: true };
    },
    ...linkMethods(),
    ...imageMethods(),
    'terminal.lease': (params, { conn = null }) => {
      admit('watch');
      strict(error, params, { attachments: 'object' });
      const list = params.attachments;
      if (
        !Array.isArray(list) ||
        list.some(id => typeof id !== 'string') ||
        list.length > limit('maxTerminalSessions') * limit('maxTerminalViewers')
      )
        throw schemaError(error, 'attachments');
      const at = leaseNow();
      leased.set(conn, at);
      const dropped = [...attachments.values()]
        .filter(a => a.conn === conn && !list.includes(a.id) && at - a.at > LEASE_INTERVAL_MS)
        .sort((a, b) => (a.id < b.id ? -1 : 1));
      for (const a of dropped) a.cancel();
      return { dropped: dropped.map(a => a.id) };
    },
    'terminal.setLostAfter': (params, { after }) => {
      admit('switch');
      strict(error, params, { after: 'string' });
      if (!Object.hasOwn(LOST_AFTER_CHOICES, params.after)) throw schemaError(error, 'after');
      const before = lostAfterMs;
      lostAfterMs = LOST_AFTER_CHOICES[params.after];
      const differs = before !== lostAfterMs;
      note({
        event: 'terminal-lost-after',
        before: lostWord(before),
        after: params.after,
        via: 'page',
        changed: differs,
      });
      if (differs) after(() => changed(true));
      return { lostAfterMs, changed: differs };
    },
    // ---- step 25 ----
    'terminal.notify': params => {
      admit('watch');
      strict(error, params, {
        session: 'string',
        kind: 'string',
        need: 'string?',
        seconds: 'int?',
        code: 'int?',
        text: 'object?',
      });
      if (!NOTICE_KINDS.includes(params.kind)) throw schemaError(error, 'kind');
      if (params.need != null && !NOTICE_NEEDS.includes(params.need)) throw schemaError(error, 'need');
      if (params.seconds != null && params.seconds > NOTICE_SECONDS_MAX) throw schemaError(error, 'seconds');
      const session = sessionOf(params.session);
      if (params.text != null) {
        if (position !== 'allow')
          throw error('terminal-not-allowed', `the terminal's position is \`${position}\`; this needs \`allow\``, {
            position,
            needs: 'allow',
          });
        strict(error, params.text, { title: 'string', body: 'string' });
        if (params.text.title.length < 1 || params.text.title.length > NOTICE_TITLE_CHARS)
          throw schemaError(error, 'text.title');
        if (params.text.body.length < 1 || params.text.body.length > NOTICE_BODY_CHARS)
          throw schemaError(error, 'text.body');
      }
      const notice = idOf('n_', ++noticesMade);
      notices.set(notice, session.id);
      // The program's words never reach the log.
      note({
        event: 'terminal-notify',
        notice,
        session: session.id,
        kind: params.kind,
        need: params.need ?? null,
        seconds: params.seconds ?? null,
        code: params.code ?? null,
        text: params.text != null,
      });
      return { notice, menuBar: notify?.menuBar === false ? 'absent' : 'running' };
    },
  };

  /**
   * The companion's look (once a minute there; here when the clock moves): the connections whose lease ran out lose
   * their attachments, then each session without a view whose time ran out ends — whatever runs in it.
   */
  const look = () => {
    const real = leaseNow();
    for (const [conn, at] of leased)
      if (real - at > LEASE_GRACE_MS) for (const a of [...attachments.values()]) if (a.conn === conn) a.cancel();
    let ended = 0;
    for (const session of [...sessions.values()]) {
      const end = endsAt(session);
      if (end === null || clock() < end) continue;
      const { busy } = session;
      stop(session, 'ended');
      note({ event: 'terminal-lost-ended', session: session.id, afterMs: lostAfterMs, busy });
      ended++;
    }
    if (ended > 0) changed();
    return ended;
  };

  return {
    methods,
    told,
    /** Step 25: the person clicked the notification `notice`: the event `terminal.reveal` goes (false: none such). */
    reveal(notice) {
      const session = notices.get(notice);
      if (session === undefined) return false;
      revealed({ session, notice });
      return true;
    },
    position: () => position,
    sessions,
    /** The person moves the position (`devtab terminal`, the menu bar). */
    setPosition: next => setPosition(next, 'terminal'),
    /** Step 22: the image a path of `images` names, opened as `terminal.openPath` opens it — its answer (a page's test). */
    openImage: text => openImage({ ...linkPaths[text], base: text }),
    /** The sessions as data, for the host started next (`kept`). */
    keep: () => ({
      made,
      lostAfterMs,
      movedMs: moved,
      sessions: [...sessions.values()].map(s => ({
        id: s.id,
        origin: s.origin,
        state: s.state,
        code: s.code,
        title: s.title,
        columns: s.columns,
        rows: s.rows,
        startedMs: s.startedMs,
        busy: s.busy,
        start: s.start,
        line: s.line,
        // The host goes, and its attachments with it: a running session of the page is without a view from now.
        withoutViewSince: clocked(s) ? (s.withoutViewSince ?? clock()) : null,
        data: toBase64(read(s, s.start, s.end - s.start)),
      })),
    }),
    /** The sessions' clock moves on (`terminalClock`): the companion looks then. */
    advance(ms) {
      moved += ms;
      note({ event: 'terminal-clock', ms, ended: look() });
    },
    /** The time limit now (null: never). */
    lostAfterMs: () => lostAfterMs,
    /** The person sets the time limit (`devtab terminal lost-after`, the menu bar). */
    setLostAfter(word) {
      if (!Object.hasOwn(LOST_AFTER_CHOICES, word)) return;
      const before = lostAfterMs;
      lostAfterMs = LOST_AFTER_CHOICES[word];
      note({ event: 'terminal-lost-after', before: lostWord(before), after: word, via: 'terminal' });
      if (before !== lostAfterMs) changed(true);
    },
    /** The companion started again: every session is gone with its process; its streams end with the connection. */
    restart() {
      for (const a of attachments.values()) a.session.attachments.delete(a);
      attachments.clear();
      sessions.clear();
    },
    /** A session of the person (`devtab run`) with this output so far; its id. */
    personSession({ title = 'vim', text = '', columns = 80, rows = 24 } = {}) {
      if (position === 'off')
        throw error('terminal-not-allowed', "the terminal's position is `off`", { position, needs: 'watch' });
      const session = newSession('person', String(title).slice(0, TITLE_CHARS), columns, rows);
      write(session, text);
      changed();
      return session.id;
    },
    /** A session's program writes this. */
    output(id, text) {
      const session = sessions.get(id);
      if (session?.state === 'running') write(session, text);
    },
    /** A session's program exits with this code. */
    exit(id, code = 0) {
      const session = sessions.get(id);
      if (session?.state === 'running' && stop(session, 'exited', code)) changed();
    },
  };
};
