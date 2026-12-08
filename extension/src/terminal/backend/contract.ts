/**
 * The contract of seam `TerminalBackend` (./types.ts): one suite that every implementation passes — the fake in memory
 * and the companion's over the scripted companion (./contract.test.ts). It knows the scripted shell's few words
 * (scripts/e2e-projects/terminalMethods.mjs: `$ `, an echo, `exit`, `flood N`) and nothing of how a backend is made;
 * the harness gives the backend in a position, and does what needs the person: a session of `devtab run`, the position
 * moved from their side.
 */
import { fromBase64 } from './base64';
import { isCompanionError } from '../../projects/types';
import { idle, settle } from '../../test/settle';
import { describe, expect, it } from 'vitest';
import type { AttachPart, TerminalBackend, TerminalChange, TerminalPosition } from './types';

export interface TerminalSetup {
  position: TerminalPosition;
  /** A smaller credit than the contract's. */
  creditBytes?: number;
  /** False: the companion cannot tell that the page is not sandboxed. */
  peerKnown?: boolean;
  /** Step 21: the paths of the output that are there; whether the system opens files and addresses. */
  paths?: Record<string, { kind: 'file' | 'folder'; place?: { project: string; path: string } | null }>;
  systemOpen?: boolean;
  systemBrowser?: boolean;
  /** Step 22: the images among the paths, by their bytes. */
  images?: Record<string, { bytes: Uint8Array; place?: { project: string; path: string } | null }>;
}

export interface TerminalHarness {
  backend: TerminalBackend;
  /** Connects, when the backend has a connection to make. */
  start(): Promise<void>;
  /** A session of the person (`devtab run`) with this output so far; its id. */
  personSession(title: string, text: string): string;
  /** The person moves the position (`devtab terminal`). */
  movePosition(position: TerminalPosition): void;
  dispose(): void;
}

const encode = (text: string): Uint8Array => new TextEncoder().encode(text);
const decode = (base64: string): string => new TextDecoder().decode(fromBase64(base64));

/** The code and data of a rejection, or what it was when it is not a `CompanionError`. */
const failure = async (promise: Promise<unknown>): Promise<{ code: unknown; data?: unknown }> => {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  return isCompanionError(error) ? { code: error.code, data: error.data } : { code: error };
};

/** The parts of one attachment as they arrive. */
const collect = () => {
  const parts: AttachPart[] = [];
  return {
    parts,
    onPart: (part: AttachPart) => void parts.push(part),
    start: () => parts.find(p => p.kind === 'start') as Extract<AttachPart, { kind: 'start' }> | undefined,
    outputs: () => parts.filter((p): p is Extract<AttachPart, { kind: 'output' }> => p.kind === 'output'),
    text: () =>
      parts
        .filter((p): p is Extract<AttachPart, { kind: 'output' }> => p.kind === 'output')
        .map(p => decode(p.data))
        .join(''),
    bytes: () =>
      parts
        .filter((p): p is Extract<AttachPart, { kind: 'output' }> => p.kind === 'output')
        .reduce((n, p) => n + fromBase64(p.data).length, 0),
  };
};

export const terminalBackendContract = (name: string, make: (setup: TerminalSetup) => TerminalHarness): void => {
  describe(`TerminalBackend contract: ${name}`, () => {
    const opened = async (setup: TerminalSetup): Promise<TerminalHarness> => {
      const harness = make(setup);
      await harness.start();
      return harness;
    };

    /** A shell opened and attached in `allow`: its first part and its prompt arrived. */
    const shell = async (setup: TerminalSetup = { position: 'allow' }) => {
      const harness = await opened(setup);
      const { backend } = harness;
      const { session, title } = await backend.open(80, 24, { kind: 'home' });
      const stream = collect();
      const handle = backend.attach(session, null, stream.onPart);
      // A stream still open when the harness lets go ends with the connection: not a failure of the test.
      handle.done.catch(() => undefined);
      await settle(() => expect(stream.text()).toBe('$ '));
      const attachment = stream.start()!.attachment;
      return { harness, backend, session, title, stream, handle, attachment };
    };

    it('offers the terminal and its limits', async () => {
      const harness = await opened({ position: 'allow', creditBytes: 4096 });
      expect(harness.backend.offer()).toBe('full');
      expect(harness.backend.limits()).toMatchObject({ creditBytes: 4096, maxInputBytes: 65_536, maxSessions: 20 });
      harness.dispose();
    });

    it('state_by_position: the position, and no session in `off`', async () => {
      for (const position of ['off', 'watch', 'allow'] as const) {
        const harness = await opened({ position });
        const { backend } = harness;
        if (position === 'allow') await backend.open(80, 24, { kind: 'home' });
        if (position === 'watch') harness.personSession('vim', 'hello');
        const state = await backend.state();
        expect(state).toMatchObject({ position, peerKnown: true });
        if (position === 'off') expect(state.sessions).toEqual([]);
        else
          expect(state.sessions).toEqual([
            expect.objectContaining({
              origin: position === 'allow' ? 'page' : 'person',
              state: 'running',
              viewers: 0,
              end: position === 'allow' ? 2 : 5,
            }),
          ]);
        harness.dispose();
      }
    });

    it('open_attach_echo: the start of the stream, the prompt, then what was typed', async () => {
      const { harness, backend, session, title, stream, attachment } = await shell();
      expect(session).toMatch(/^t_[a-z2-7]{10}$/);
      expect(title.length).toBeGreaterThan(0);
      expect(stream.parts[0]).toMatchObject({
        kind: 'start',
        session,
        from: 0,
        truncated: false,
        columns: 80,
        rows: 24,
        input: true,
        lead: true,
      });
      expect(attachment).toMatch(/^a_[a-z2-7]{10}$/);
      await backend.input(attachment, encode('hi'));
      await settle(() => expect(stream.outputs().map(p => decode(p.data))).toEqual(['$ ', 'hi']));
      expect(stream.outputs()[1]!.offset).toBe(2);
      harness.dispose();
    });

    it('exit_ends_stream: the program exits and the stream ends with its code', async () => {
      const { harness, backend, stream, handle, attachment, session } = await shell();
      await backend.input(attachment, encode('exit\r'));
      await expect(handle.done).resolves.toMatchObject({ reason: 'exited', code: 0 });
      expect(stream.text()).toBe('$ exit\r\n');
      expect((await backend.state()).sessions).toEqual([
        expect.objectContaining({ session, state: 'exited', code: 0 }),
      ]);
      harness.dispose();
    });

    it('detach_cancels: the stream rejects with `cancelled`; the session goes on', async () => {
      const { harness, backend, handle, session } = await shell();
      handle.detach();
      expect(await failure(handle.done)).toMatchObject({ code: 'cancelled' });
      await settle(async () =>
        expect((await backend.state()).sessions).toEqual([
          expect.objectContaining({ session, state: 'running', viewers: 0 }),
        ]),
      );
      harness.dispose();
    });

    it('watch_refuses_typing: `open` in `watch` is `terminal-not-allowed`', async () => {
      const harness = await opened({ position: 'watch' });
      expect(await failure(harness.backend.open(80, 24, { kind: 'home' }))).toEqual({
        code: 'terminal-not-allowed',
        data: { position: 'watch', needs: 'allow' },
      });
      harness.dispose();
    });

    it('credit_is_honoured: never more than the credit ahead of what was acknowledged', async () => {
      const { harness, backend, stream, attachment } = await shell({ position: 'allow', creditBytes: 4096 });
      await backend.input(attachment, encode('flood 1000\r'));
      await settle(() => expect(stream.bytes()).toBe(4096));
      await idle(10);
      expect(stream.bytes()).toBe(4096);
      await backend.ack(attachment, 4096);
      await settle(() => expect(stream.bytes()).toBe(8192));
      await idle(10);
      expect(stream.bytes()).toBe(8192);
      // What it sent was never more than the companion's frame.
      expect(stream.outputs().every(p => fromBase64(p.data).length <= backend.limits().frameBytes)).toBe(true);
      harness.dispose();
    });

    it('changed_event: a move of the position, the page’s or the person’s, is told', async () => {
      const harness = await opened({ position: 'allow' });
      const { backend } = harness;
      const heard: TerminalChange[] = [];
      backend.onChanged(change => void heard.push(change));
      await backend.open(80, 24, { kind: 'home' });
      await settle(() => expect(heard).toEqual([{ position: 'allow', sessions: 1 }]));
      expect(await backend.setPosition('watch')).toMatchObject({ position: 'watch', changed: true, ended: 0 });
      await settle(() => expect(heard.at(-1)).toEqual({ position: 'watch', sessions: 1 }));
      harness.movePosition('off');
      await settle(() => expect(heard.at(-1)).toEqual({ position: 'off', sessions: 0 }));
      expect(heard).toHaveLength(3);
      harness.dispose();
    });

    it('person_read_only: a session of `devtab run` is watched, never typed into, resized or ended', async () => {
      const harness = await opened({ position: 'allow' });
      const { backend } = harness;
      const session = harness.personSession('vim', 'hello');
      const stream = collect();
      backend.attach(session, null, stream.onPart).done.catch(() => undefined);
      await settle(() => expect(stream.text()).toBe('hello'));
      expect(stream.start()).toMatchObject({ session, input: false });
      const { attachment } = stream.start()!;
      const readOnly = { code: 'session-read-only', data: { session } };
      expect(await failure(backend.input(attachment, encode('x')))).toEqual(readOnly);
      expect(await failure(backend.resize(attachment, 100, 30))).toEqual(readOnly);
      expect(await failure(backend.end(session))).toEqual(readOnly);
      harness.dispose();
    });

    it('a caller whose sandboxing the companion cannot tell: no session, no method', async () => {
      const harness = await opened({ position: 'allow', peerKnown: false });
      const { backend } = harness;
      expect(await backend.state()).toMatchObject({ peerKnown: false, sessions: [] });
      expect(await failure(backend.open(80, 24, { kind: 'home' }))).toMatchObject({ code: 'terminal-unsafe-peer' });
      expect(await failure(backend.setPosition('off'))).toMatchObject({ code: 'terminal-unsafe-peer' });
      harness.dispose();
    });

    it('a resize of the lead is applied and told; more input than the limit is refused before it is sent', async () => {
      const { harness, backend, stream, attachment } = await shell();
      expect(await backend.resize(attachment, 100, 30)).toEqual({ applied: true });
      await settle(() => expect(stream.parts.at(-1)).toEqual({ kind: 'resize', columns: 100, rows: 30 }));
      const tooMuch = new Uint8Array(backend.limits().maxInputBytes + 1).fill(97);
      await expect(backend.input(attachment, tooMuch)).rejects.toBeInstanceOf(RangeError);
      await backend.input(attachment, encode('size\r'));
      await settle(() => expect(stream.text()).toBe('$ size\r\n30 100\r\n$ '));
      harness.dispose();
    });

    // ---- step 21: links in the output -------------------------------------------------------------------------------

    const PATHS = {
      'src/main.rs': { kind: 'file', place: { project: 'p_abcdefgh23', path: 'src/main.rs' } },
      'report.pdf': { kind: 'file', place: null },
      build: { kind: 'folder', place: null },
    } as const;

    it('resolve_path: a path that is there with its line, one that is not, and only in `allow`', async () => {
      const { harness, backend, session } = await shell({ position: 'allow', paths: PATHS });
      expect(await backend.resolvePath(session, 'src/main.rs:12')).toEqual({
        found: true,
        kind: 'file',
        line: 12,
        column: null,
        place: { project: 'p_abcdefgh23', path: 'src/main.rs' },
      });
      expect(await backend.resolvePath(session, 'build')).toMatchObject({ found: true, kind: 'folder' });
      expect(await backend.resolvePath(session, 'gone.txt')).toEqual({ found: false, reason: 'missing' });
      expect(await failure(backend.resolvePath(session, ''))).toMatchObject({ code: 'invalid-params' });
      harness.movePosition('watch');
      expect(await failure(backend.resolvePath(session, 'build'))).toMatchObject({
        code: 'terminal-not-allowed',
        data: { needs: 'allow' },
      });
      expect(await failure(backend.openPath(session, 'build', 'reveal'))).toMatchObject({
        code: 'terminal-not-allowed',
      });
      harness.dispose();
    });

    it('open_path: a token for the editor, the file manager, the system’s program, and their refusals', async () => {
      const { harness, backend, session } = await shell({ position: 'allow', paths: PATHS });
      expect(await backend.openPath(session, 'src/main.rs:12', 'editor')).toEqual({
        opened: 'editor',
        token: expect.stringMatching(/^[0-9a-f]{32}$/),
      });
      expect(await backend.openPath(session, 'report.pdf', 'system')).toEqual({ opened: 'system' });
      expect(await backend.openPath(session, 'report.pdf', 'reveal')).toEqual({ opened: 'reveal' });
      // A folder is shown in the file manager whatever was asked.
      expect(await backend.openPath(session, 'build', 'system')).toEqual({ opened: 'reveal' });
      expect(await failure(backend.openPath(session, 'gone.txt', 'editor'))).toMatchObject({ code: 'not-found' });
      harness.dispose();
      const without = await shell({ position: 'allow', paths: PATHS, systemOpen: false });
      expect(await failure(without.backend.openPath(without.session, 'report.pdf', 'system'))).toEqual({
        code: 'open-unavailable',
        data: { reason: 'no-association' },
      });
      without.harness.dispose();
    });

    it('find_path: the longest path in the window from the first start that has one; a base; not there', async () => {
      const paths = {
        ...PATHS,
        '~/Desktop/screens/Screenshot 2023-03-03 at\u202f19.29.00.png': { kind: 'file', place: null },
        'docs/todo list.md': { kind: 'file', place: null },
      } as const;
      const { harness, backend, session } = await shell({ position: 'allow', paths });
      const text = 'I saved it to ~/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png, then resized it.';
      const at = text.indexOf('~/');
      expect(
        await backend.findPath(session, {
          text,
          hover: text.indexOf('19.29'),
          starts: [{ at, kind: 'root' }],
          bases: [],
          views: ['plain'],
        }),
      ).toMatchObject({ found: true, start: at, end: text.indexOf(', then'), kind: 'file', view: 'plain' });
      const bare = 'see todo list.md:12:3 now';
      expect(
        await backend.findPath(session, {
          text: bare,
          hover: 5,
          starts: [{ at: 4, kind: 'word' }],
          bases: ['docs'],
          views: ['plain'],
        }),
      ).toMatchObject({ found: true, start: 4, end: 16, line: 12, column: 3, base: 0 });
      expect(
        await backend.findPath(session, {
          text: 'see /gone/a b.txt',
          hover: 6,
          starts: [{ at: 4, kind: 'root' }],
          views: ['plain'],
        }),
      ).toEqual({ found: false, reason: 'missing' });
      expect(
        await failure(
          backend.findPath(session, { text: 'a b', hover: 1, starts: [{ at: 0, kind: 'line' }], views: ['plain'] }),
        ),
      ).toMatchObject({ code: 'invalid-params', data: { field: 'hover' } });
      expect(await backend.openPath(session, 'todo list.md', 'reveal', 'docs')).toEqual({ opened: 'reveal' });
      harness.dispose();
    });

    it('open_address: handed to the system’s browser in `watch` and `allow`; only http and https', async () => {
      const harness = await opened({ position: 'watch' });
      const { backend } = harness;
      expect(await backend.openAddress('https://example.com/a?b=1')).toEqual({ opened: true });
      for (const url of ['javascript:alert(1)', 'file:///etc/passwd', 'https://a.b/c d', 'ftp://a.b'])
        expect(await failure(backend.openAddress(url))).toMatchObject({
          code: 'invalid-params',
          data: { field: 'url' },
        });
      harness.movePosition('off');
      expect(await failure(backend.openAddress('https://example.com/'))).toMatchObject({
        code: 'terminal-not-allowed',
      });
      harness.dispose();
      const without = await opened({ position: 'allow', systemBrowser: false });
      expect(await failure(without.backend.openAddress('https://example.com/'))).toEqual({
        code: 'browser-unavailable',
        data: { reason: 'no-opener' },
      });
      without.dispose();
    });

    // Step 22: images from a path. A PNG's signature is all the companion reads to call it one; HEIC is named.
    const LOGO = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);
    const PLACE = { project: 'p_abcdefgh23', path: 'docs/logo.png' };
    const IMAGES = {
      'docs/logo.png': { bytes: LOGO, place: PLACE },
      'shot.heic': { bytes: encode('\0\0\0\u0018ftypheic\0\0\0\0mif1heic'), place: null },
      'docs/logo.svg': { bytes: encode('<svg xmlns="http://www.w3.org/2000/svg"/>'), place: null },
    };

    it('read_image: an image opened from a path is read again; HEIC refused; an SVG opens as text', async () => {
      const { harness, backend, session } = await shell({ position: 'allow', images: IMAGES });
      expect(await backend.resolvePath(session, 'docs/logo.png')).toEqual({
        found: true,
        kind: 'file',
        image: true,
        line: null,
        column: null,
        place: PLACE,
      });
      expect(await backend.resolvePath(session, 'docs/logo.svg')).not.toHaveProperty('image');
      const opened = await backend.openPath(session, 'docs/logo.png', 'editor');
      expect(opened).toEqual({ opened: 'image', image: expect.stringMatching(/^i_[a-z2-7]{10}$/) });
      if (opened.opened !== 'image') return;
      // The same image again (at a line, too): the same id.
      expect(await backend.openPath(session, 'docs/logo.png:3', 'editor')).toEqual(opened);
      const read = await backend.readImage(opened.image);
      expect(read).toMatchObject({ name: 'logo.png', type: 'image/png', size: LOGO.length, place: PLACE });
      expect(fromBase64(read.data)).toEqual(LOGO);
      expect(await failure(backend.openPath(session, 'shot.heic', 'editor'))).toEqual({
        code: 'unsupported-image',
        data: { format: 'heic' },
      });
      expect(await backend.openPath(session, 'docs/logo.svg', 'editor')).toMatchObject({ opened: 'editor' });
      expect(await failure(backend.readImage('i_aaaaaaaaaa'))).toMatchObject({ code: 'not-found' });
      expect(await failure(backend.readImage('logo.png'))).toMatchObject({
        code: 'invalid-params',
        data: { field: 'image' },
      });
      harness.movePosition('watch');
      expect(await failure(backend.readImage(opened.image))).toMatchObject({
        code: 'terminal-not-allowed',
        data: { needs: 'allow' },
      });
      harness.dispose();
    });

    it('end: the stream ends `ended`; a second end removes the record', async () => {
      const { harness, backend, handle, session } = await shell();
      expect(await backend.end(session)).toEqual({ ended: true });
      await expect(handle.done).resolves.toMatchObject({ reason: 'ended' });
      expect(await backend.end(session)).toEqual({ ended: false });
      expect((await backend.state()).sessions).toEqual([]);
      expect(await failure(backend.end(session))).toEqual({ code: 'session-gone', data: { session } });
      harness.dispose();
    });

    it('lost_after: the time limit of sessions without a view is set in any position and told in the state', async () => {
      const harness = await opened({ position: 'off' });
      const { backend } = harness;
      expect((await backend.state()).lostAfterMs).toBe(86_400_000);
      expect(backend.canSetLostAfter()).toBe(true);
      expect(await backend.setLostAfter('1h')).toEqual({ changed: true, lostAfterMs: 3_600_000 });
      expect(await backend.setLostAfter('1h')).toEqual({ changed: false, lostAfterMs: 3_600_000 });
      expect(await backend.setLostAfter('never')).toEqual({ changed: true, lostAfterMs: null });
      expect((await backend.state()).lostAfterMs).toBeNull();
      harness.dispose();
    });

    it('without_view_fields: a session of the page with no view has its clock and its end; a view stops them', async () => {
      const { harness, backend, session, handle } = await shell();
      const viewed = (await backend.state()).sessions.find(s => s.session === session)!;
      expect(viewed).toMatchObject({ viewers: 1, withoutViewSinceMs: null, endsAtMs: null });
      handle.detach();
      await settle(async () =>
        expect((await backend.state()).sessions.find(s => s.session === session)?.viewers).toBe(0),
      );
      const lost = (await backend.state()).sessions.find(s => s.session === session)!;
      expect(typeof lost.withoutViewSinceMs).toBe('number');
      expect(lost.endsAtMs).toBe(lost.withoutViewSinceMs! + 86_400_000);
      harness.personSession('vim', 'hello');
      const person = (await backend.state()).sessions.find(s => s.origin === 'person')!;
      expect(person).toMatchObject({ withoutViewSinceMs: null, endsAtMs: null });
      harness.dispose();
    });
  });
};
