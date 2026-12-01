/**
 * The companion's method `log.write` as the page uses it (docs: research/logging.md §3.6): its types come from the
 * companion's contract (../api/companion-api-v1/methods/log.write.schema.json, ../api/types.gen.ts); here are the
 * limits the page keeps to, the reading of the answer, and what the page does with each refusal.
 *
 * The companion lists `log.write` in `welcome.methods` only while the person turned it on (`devtab log browser on`,
 * `[browser] accept`); otherwise it answers `unknown-method`. The page sends only over the Projects page's own
 * connection.
 */
import type { LogWriteResult } from '../api/types.gen';

export type {
  BrowserLogAccepts,
  BrowserLogContext,
  BrowserLogRecord,
  LogWriteParams,
  LogWriteResult,
} from '../api/types.gen';

export const LOG_WRITE = 'log.write';

/** The most records in one batch (the schema's `records.maxItems`). */
export const MAX_BATCH_RECORDS = 50;
/** The most the whole of `params` takes as JSON (UTF-8 bytes); a larger batch is refused (`invalid-params`). */
export const MAX_BATCH_BYTES = 32 * 1024;
/** `visit`: random per page load (the schema's pattern). */
export const VISIT = /^[A-Za-z0-9_-]{8,16}$/;

/**
 * What the records of a batch may take together as JSON: `MAX_BATCH_BYTES` less the rest of `params` — the visit, the
 * words around the records and a comma between each two.
 */
export const recordsBudget = (visit: string): number =>
  MAX_BATCH_BYTES - JSON.stringify({ visit, records: [] }).length - (MAX_BATCH_RECORDS - 1);

const LEVELS: readonly string[] = ['debug', 'info', 'warn', 'error', 'off'];
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

/** The answer, if it is in the contract's shape; null otherwise (then nothing is learnt from it). */
export const logWriteResult = (value: unknown): LogWriteResult | null => {
  const r = value as Partial<LogWriteResult> | null;
  if (typeof r !== 'object' || r === null || !LEVELS.includes(r.level as string)) return null;
  if (!isCount(r.accepted) || !isCount(r.dropped)) return null;
  return {
    accepted: r.accepted,
    dropped: r.dropped,
    level: r.level!,
    retryAfterMs: isCount(r.retryAfterMs) ? r.retryAfterMs : null,
  };
};

/**
 * What the page does with a batch the companion refused, by the error's code:
 *
 *   - `again` — `rate-limited` (no room left in the companion's bucket, nothing written): the batch goes back in front
 *     and waits for the time the error names;
 *   - `later` — `not-running`, `cancelled` (the connection went): the batch waits for the next connection;
 *   - `pause` — `disk-low` (the companion's disk is below its floor, nothing written): the batch is dropped — the
 *     companion counts it under `disk` in its own summary — and nothing is sent for `MAX_BACKOFF_MS`: the page cannot
 *     free the disk, and the records gathering meanwhile matter more than the old ones;
 *   - `stop` — `unknown-method` (the person turned it off): nothing more is kept or sent until the next connection;
 *   - `drop` — anything else (`invalid-params`, `internal`, …): the batch is dropped; sent again it would be refused
 *     again.
 */
export type Refusal = 'again' | 'later' | 'pause' | 'stop' | 'drop';

export const refusalOf = (code: string): Refusal => {
  switch (code) {
    case 'rate-limited':
      return 'again';
    case 'not-running':
    case 'cancelled':
      return 'later';
    case 'disk-low':
      return 'pause';
    case 'unknown-method':
      return 'stop';
    default:
      return 'drop';
  }
};
