/**
 * What the page types into its sessions: a queue for each attachment, in order, sent in pieces of at most the
 * companion's `maxInputBytes` (a paste of 150 000 bytes is three calls), one call in flight per attachment — what
 * comes meanwhile joins the queue and goes with the next piece. `rate-limited` sends the same piece again after the
 * `retryAfterMs` it names, the rest waiting behind it; `session-gone` drops the queue and says so (the pane shows that
 * the session ended). Before the first piece after a pause in typing — the queue was empty — the page is told (it
 * brings the pane's view back from its history).
 */
import { isCompanionError } from '../projects/types';
import type { Timers } from './pump';

/** A wait the companion's `rate-limited` did not name (it always does: the contract's field). */
const RETRY_UNNAMED_MS = 1_000;

export interface InputDeps {
  input(attachment: string, data: Uint8Array): Promise<void>;
  /** The companion's `maxInputBytes` now. */
  maxBytes(): number;
  timers: Timers;
  /** The first piece after a pause in typing is about to go. */
  onStart(attachment: string): void;
  /** The session is gone: its queue was dropped. */
  onGone(attachment: string): void;
  warn?: (what: string, error: unknown) => void;
}

export interface InputQueue {
  /** `typed`: the person's keys (not the terminal's answers or the mouse's reports): after a pause, the page is told. */
  send(attachment: string, bytes: Uint8Array, typed?: boolean): void;
  /** Drops what waits for the attachment (it ended, or the page let it go). */
  drop(attachment: string): void;
  dispose(): void;
}

interface Queue {
  pieces: Uint8Array[];
  inFlight: boolean;
  retry: unknown;
}

const retryAfter = (error: unknown): number => {
  const ms = isCompanionError(error) ? error.data?.['retryAfterMs'] : undefined;
  return typeof ms === 'number' && Number.isFinite(ms) && ms >= 0 ? ms : RETRY_UNNAMED_MS;
};

/** The first `most` bytes of the queue, taken out of it. */
const take = (queue: Queue, most: number): Uint8Array => {
  const size = Math.min(
    most,
    queue.pieces.reduce((n, piece) => n + piece.length, 0),
  );
  const chunk = new Uint8Array(size);
  let filled = 0;
  while (filled < size) {
    const piece = queue.pieces[0]!;
    const room = size - filled;
    if (piece.length <= room) {
      chunk.set(piece, filled);
      filled += piece.length;
      queue.pieces.shift();
    } else {
      chunk.set(piece.subarray(0, room), filled);
      filled += room;
      queue.pieces[0] = piece.subarray(room);
    }
  }
  return chunk;
};

export const createInput = (deps: InputDeps): InputQueue => {
  const warn = deps.warn ?? (() => undefined);
  const queues = new Map<string, Queue>();

  const go = (id: string, queue: Queue, chunk: Uint8Array): void => {
    queue.inFlight = true;
    deps.input(id, chunk).then(
      () => {
        queue.inFlight = false;
        next(id, queue);
      },
      (error: unknown) => {
        queue.inFlight = false;
        if (queues.get(id) !== queue) return;
        if (isCompanionError(error, 'rate-limited')) {
          queue.retry = deps.timers.setTimeout(() => {
            queue.retry = null;
            if (queues.get(id) === queue) go(id, queue, chunk);
          }, retryAfter(error));
          return;
        }
        if (isCompanionError(error, 'session-gone')) {
          queues.delete(id);
          deps.onGone(id);
          return;
        }
        warn('type into the session', error);
        next(id, queue);
      },
    );
  };

  const next = (id: string, queue: Queue): void => {
    if (queues.get(id) !== queue || queue.inFlight || queue.retry !== null) return;
    if (queue.pieces.length === 0) {
      queues.delete(id);
      return;
    }
    go(id, queue, take(queue, Math.max(1, deps.maxBytes())));
  };

  const drop = (id: string): void => {
    const queue = queues.get(id);
    if (!queue) return;
    if (queue.retry !== null) deps.timers.clearTimeout(queue.retry);
    queues.delete(id);
  };

  return {
    send(id, bytes, typed = true) {
      if (bytes.length === 0) return;
      let queue = queues.get(id);
      if (!queue) {
        queue = { pieces: [], inFlight: false, retry: null };
        queues.set(id, queue);
        if (typed) deps.onStart(id);
      }
      queue.pieces.push(bytes);
      next(id, queue);
    },
    drop,
    dispose() {
      for (const id of [...queues.keys()]) drop(id);
    },
  };
};
