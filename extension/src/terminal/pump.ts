/**
 * The output pump (probe 3, «Поток 30 МБ»): the output of every pane, shown or not, waits in one queue in the order it
 * came and is fed to the module in slices of at most `FEED_SLICE_MS` of the page's clock, each slice a task of its own
 * (a MessageChannel's message: the page paints and takes keys between them). What a pane's core owes the program (the
 * answers to its queries) is taken after each piece and handed on — the page sends it only from the lead with input.
 * Each attachment gives back what was fed as credit (`terminal.ack`): at once when `ACK_MIN_BYTES` wait, else
 * `ACK_MAX_DELAY_MS` after the first byte not yet acknowledged; one acknowledgement in flight per attachment. While a
 * synchronized update stays open the module gets the page's clock every `SYNC_TICK_MS` until it is closed.
 * Step 25: the bytes a stream starts with that the session had already written (its replay, up to the start frame's
 * `end`) are fed with the pane's `pane_replay` on, so the program's old notifications wake no one; off once fed.
 * While the page is hidden (`hidden`: its Chrome tab is not seen, where Chrome calls a timer once a minute) no timer
 * waits: the credit goes back at `ACK_MIN_BYTES` and at the end of each task of the pump.
 *
 * The clock, the task and the timers come in `PumpDeps`, so a test counts tasks and moves a fake clock.
 */

/** Acknowledge at once when this many bytes were fed and not acknowledged. */
export const ACK_MIN_BYTES = 65_536;
/** … or this long after the first byte not acknowledged. */
export const ACK_MAX_DELAY_MS = 16;
/** A task of the pump feeds the module no longer than this (probe 3). */
export const FEED_SLICE_MS = 8;
/** While a synchronized update stays open, the module gets the page's clock this often (as the probe did). */
export const SYNC_TICK_MS = 50;

/** What the pump needs of the module. */
export interface PumpModule {
  paneFeed(pane: number, bytes: Uint8Array, now: number): boolean;
  paneReset(pane: number): void;
  paneTakeReplies(pane: number): Uint8Array;
  tick(now: number): boolean;
  /** Step 25: what is fed is a replay of what the session wrote before (its signals are not told). */
  paneReplay?(pane: number, replay: boolean): void;
}

export interface Timers {
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(timer: unknown): void;
}

export interface PumpDeps {
  module: PumpModule;
  ack(attachment: string, bytes: number): Promise<void>;
  /** What a pane's core answered the program, after a piece of its output. */
  replies(pane: number, bytes: Uint8Array): void;
  /** The page's clock, ms. */
  now(): number;
  /** Runs `task` as a task of its own. */
  schedule(task: () => void): void;
  timers: Timers;
  warn?: (what: string, error: unknown) => void;
  /** Step 25: the page is hidden — no acknowledgement waits for a timer. */
  hidden?(): boolean;
}

export interface Pump {
  /** The pane now shows the attachment's output, fed up to `fed`; up to `replayTo` it is the session's replay. */
  bind(pane: number, attachment: string, fed: number, replayTo?: number): void;
  /** A piece of the attachment's output, as it came. */
  output(attachment: string, bytes: Uint8Array): void;
  /** The attachment's output goes on from `to` (what lay between was not kept): the pane starts afresh there. */
  skip(attachment: string, to: number): void;
  /** Calls `then` once what came for the attachment so far was fed (its stream ended: the last screen first). */
  drain(attachment: string, then: () => void): void;
  /** The attachment is no longer shown: what waits for it goes, nothing more is acknowledged. */
  unbind(attachment: string): void;
  /** How far the attachment's output was fed (null: not bound). */
  fed(attachment: string): number | null;
  dispose(): void;
}

type Piece =
  | { attachment: string; bytes: Uint8Array }
  | { attachment: string; skipTo: number }
  | { attachment: string; then: () => void };

interface Stream {
  pane: number;
  fed: number;
  /** Fed with the pane's replay on until here; null: not a replay (any more). */
  replayTo: number | null;
  unacked: number;
  acking: boolean;
  timer: unknown;
}

/** A task through a MessageChannel: not clamped as a timer is, and after what the page has to do. */
export const channelTask = (): ((task: () => void) => void) => {
  let channel: MessageChannel | null = null;
  const tasks: Array<() => void> = [];
  return task => {
    if (!channel) {
      // Made at the first task: a page that never pumps holds no port.
      channel = new MessageChannel();
      channel.port1.onmessage = () => tasks.shift()?.();
    }
    tasks.push(task);
    channel.port2.postMessage(0);
  };
};

export const createPump = (deps: PumpDeps): Pump => {
  const { module, timers } = deps;
  const warn = deps.warn ?? (() => undefined);
  const streams = new Map<string, Stream>();
  const queue: Piece[] = [];
  let pumping = false;
  let ticking: unknown = null;
  let disposed = false;

  const replay = (stream: Stream, on: boolean): void => {
    try {
      module.paneReplay?.(stream.pane, on);
    } catch (error) {
      warn('mark the replay', error);
    }
  };
  /** The replay is over once the stream was fed up to its end. */
  const replayDone = (stream: Stream): void => {
    if (stream.replayTo === null || stream.fed < stream.replayTo) return;
    stream.replayTo = null;
    replay(stream, false);
  };

  const sendAck = (id: string, stream: Stream): void => {
    if (stream.timer !== null) {
      timers.clearTimeout(stream.timer);
      stream.timer = null;
    }
    if (stream.acking || stream.unacked === 0 || streams.get(id) !== stream) return;
    const bytes = stream.unacked;
    stream.unacked = 0;
    stream.acking = true;
    deps
      .ack(id, bytes)
      .catch(error => warn('acknowledge the output', error))
      .finally(() => {
        stream.acking = false;
        if (streams.get(id) !== stream) return;
        // Hidden, the end of this task is the time: what came meanwhile goes back now.
        if (deps.hidden?.()) sendAck(id, stream);
        else ackLater(id, stream);
      });
  };

  const ackLater = (id: string, stream: Stream): void => {
    if (stream.acking || stream.unacked === 0) return;
    if (stream.unacked >= ACK_MIN_BYTES) sendAck(id, stream);
    else if (stream.timer === null && !deps.hidden?.())
      stream.timer = timers.setTimeout(() => sendAck(id, stream), ACK_MAX_DELAY_MS);
  };

  const tickLater = (): void => {
    if (ticking !== null || disposed) return;
    ticking = timers.setTimeout(() => {
      ticking = null;
      try {
        if (module.tick(deps.now())) tickLater();
      } catch (error) {
        warn('give the module the clock', error);
      }
    }, SYNC_TICK_MS);
  };

  const feed = (piece: Piece): void => {
    const stream = streams.get(piece.attachment);
    if (!stream) return;
    if ('then' in piece) {
      piece.then();
      return;
    }
    if ('skipTo' in piece) {
      module.paneReset(stream.pane);
      stream.fed = piece.skipTo;
      replayDone(stream);
      return;
    }
    const open = module.paneFeed(stream.pane, piece.bytes, deps.now());
    stream.fed += piece.bytes.length;
    replayDone(stream);
    stream.unacked += piece.bytes.length;
    const replies = module.paneTakeReplies(stream.pane);
    if (replies.length > 0) deps.replies(stream.pane, replies);
    if (open) tickLater();
    ackLater(piece.attachment, stream);
  };

  const run = (): void => {
    if (disposed) return;
    const started = deps.now();
    while (queue.length > 0 && deps.now() - started < FEED_SLICE_MS) {
      const piece = queue.shift()!;
      try {
        feed(piece);
      } catch (error) {
        warn('feed a pane', error);
      }
    }
    // Hidden: what was fed in this task goes back at its end, not after a timer.
    if (deps.hidden?.()) for (const [id, stream] of streams) sendAck(id, stream);
    if (queue.length > 0) deps.schedule(run);
    else pumping = false;
  };

  const push = (piece: Piece): void => {
    if (!streams.has(piece.attachment) || disposed) return;
    queue.push(piece);
    if (!pumping) {
      pumping = true;
      deps.schedule(run);
    }
  };

  const unbind = (attachment: string): void => {
    const stream = streams.get(attachment);
    if (!stream) return;
    if (stream.timer !== null) timers.clearTimeout(stream.timer);
    if (stream.replayTo !== null) replay(stream, false);
    streams.delete(attachment);
  };

  return {
    bind(pane, attachment, fed, replayTo) {
      const replaying = replayTo !== undefined && replayTo > fed;
      const stream: Stream = {
        pane,
        fed,
        replayTo: replaying ? replayTo : null,
        unacked: 0,
        acking: false,
        timer: null,
      };
      streams.set(attachment, stream);
      if (replaying) replay(stream, true);
    },
    output: (attachment, bytes) => push({ attachment, bytes }),
    skip: (attachment, to) => push({ attachment, skipTo: to }),
    drain(attachment, then) {
      if (streams.has(attachment)) push({ attachment, then });
      else then();
    },
    unbind,
    fed: attachment => streams.get(attachment)?.fed ?? null,
    dispose() {
      disposed = true;
      for (const id of [...streams.keys()]) unbind(id);
      queue.length = 0;
      if (ticking !== null) timers.clearTimeout(ticking);
    },
  };
};
