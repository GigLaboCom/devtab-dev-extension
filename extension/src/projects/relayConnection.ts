/**
 * A page's view of the extension's one connection to the companion, which the service worker holds
 * (src/background/companion/hub.ts): the same `CompanionConnection` as ./connection.ts, over a port of `chrome.runtime`
 * instead of a Native Messaging port of its own. The page opens no port to the relay and starts no relay: three tabs
 * are one connection, and a tab that opens Projects finds the companion already connected.
 *
 * The state is the worker's, as it says it (`status`, at once and on every change); `client()` gives a client of the
 * worker's current connection, whose calls cross the port and come back with their answers, the parts of a stream and
 * their errors in the API's form. The permission is asked here, from the click (Chrome takes a request only inside a
 * gesture); granted, the page says at once that it connects and tells the worker, whose state follows — connected, or
 * the extension started again first when the worker has no port's function yet (./connection.ts, `restart`).
 *
 * The worker sleeps when nothing keeps it (the companion's port does: Chrome 105+); its pages' ports then close, and
 * the page attaches again at once — which starts the worker again — keeping what it showed: a page that was connected
 * is `reconnecting` meanwhile, and a state the new worker says without the companion is `held`, as the worker itself
 * holds after a lost port (./connection.ts), so that an unsaved edit is not swapped for the demo. A call cut off with
 * the port is `not-running`, `interrupted`. A port that closes at once again and again waits a little longer each time.
 */
import { awaitsProfile, companionAnswers } from './backend';
import { realTimers } from './companion/timers';
import { CompanionError } from './types';
import type { ErrorCode } from './api/types.gen';
import type { ConnectionStatus } from './backend';
import type { CallOptions, CompanionClient, CompanionEventFrame, Timers, Welcome } from './companion/client';
import type { PageMessage, RelayPort, WorkerMessage } from './companion/relayWire';
import type { CompanionConnection } from './connection';
import type { PermissionGate } from './permission';

export interface RelayDeps {
  permission: PermissionGate;
  /** Opens a port to the worker (`chrome.runtime.connect`); throws when the extension is gone. */
  connect(): RelayPort;
  timers?: Timers;
  now?: () => number;
}

/** Pauses before attaching again after a port that lived less than `SHORT_MS`; the last repeats. */
export const ATTACH_AGAIN_MS: readonly number[] = [0, 500, 1_000, 2_000, 5_000];
const SHORT_MS = 1_000;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

interface Pending {
  resolve(result: unknown): void;
  reject(error: CompanionError): void;
  onStream?: (part: unknown) => void;
  stop?: () => void;
}

export const createRelayConnection = (deps: RelayDeps): CompanionConnection => {
  const timers = deps.timers ?? realTimers;
  const now = deps.now ?? Date.now;
  const statusListeners = new Set<(status: ConnectionStatus) => void>();
  const eventListeners = new Set<(event: CompanionEventFrame) => void>();
  let current: ConnectionStatus = { state: 'no-permission', connecting: true };
  let welcome: Welcome | null = null;
  let gen: string | null = null;
  let port: RelayPort | null = null;
  let disposed = false;
  let started = false;
  let attachedAt = 0;
  let shortLived = 0;
  let timer: unknown;
  let nextId = 1;
  const pending = new Map<number, Pending>();
  let waiters: { resolve(client: CompanionClient): void; reject(error: CompanionError): void }[] = [];
  let starters: ((status: ConnectionStatus) => void)[] = [];
  let client: (CompanionClient & { gen: string; end(): void }) | null = null;

  const holding = (): boolean => current.state === 'reconnecting' || current.held === true;
  const isConnected = (status: ConnectionStatus): boolean => !status.connecting && companionAnswers(status.state);

  const send = (message: PageMessage): boolean => {
    if (!port) return false;
    try {
      port.postMessage(message);
      return true;
    } catch {
      return false;
    }
  };

  /** A client of the worker's connection `of`; closed once the page hears of another, or loses its port. */
  const clientOf = (of: string, said: Welcome): CompanionClient & { gen: string; end(): void } => {
    let closed = false;
    const closeListeners = new Set<Parameters<CompanionClient['onClose']>[0]>();
    const made: CompanionClient & { gen: string; end(): void } = {
      gen: of,
      welcome: said,
      get closed() {
        return closed;
      },
      malformed: 0,
      call(method: string, params: unknown, { signal, onStream }: CallOptions = {}) {
        if (closed) return Promise.reject(new CompanionError('not-running', 'the connection to the companion closed'));
        if (signal?.aborted) return Promise.reject(new CompanionError('cancelled', 'the call was cancelled'));
        const id = nextId++;
        return new Promise((resolve, reject) => {
          const call: Pending = { resolve, reject, ...(onStream && { onStream }) };
          if (signal) {
            const abort = (): void => {
              if (!pending.delete(id)) return;
              send({ t: 'cancel', id });
              reject(new CompanionError('cancelled', 'the call was cancelled'));
            };
            signal.addEventListener('abort', abort, { once: true });
            call.stop = () => signal.removeEventListener('abort', abort);
          }
          pending.set(id, call);
          if (!send({ t: 'call', id, gen: of, method, params, stream: !!onStream })) {
            pending.delete(id);
            call.stop?.();
            reject(new CompanionError('not-running', 'the connection to the companion closed'));
          }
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
      close: () => made.end(),
      end() {
        if (closed) return;
        closed = true;
        for (const listener of [...closeListeners])
          listener({ kind: 'closed', message: 'the connection to the companion closed' }, null);
      },
    };
    return made;
  };

  const set = (next: ConnectionStatus): void => {
    if (disposed) return;
    current = next;
    if (!isConnected(next) || (client && client.gen !== gen)) {
      client?.end();
      client = null;
    }
    if (isConnected(next) && !client && gen && welcome) client = clientOf(gen, welcome);
    // A call waits while a handshake is under way or the port is being won back; it fails once the outcome is not one.
    if (!next.connecting && next.state !== 'reconnecting') {
      const settled = waiters;
      waiters = [];
      for (const w of settled)
        if (client) w.resolve(client);
        else w.reject(new CompanionError('not-running', `the companion is not connected (${next.state})`));
      const starting = starters;
      starters = [];
      for (const s of starting) s(next);
    }
    for (const listener of [...statusListeners]) listener(next);
  };

  const fail = (id: number, error: CompanionError): void => {
    const call = pending.get(id);
    if (!call) return;
    pending.delete(id);
    call.stop?.();
    call.reject(error);
  };

  const heard = (raw: unknown): void => {
    if (disposed || !isObject(raw)) return;
    const message = raw as WorkerMessage;
    switch (message.t) {
      case 'status': {
        let next = message.status;
        // A worker started again does not know what this page held: the page holds on to it itself.
        const serves = isConnected(next) && !awaitsProfile(next.state);
        if (!serves && next.state !== 'reconnecting' && !next.held && holding()) next = { ...next, held: true };
        if (message.welcome) welcome = message.welcome;
        else if (!next.held && next.state !== 'reconnecting') welcome = null;
        gen = message.gen;
        set(next);
        return;
      }
      case 'event':
        for (const listener of [...eventListeners])
          try {
            listener(message.event);
          } catch {
            // One listener's failure spoils no other.
          }
        return;
      case 'result': {
        const call = pending.get(message.id);
        if (!call) return;
        pending.delete(message.id);
        call.stop?.();
        call.resolve(message.result);
        return;
      }
      case 'error':
        return fail(
          message.id,
          new CompanionError(
            message.code as ErrorCode,
            message.message,
            message.data ? { ...message.data } : undefined,
          ),
        );
      case 'stream': {
        try {
          pending.get(message.id)?.onStream?.(message.part);
        } catch {
          // The page's listener failing spoils no answer.
        }
        return;
      }
    }
  };

  const attach = (): void => {
    if (disposed || port) return;
    let opened: RelayPort;
    try {
      opened = deps.connect();
    } catch (error) {
      // No worker to attach to (the extension reloaded or removed under the page, a host without one): the page settles
      // on what it can know itself — the permission — and says Chrome's words; nothing is tried again.
      const said = error instanceof Error ? error.message : String(error);
      void deps.permission.contains().then(held =>
        set(
          held
            ? holding() || isConnected(current)
              ? { state: 'not-running', connecting: false, detail: said, held: true }
              : { state: 'not-running', connecting: false, detail: said }
            : {
                state: 'no-permission',
                connecting: false,
                ...((holding() || isConnected(current)) && { held: true }),
              },
        ),
      );
      return;
    }
    port = opened;
    attachedAt = now();
    opened.onMessage.addListener(message => port === opened && heard(message));
    opened.onDisconnect.addListener(() => {
      if (port !== opened) return;
      port = null;
      lost();
    });
    if (started) send({ t: 'start' });
  };

  /** The worker went (asleep, or started again): what was sent is cut off, and the page attaches again. */
  const lost = (): void => {
    const cut = new CompanionError('not-running', 'the connection to the companion closed', { interrupted: true });
    for (const id of [...pending.keys()]) fail(id, cut);
    // Nothing was listed while the companion waited for the profile: there is nothing to hold, the page connects again.
    if (awaitsProfile(current.state) && !current.held) set({ ...current, connecting: true });
    else if (isConnected(current))
      set({
        state: 'reconnecting',
        connecting: false,
        ...(current.companion && { companion: current.companion }),
        ...(current.profile && { profile: current.profile }),
      });
    shortLived = now() - attachedAt < SHORT_MS ? shortLived + 1 : 0;
    const ms = ATTACH_AGAIN_MS[Math.min(shortLived, ATTACH_AGAIN_MS.length - 1)]!;
    timer = timers.set(() => {
      timer = undefined;
      attach();
    }, ms);
  };

  attach();

  return {
    status: () => current,
    onStatus(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    start() {
      started = true;
      send({ t: 'start' });
      if (!current.connecting && current.state !== 'reconnecting') return Promise.resolve(current);
      return new Promise(resolve => starters.push(resolve));
    },
    retry() {
      if (!disposed) send({ t: 'retry' });
    },
    async grant() {
      // First thing in the click: Chrome takes a request only inside the user's gesture.
      const granted = await deps.permission.request();
      if (!granted || disposed) return false;
      started = true;
      // Said at once, before the worker answers: it connects, or starts the extension again to (./connection.ts).
      if (!current.connecting && !isConnected(current)) {
        const asked: ConnectionStatus = { ...current, connecting: true };
        delete asked.restart;
        set(asked);
      }
      send({ t: 'granted' });
      return true;
    },
    client() {
      if (client && !client.closed && isConnected(current)) return Promise.resolve(client);
      if (current.connecting || current.state === 'reconnecting')
        return new Promise((resolve, reject) => waiters.push({ resolve, reject }));
      return Promise.reject(new CompanionError('not-running', `the companion is not connected (${current.state})`));
    },
    welcome: () => (isConnected(current) || holding() ? welcome : null),
    onEvent(listener) {
      eventListeners.add(listener);
      return () => eventListeners.delete(listener);
    },
    dispose() {
      if (disposed) return;
      if (timer !== undefined) timers.clear(timer);
      const gone = new CompanionError('not-running', 'the page left the section');
      for (const id of [...pending.keys()]) fail(id, gone);
      for (const w of waiters) w.reject(gone);
      waiters = [];
      client?.end();
      client = null;
      disposed = true;
      const was = port;
      port = null;
      try {
        was?.disconnect();
      } catch {
        // already closed
      }
      statusListeners.clear();
      eventListeners.clear();
    },
  };
};
