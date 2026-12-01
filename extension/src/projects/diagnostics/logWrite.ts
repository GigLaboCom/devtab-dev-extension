/**
 * DRAFT of the companion's method `log.write` (docs: research/logging.md §3.6), typed by hand until the companion has
 * it (its stage Л2): the schema and the vectors the page is built against are ../api/drafts/, not the companion's
 * contract (../api/companion-api-v1/ stays its byte-for-byte copy). When the companion's contract carries the method,
 * scripts/contract-sync.mjs brings its own files and types, and this module and ../api/drafts/ go.
 *
 * The page sends only while the companion's `welcome.methods` lists `log.write` — which it does only while its
 * `[browser] accept` is on —, only over the Projects page's own connection.
 */
import type { DiagnosticRecord } from '../../shared/diagnostics/ring';
import type { CompanionLogLevel } from '../../shared/diagnostics/setting';

export const LOG_WRITE = 'log.write';

/** The most records in one batch. */
export const MAX_BATCH_RECORDS = 50;
/** The most a batch takes as JSON (the envelope's own words aside). */
export const MAX_BATCH_BYTES = 32 * 1024;
/** `visit`: random per page load. */
export const VISIT = /^[A-Za-z0-9_-]{8,16}$/;

export interface LogWriteParams {
  visit: string;
  records: DiagnosticRecord[];
}

export interface LogWriteResult {
  accepted: number;
  dropped: number;
  level: CompanionLogLevel;
  retryAfterMs?: number | null;
}

const LEVELS: readonly string[] = ['debug', 'info', 'warn', 'error', 'off'];

/** The answer, if it is in the draft's shape; null otherwise (then nothing is learnt from it). */
export const logWriteResult = (value: unknown): LogWriteResult | null => {
  const r = value as Partial<LogWriteResult> | null;
  if (typeof r !== 'object' || r === null || !LEVELS.includes(r.level as string)) return null;
  if (!Number.isSafeInteger(r.accepted) || !Number.isSafeInteger(r.dropped)) return null;
  const retry = r.retryAfterMs;
  return {
    accepted: r.accepted!,
    dropped: r.dropped!,
    level: r.level!,
    retryAfterMs: Number.isSafeInteger(retry) && retry! >= 0 ? retry! : null,
  };
};
