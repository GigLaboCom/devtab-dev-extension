/**
 * One connection to the companion (the companion's specification §4.2, §4.4, §4.9): the handshake — `hello` with the
 * API versions the page speaks, answered by `welcome` or by `unsupported-version` —, then calls correlated by the
 * page's own ids, the parts of a streaming call in `seq` order, cancellation, events and long answers joined from
 * their pieces (./chunks.ts). When the port closes every call still waiting fails with `not-running` marked
 * `interrupted` (it was sent; whether it was done is not known); opening a new connection is the caller's
 * (../connection.ts).
 *
 * A frame that is not in the envelope's shape, a result for no call, a broken chunk: dropped and counted
 * (`malformed`), never thrown into the page.
 */
import { ChunkError, Chunks } from './chunks';
import { errorCode, serverFrame } from './link';
import { realTimers } from './timers';
import { welcomeProfileOf } from '../profiles';
import { CompanionError } from '../types';
import type {
  AnnouncedLimits,
  ErrorCode,
  HelloProfile,
  ScratchLanguage,
  ServerFrame,
  WelcomeProfile,
} from '../api/types.gen';
import type { LinkClosed, OpenLink } from './link';
import type { Timers } from './timers';

/** The API versions this page speaks. */
export const API_VERSIONS: readonly number[] = [1];

/** How long the handshake may take: the relay itself waits up to 5 s for the supervisor to start. */
export const HANDSHAKE_MS = 15_000;

export interface Welcome {
  companion: string;
  api: number;
  server: string;
  platform: string;
  methods: string[];
  /**
   * The events this companion sends (`scratch.changed` among them: no need to ask `scratch.list` on a timer, D63);
   * absent from a companion older than the field.
   */
  events?: string[];
  /** A companion older than the full list announces only these two; the rest may be absent. */
  limits: Pick<AnnouncedLimits, 'maxRequestBytes' | 'maxTextBytes'> & Partial<AnnouncedLimits>;
  /** Which browser profile the companion took this page for at the handshake (../profiles.ts); absent: not said. */
  profile?: WelcomeProfile;
}

export type Handshake =
  | { kind: 'welcome'; welcome: Welcome }
  /** No API version in common; `supported` is what the companion speaks. */
  | { kind: 'unsupported'; supported: number[]; message: string }
  /** The relay or the supervisor said no before the welcome (`not-running`, `peer-not-allowed`, …). */
  | { kind: 'refused'; code: ErrorCode; message: string }
  /** The port closed without a word, or the handshake took too long. */
  | { kind: 'closed'; reason: LinkClosed };

export interface CompanionEventFrame {
  name: string;
  project: string | null;
  data: unknown;
}

export interface CallOptions {
  signal?: AbortSignal;
  onStream?: (part: unknown) => void;
}

export interface CompanionClient {
  readonly welcome: Welcome;
  call(method: string, params: unknown, options?: CallOptions): Promise<unknown>;
  onEvent(listener: (event: CompanionEventFrame) => void): () => void;
  /** The connection ended: Chrome's reason, or the companion's last word (an `error` without an id). */
  onClose(listener: (reason: LinkClosed, said: { code: ErrorCode; message: string } | null) => void): () => void;
  close(): void;
  readonly closed: boolean;
  /** Frames dropped because they made no sense. */
  readonly malformed: number;
}

export { realTimers };
export type { Timers };

export interface ClientOptions {
  openLink: OpenLink;
  /** The extension's version, for `hello`. */
  extension: string;
  /** This installation's number for `hello.install` (../companionInstall.ts); absent: the handshake goes without it. */
  install?: string;
  /**
   * The languages of the page's editor for `hello.languages` (D62): the list a scratch's language is chosen from in the
   * companion's menu bar. Absent: the handshake goes without it (a companion before the field refuses it).
   */
  languages?: readonly ScratchLanguage[];
  /**
   * `hello.profile`: this page can ask the person which browser profile it is, and the name they gave it, if any.
   * Absent: the handshake goes without it (a companion before profiles refuses it).
   */
  profile?: HelloProfile;
  api?: readonly number[];
  /** How long the handshake may take (`HANDSHAKE_MS`); null: until the port closes. */
  handshakeMs?: number | null;
  timers?: Timers;
}

interface Pending {
  resolve(result: unknown): void;
  reject(error: CompanionError): void;
  onStream?: (part: unknown) => void;
  next: number;
  early: Map<number, unknown>;
  stop?: () => void;
}

const dataOf = (data: unknown): Record<string, unknown> | undefined =>
  typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : undefined;

/** Opens a connection and shakes hands; `client` is there only after a welcome. */
export const openClient = (options: ClientOptions): Promise<{ handshake: Handshake; client: CompanionClient | null }> =>
  new Promise(settle => {
    const timers = options.timers ?? realTimers;
    const pending = new Map<number, Pending>();
    const eventListeners = new Set<(event: CompanionEventFrame) => void>();
    const closeListeners = new Set<Parameters<CompanionClient['onClose']>[0]>();
    const chunks = new Chunks();
    let welcome: Welcome | null = null;
    let settled = false;
    let closed = false;
    let malformed = 0;
    let nextId = 1;
    let lastWord: { code: ErrorCode; message: string } | null = null;
    let lastData: unknown;
    let timer: unknown = undefined;

    const finish = (handshake: Handshake, client: CompanionClient | null): void => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) timers.clear(timer);
      settle({ handshake, client });
    };

    const refusedOrUnsupported = (said: { code: ErrorCode; message: string }): Handshake => {
      if (said.code === 'unsupported-version') {
        const supported = dataOf(lastData)?.supported;
        return {
          kind: 'unsupported',
          supported: Array.isArray(supported) ? supported.filter((v): v is number => Number.isSafeInteger(v)) : [],
          message: said.message,
        };
      }
      return { kind: 'refused', code: said.code, message: said.message };
    };

    const end = (reason: LinkClosed): void => {
      if (closed) return;
      closed = true;
      chunks.clear();
      // The calls still waiting were sent and cut off: whether the companion did what they asked is not known
      // (`interrupted`), unlike a call made after the end, which never leaves the page.
      const lost = new CompanionError(
        lastWord?.code ?? 'not-running',
        lastWord?.message ?? 'the connection to the companion closed',
        { interrupted: true },
      );
      for (const call of pending.values()) {
        call.stop?.();
        call.reject(lost);
      }
      pending.clear();
      if (!settled) finish(lastWord ? refusedOrUnsupported(lastWord) : { kind: 'closed', reason }, null);
      else for (const listener of [...closeListeners]) listener(reason, lastWord);
    };

    const handle = (frame: ServerFrame): void => {
      switch (frame.type) {
        case 'welcome': {
          if (welcome) return void malformed++;
          const profile = welcomeProfileOf(frame.profile);
          welcome = {
            companion: frame.companion,
            api: frame.api,
            server: frame.server,
            platform: frame.platform,
            methods: frame.methods,
            limits: frame.limits,
            ...(Array.isArray(frame.events) &&
              frame.events.every(e => typeof e === 'string') && { events: [...frame.events] }),
            ...(profile && { profile }),
          };
          if (!(options.api ?? API_VERSIONS).includes(frame.api)) {
            finish(
              { kind: 'unsupported', supported: [frame.api], message: 'the companion chose another version' },
              null,
            );
            link.close();
            closed = true;
            return;
          }
          finish({ kind: 'welcome', welcome }, client);
          return;
        }
        case 'chunk': {
          let joined: string | null;
          try {
            joined = chunks.add(frame);
          } catch (error) {
            if (!(error instanceof ChunkError)) throw error;
            malformed++;
            if (typeof frame.id === 'number') fail(frame.id, new CompanionError('internal', 'a long answer broke'));
            return;
          }
          if (joined === null) return;
          let inner: ServerFrame | null = null;
          try {
            inner = serverFrame(JSON.parse(joined));
          } catch {
            inner = null;
          }
          if (!inner || inner.type === 'chunk') return void malformed++;
          handle(inner);
          return;
        }
        case 'error': {
          const error = frame.error;
          if (frame.id === null || frame.id === undefined) {
            // A word about the connection, not a call: the relay's or the supervisor's last one before it closes.
            lastWord = { code: error.code, message: error.message };
            lastData = error.data;
            if (!settled) finish(refusedOrUnsupported(lastWord), null);
            return;
          }
          fail(frame.id, new CompanionError(errorCode(error.code), error.message, dataOf(error.data)));
          return;
        }
        case 'result': {
          const call = pending.get(frame.id);
          if (!call) return void malformed++;
          pending.delete(frame.id);
          call.stop?.();
          call.resolve(frame.result);
          return;
        }
        case 'stream': {
          const call = pending.get(frame.id);
          if (!call) return void malformed++;
          if (frame.seq < call.next || call.early.has(frame.seq)) return void malformed++;
          call.early.set(frame.seq, frame.data);
          while (call.early.has(call.next)) {
            const part = call.early.get(call.next);
            call.early.delete(call.next);
            call.next++;
            try {
              call.onStream?.(part);
            } catch {
              // The page's listener failing spoils no frame.
            }
          }
          return;
        }
        case 'event': {
          if (!welcome) return void malformed++;
          const event = { name: frame.name, project: frame.project ?? null, data: frame.data };
          for (const listener of [...eventListeners])
            try {
              listener(event);
            } catch {
              // One listener's failure spoils no other.
            }
          return;
        }
      }
    };

    const fail = (id: number, error: CompanionError): void => {
      const call = pending.get(id);
      if (!call) return void malformed++;
      pending.delete(id);
      call.stop?.();
      call.reject(error);
    };

    const link = options.openLink({
      onMessage(message) {
        if (closed) return;
        const frame = serverFrame(message);
        if (!frame) return void malformed++;
        handle(frame);
      },
      onClose: end,
    });

    const client: CompanionClient = {
      get welcome() {
        return welcome!;
      },
      get closed() {
        return closed;
      },
      get malformed() {
        return malformed;
      },
      call(method, params, { signal, onStream } = {}) {
        if (closed) return Promise.reject(new CompanionError('not-running', 'the connection to the companion closed'));
        if (signal?.aborted) return Promise.reject(new CompanionError('cancelled', 'the call was cancelled'));
        const id = nextId++;
        const frame = { type: 'call' as const, id, method, params };
        const limit = welcome?.limits.maxRequestBytes;
        if (limit !== undefined && new TextEncoder().encode(JSON.stringify(frame)).length > limit)
          return Promise.reject(
            new CompanionError('invalid-params', 'the request is larger than the companion takes', { field: 'params' }),
          );
        return new Promise((resolve, reject) => {
          const call: Pending = { resolve, reject, next: 0, early: new Map(), ...(onStream && { onStream }) };
          if (signal) {
            const abort = (): void => {
              if (!pending.has(id)) return;
              pending.delete(id);
              chunks.drop(id);
              link.send({ type: 'cancel', id });
              reject(new CompanionError('cancelled', 'the call was cancelled'));
            };
            signal.addEventListener('abort', abort, { once: true });
            call.stop = () => signal.removeEventListener('abort', abort);
          }
          pending.set(id, call);
          link.send(frame);
        });
      },
      onEvent(listener) {
        eventListeners.add(listener);
        return () => eventListeners.delete(listener);
      },
      onClose(listener) {
        closeListeners.add(listener);
        return () => closeListeners.delete(listener);
      },
      close() {
        if (closed) return;
        link.close();
        end({ kind: 'closed', message: 'closed by the page' });
      },
    };

    const limit = options.handshakeMs === undefined ? HANDSHAKE_MS : options.handshakeMs;
    if (limit !== null)
      timer = timers.set(() => {
        if (settled) return;
        link.close();
        closed = true;
        finish({ kind: 'closed', reason: { kind: 'closed', message: 'the companion did not answer in time' } }, null);
      }, limit);

    link.send({
      type: 'hello',
      extension: options.extension,
      api: [...(options.api ?? API_VERSIONS)],
      ...(options.install !== undefined && { install: options.install }),
      ...(options.languages !== undefined && { languages: options.languages.map(l => ({ ...l })) }),
      ...(options.profile !== undefined && { profile: { ...options.profile } }),
    });
  });
