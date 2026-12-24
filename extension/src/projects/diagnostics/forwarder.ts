/**
 * The Projects page's diagnostics for the companion (docs: research/logging.md §3.6, stages Л3 and Л4): while the page
 * is open, its records — the logger's `remote` slot, in place of the session area the page uses elsewhere — wait in a
 * ring in memory (../../shared/diagnostics/ring.ts) and go to the companion in batches (`log.write`, ./logWrite.ts)
 * every `FLUSH_MS` or at once when `MAX_BATCH_RECORDS` wait, over the page's own connection: no new port,
 * no new relay. The records the other parts of the extension kept in the session area (../../shared/diagnostics/
 * session.ts) are taken when a companion that accepts records connects, and whenever more arrive while it stays
 * connected.
 *
 *   - Nothing is kept or sent while the page's setting is Off (the default), nor while the companion does not list
 *     `log.write` in its `welcome` (it does only with `[browser] accept` on): a page that knows it will not send keeps
 *     nothing. Before the first `welcome` the page keeps what passes, up to the ring's limits.
 *   - What is sent is the stricter of the page's setting and the level the companion's answer names; `off` in the
 *     answer stops the page until the next connection.
 *   - An answer with `retryAfterMs` (part of the batch was over the companion's rate and dropped by it): the next
 *     batch waits that long.
 *   - `rate-limited` (nothing written): the batch waits for the time the companion names, the pause doubling up to
 *     `MAX_BACKOFF_MS`; the connection lost: it waits for the next one; `disk-low`: the batch is dropped and nothing
 *     goes for `MAX_BACKOFF_MS`; `unknown-method`: the person turned it off — nothing more until the next connection.
 *     A batch the companion refuses otherwise is dropped — a record of the wrong shape must not come back forever
 *     (./logWrite.ts, `refusalOf`).
 *
 * The page never changes what the companion takes (D49): it only reads the level from the answer.
 */
import { LOG_WRITE, MAX_BATCH_RECORDS, logWriteResult, recordsBudget, refusalOf } from './logWrite';
import { REMOTE_SLOT } from '../../shared/diagnostics/install';
import { createLogRing } from '../../shared/diagnostics/ring';
import { randomId } from '../../shared/diagnostics/session';
import { thresholdOf } from '../../shared/diagnostics/setting';
import { companionAnswers } from '../backend';
import { realTimers } from '../companion/timers';
import { isCompanionError } from '../types';
import { passes, recordOf, setLogSink } from '@extension/logger';
import type { DiagnosticRecord, LogRing } from '../../shared/diagnostics/ring';
import type { CompanionLogLevel, DiagnosticsLevel, DiagnosticsSetting } from '../../shared/diagnostics/setting';
import type { ConnectionStatus } from '../backend';
import type { Timers, Welcome } from '../companion/client';
import type { CompanionConnection } from '../connection';
import type { LogWriteParams } from './logWrite';
import type { LogSink } from '@extension/logger';

/** How long records gather before a batch goes. */
export const FLUSH_MS = 2_000;
/** The longest pause after `rate-limited`; the pause after `disk-low`. */
export const MAX_BACKOFF_MS = 60_000;

/** Where the other parts' records wait, as the forwarder takes them. */
export interface KeptRecords {
  take(): Promise<{ records: DiagnosticRecord[]; dropped: number }>;
  /** Each time a part keeps more; the undo. */
  onKept(listener: () => void): () => void;
}

export interface DiagnosticsDeps {
  connection: Pick<CompanionConnection, 'status' | 'onStatus' | 'client' | 'welcome'>;
  setting: DiagnosticsSetting;
  /** The other parts' records (stage Л4); absent: only the page's own. */
  kept?: KeptRecords;
  /** Puts the page's sink in force; the undo. Default: the logger's `remote` slot. */
  install?: (sink: LogSink) => () => void;
  ring?: LogRing;
  timers?: Timers;
  now?: () => number;
  /** This page load's id (`visit`); default: random. */
  visit?: string;
  flushMs?: number;
}

export interface CompanionDiagnostics {
  /** Sends what waits now, if it may. */
  flush(): Promise<void>;
  dispose(): void;
}

/** `log.write` is answered before the browser's profile is chosen too. */
const isConnected = (status: ConnectionStatus): boolean =>
  !status.connecting && (companionAnswers(status.state) || status.state === 'paused');

export const companionDiagnostics = (deps: DiagnosticsDeps): CompanionDiagnostics => {
  const { connection } = deps;
  const timers = deps.timers ?? realTimers;
  const now = deps.now ?? Date.now;
  const ring = deps.ring ?? createLogRing();
  const visit = deps.visit ?? randomId();
  const flushMs = deps.flushMs ?? FLUSH_MS;
  const budget = recordsBudget(visit);

  let send: DiagnosticsLevel | null = null;
  let companion: CompanionLogLevel | null = null;
  let offer: 'unknown' | 'yes' | 'no' = 'unknown';
  let welcome: Welcome | null = null;
  let waitUntil = 0;
  let backoff = 0;
  let sending = false;
  let taking = false;
  let timer: unknown;
  let disposed = false;

  const threshold = (): ReturnType<typeof thresholdOf> =>
    offer === 'no' ? null : thresholdOf(send ?? 'debug', companion);
  const connected = (): boolean => isConnected(connection.status());
  /** Drops what no longer passes (nothing passes: everything). */
  const refilter = (): void => {
    const at = threshold();
    if (at === null) ring.clear();
    else ring.keep(r => passes(r.level, at));
  };

  const stopTimer = (): void => {
    if (timer !== undefined) timers.clear(timer);
    timer = undefined;
  };
  const schedule = (ms?: number): void => {
    if (disposed || offer !== 'yes' || (ring.size === 0 && ring.dropped === 0)) return;
    const wanted = ms ?? (ring.size >= MAX_BATCH_RECORDS ? 0 : flushMs);
    // A batch already on its way after the usual pause stays on its way, unless something sooner is asked.
    if (timer !== undefined && wanted === flushMs) return;
    stopTimer();
    timer = timers.set(
      () => {
        timer = undefined;
        void flush();
      },
      Math.max(wanted, waitUntil - now(), 0),
    );
  };

  const flush = async (): Promise<void> => {
    if (disposed || sending || offer !== 'yes' || !connected()) return;
    if (ring.size === 0 && ring.dropped === 0) return;
    if (now() < waitUntil) return schedule(waitUntil - now());
    sending = true;
    const batch = ring.take(MAX_BATCH_RECORDS, budget, now());
    try {
      const client = await connection.client();
      const params: LogWriteParams = { visit, records: batch };
      const answer = logWriteResult(await client.call(LOG_WRITE, params));
      backoff = 0;
      if (answer) {
        companion = answer.level;
        // Part of the batch was over the companion's rate: it dropped that part (and counted it); the next waits.
        if (answer.retryAfterMs) waitUntil = now() + answer.retryAfterMs;
        refilter();
      }
    } catch (error) {
      const refused = isCompanionError(error) ? error : null;
      switch (refused ? refusalOf(refused.code) : 'drop') {
        case 'again': {
          ring.putBack(batch);
          const asked = refused?.data?.retryAfterMs;
          backoff = Math.min(Math.max(backoff * 2, typeof asked === 'number' ? asked : 1_000, 1_000), MAX_BACKOFF_MS);
          waitUntil = now() + backoff;
          break;
        }
        case 'later':
          ring.putBack(batch);
          break;
        case 'pause':
          waitUntil = now() + MAX_BACKOFF_MS;
          break;
        case 'stop':
          offer = 'no';
          ring.clear();
          break;
        case 'drop':
          break;
      }
    } finally {
      sending = false;
    }
    schedule();
  };

  /** The other parts' records, into the ring (what passes). */
  const take = async (): Promise<void> => {
    if (!deps.kept || taking || offer !== 'yes' || disposed) return;
    taking = true;
    try {
      const { records, dropped } = await deps.kept.take();
      const at = threshold();
      if (at === null || disposed) return;
      ring.countDropped(dropped);
      for (const record of records) if (passes(record.level, at)) ring.push(record);
    } finally {
      taking = false;
    }
    schedule();
  };

  const follow = (status: ConnectionStatus): void => {
    const current = connection.welcome();
    if (isConnected(status) && current) {
      offer = current.methods.includes(LOG_WRITE) ? 'yes' : 'no';
      if (current !== welcome) {
        // A new connection: the companion's level is said again by its first answer.
        welcome = current;
        companion = null;
        backoff = 0;
        waitUntil = 0;
      }
      refilter();
      if (offer === 'yes') {
        void take();
        schedule(0);
      }
      return;
    }
    // No companion behind the page (not held): nothing is kept for one.
    if (!current && !status.connecting && status.state !== 'reconnecting') {
      offer = 'no';
      ring.clear();
    }
  };

  const sink: LogSink = {
    write(entry) {
      const at = threshold();
      if (disposed || at === null || !passes(entry.level, at)) return;
      ring.push({ ...recordOf(entry), ctx: 'page' });
      schedule();
    },
  };

  const known = (level: DiagnosticsLevel): void => {
    send = level;
    refilter();
    if (level !== 'off') void take();
  };
  void deps.setting.get().then(level => send === null && !disposed && known(level));
  const undoSetting = deps.setting.subscribe?.(known);
  const undoStatus = connection.onStatus(follow);
  const undoKept = deps.kept?.onKept(() => void take());
  const undoSink = (deps.install ?? (s => setLogSink(REMOTE_SLOT, s)))(sink);
  follow(connection.status());

  return {
    flush,
    dispose() {
      if (disposed) return;
      disposed = true;
      stopTimer();
      undoSink();
      undoStatus();
      undoSetting?.();
      undoKept?.();
      ring.clear();
    },
  };
};
