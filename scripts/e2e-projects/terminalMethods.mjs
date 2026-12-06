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
// `changed()` is called after each change `terminal.changed` tells (the companion sends it to every connection);
// `note(record)` gets what the fake host writes to its log: each acknowledgement and each input by its length, never the
// text typed, and each change of the position (before and after).
//
// Step 21, links in the output: `terminal.resolvePath`, `terminal.openPath` and `terminal.openAddress`. Nothing is read
// from a disk and nothing is started: `paths` — `{ "<text>": { kind: "file" | "folder", place: {project, path} | null,
// image? } }` — are the paths that are there (the text without its `:12`, `:12:5`, `(12)`, `(12,5)`); `openPath` with
// `editor` gives the token of a file waiting to be opened (`offerFile`, the scripted host's open files: a file of a
// project at its line, a file outside them read-only); `reveal` and `system` only answer; `systemOpen: false` is a
// system with no program for the file (`open-unavailable`), `systemBrowser: false` one without a browser to hand an
// address to (`browser-unavailable`). Each call is noted by the length of its text (an address by its scheme too),
// never the text.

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
  'terminal.openPath',
  'terminal.openAddress',
];

/** The terminal's event. */
export const TERMINAL_EVENTS = ['terminal.changed'];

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
};

const POSITIONS = ['off', 'watch', 'allow'];
/** Exited sessions kept for their last screen; the oldest goes beyond it (`dropped`). */
const MAX_EXITED_KEPT = 10;
const TITLE_CHARS = 64;
/** The most lines `flood N` writes. */
const MAX_FLOOD = 1_000_000;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
const ESC = '\u001b';
const BEL = '\u0007';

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
}) => {
  const limit = name => limits[name] ?? TERMINAL_LIMITS[name];
  let position = startPosition;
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
      startedMs: now(),
      busy: false,
      chunks: [],
      start: 0,
      end: 0,
      line: [],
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
  });

  /** Moves the position, as `devtab terminal`, the menu bar or the page does: what each position ends or changes. */
  const setPosition = (next, via) => {
    const before = position;
    if (before === next) return { changed: false, ended: 0 };
    position = next;
    positionSinceMs = now();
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
    /** The path the text names, its line and column (from 1), or null when it is not one of `paths`. */
    const pathOf = text => {
      const suffix = /^(.+?)(?::(\d+)(?::(\d+))?|\((\d+)(?:,\s*(\d+))?\))$/.exec(text);
      const number = value => (value === undefined || Number(value) === 0 ? null : Number(value));
      if (suffix && paths[suffix[1]])
        return {
          ...paths[suffix[1]],
          base: suffix[1],
          line: number(suffix[2] ?? suffix[4]),
          column: number(suffix[3] ?? suffix[5]),
        };
      return paths[text] ? { ...paths[text], base: text, line: null, column: null } : null;
    };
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
          ...(found.image && found.kind === 'file' && { image: true }),
        };
      },
      'terminal.openPath': params => {
        admit('input');
        strict(error, params, { session: 'string', text: 'string', action: 'string' });
        if (!['editor', 'reveal', 'system'].includes(params.action)) throw schemaError(error, 'action');
        const text = textOf(params);
        sessionOf(params.session);
        note({ event: 'terminal-link', method: 'terminal.openPath', action: params.action, length: text.length });
        const found = pathOf(text);
        if (!found) throw error('not-found', 'the path is not there');
        // A folder is shown in the file manager whatever was asked.
        if (found.kind === 'folder' || params.action === 'reveal') return { opened: 'reveal' };
        if (params.action === 'system') {
          if (!systemOpen)
            throw error('open-unavailable', 'no program of the system opens this file', { reason: 'no-association' });
          return { opened: 'system' };
        }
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

  const methods = {
    'terminal.state': params => {
      strict(error, params, {});
      return {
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
      strict(error, params, { columns: 'int', rows: 'int', start: 'object', background: 'string?' });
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
        throw error('too-many-sessions', 'too many terminal sessions run', { limit: limit('maxTerminalSessions') });
      const session = newSession('page', 'sh', params.columns, params.rows);
      if (shell !== 'quiet') write(session, '$ ');
      after(changed);
      return { session: session.id, title: session.title };
    },
    'terminal.attach': (params, { id, send, onCancel }) => {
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
        };
        attachments.set(a.id, a);
        session.attachments.add(a);
        onCancel(() => {
          if (!attachments.delete(a.id)) return;
          session.attachments.delete(a);
          leadGoes(a);
          reject(error('cancelled', 'the attachment was cancelled'));
        });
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
  };

  return {
    methods,
    told,
    position: () => position,
    sessions,
    /** The person moves the position (`devtab terminal`, the menu bar). */
    setPosition: next => setPosition(next, 'terminal'),
    /** The sessions as data, for the host started next (`kept`). */
    keep: () => ({
      made,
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
        data: toBase64(read(s, s.start, s.end - s.start)),
      })),
    }),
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
