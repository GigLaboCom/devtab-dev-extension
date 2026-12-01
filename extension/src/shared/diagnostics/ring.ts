/**
 * Records waiting to be sent, in the page's memory (docs: research/logging.md §3.6): at most `RING_RECORDS` records or
 * `RING_BYTES` of JSON; when full, the oldest go first and are counted, and the count leaves with the next batch as a
 * record of its own (`log dropped {count}`). Taken out in batches no larger than the caller says; a batch the companion
 * could not take yet is put back in front.
 */
import type { BrowserLogContext } from '../../projects/api/types.gen';
import type { LogRecord } from '@extension/logger';

/**
 * Where a record was written: the Projects page, the service worker, the menu under the button, the editor's page (the
 * contract's `ctx`).
 */
export type LogContext = BrowserLogContext;

/**
 * A record with where it was written: what `log.write` carries (a `BrowserLogRecord` of the contract; the forwarder's
 * call is typed by the contract, so a record that no longer fits it stops the build).
 */
export type DiagnosticRecord = LogRecord & { ctx: LogContext };

export const RING_RECORDS = 500;
export const RING_BYTES = 256 * 1024;

const encoder = new TextEncoder();
/** A record's size as JSON, in UTF-8 bytes. */
export const sizeOf = (record: DiagnosticRecord): number => encoder.encode(JSON.stringify(record)).length;

/** The record that tells how many were dropped. */
export const droppedRecord = (count: number, ctx: LogContext, now: number): DiagnosticRecord => ({
  t: now,
  level: 'warn',
  cat: 'log',
  msg: 'log dropped',
  ctx,
  fields: { count },
});

export interface LogRing {
  push(record: DiagnosticRecord): void;
  /**
   * Takes the oldest records, at most `records` of them and `bytes` of JSON together (at least one, if any waits); a
   * count of dropped ones comes first as its record and is reset.
   */
  take(records: number, bytes: number, now: number): DiagnosticRecord[];
  /** Puts a batch that was not sent back in front (what does not fit any more is dropped and counted). */
  putBack(batch: readonly DiagnosticRecord[]): void;
  /** Counts records dropped elsewhere (a writer's of the session area): they leave with the same count. */
  countDropped(count: number): void;
  /** Keeps only the records that pass. */
  keep(passes: (record: DiagnosticRecord) => boolean): void;
  clear(): void;
  readonly size: number;
  readonly dropped: number;
}

/** `ctx`: where the ring is, named by its count of dropped records. */
export const createLogRing = (limits: { records?: number; bytes?: number; ctx?: LogContext } = {}): LogRing => {
  const maxRecords = limits.records ?? RING_RECORDS;
  const maxBytes = limits.bytes ?? RING_BYTES;
  let items: { record: DiagnosticRecord; size: number }[] = [];
  let bytes = 0;
  let dropped = 0;

  const trim = (): void => {
    while (items.length > maxRecords || (bytes > maxBytes && items.length > 0)) {
      const first = items.shift()!;
      bytes -= first.size;
      if (first.record.cat === 'log' && first.record.msg === 'log dropped')
        dropped += Number(first.record.fields?.count ?? 0);
      else dropped++;
    }
  };

  return {
    push(record) {
      const size = sizeOf(record);
      items.push({ record, size });
      bytes += size;
      trim();
    },
    take(records, budget, now) {
      const out: DiagnosticRecord[] = [];
      let used = 0;
      if (dropped > 0) {
        const record = droppedRecord(dropped, limits.ctx ?? 'page', now);
        out.push(record);
        used += sizeOf(record);
        dropped = 0;
      }
      while (items.length && out.length < records) {
        const next = items[0]!;
        if (out.length > 0 && used + next.size > budget) break;
        items.shift();
        bytes -= next.size;
        used += next.size;
        out.push(next.record);
      }
      return out;
    },
    putBack(batch) {
      const back = batch.map(record => ({ record, size: sizeOf(record) }));
      items = [...back, ...items];
      bytes += back.reduce((sum, item) => sum + item.size, 0);
      trim();
    },
    countDropped(count) {
      if (Number.isSafeInteger(count) && count > 0) dropped += count;
    },
    keep(passes) {
      items = items.filter(item => passes(item.record));
      bytes = items.reduce((sum, item) => sum + item.size, 0);
    },
    clear() {
      items = [];
      bytes = 0;
      dropped = 0;
    },
    get size() {
      return items.length;
    },
    get dropped() {
      return dropped;
    },
  };
};
