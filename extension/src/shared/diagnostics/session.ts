/**
 * Records of the parts of the extension that do not talk to the companion — the service worker, the menu under the
 * button, the main page outside Projects, the editor's page — kept for it in `chrome.storage.session` (docs:
 * research/logging.md §3.6, stage Л4): the browser's memory, never the profile's disk, gone when the browser closes.
 * The Projects page takes them when it connects to a companion that accepts records, and while it stays connected
 * (src/projects/diagnostics).
 *
 * Each writer (one per page or worker) writes chunks of its own that it never changes — `log.<writer>.<n>`: `{ ctx,
 * records, dropped }` —, so two writers never race for one key, and the reader removes exactly the chunks it read. A
 * writer keeps at most `WRITER_BYTES` of its own (its oldest chunks go first, counted), writes nothing while the area
 * holds more than `SESSION_BYTES`, and writes only what passes the page's setting (./setting.ts): with the setting Off,
 * nothing at all.
 */
import { thresholdOf } from './setting';
import { passes, recordOf } from '@extension/logger';
import type { DiagnosticRecord, LogContext } from './ring';
import type { DiagnosticsLevel, DiagnosticsSetting } from './setting';
import type { LogRecord, LogSink } from '@extension/logger';

export const SESSION_PREFIX = 'log.';
/** The most the records of every writer take of the session area. */
export const SESSION_BYTES = 1024 * 1024;
/** The most one writer keeps. */
export const WRITER_BYTES = 256 * 1024;
/** How long a writer gathers records before it writes them (an error is written at once). */
export const SESSION_FLUSH_MS = 1_000;
/** What a writer holds while it has not read the setting yet. */
const EARLY_RECORDS = 50;

export type SessionArea = Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'> &
  Partial<Pick<chrome.storage.StorageArea, 'getBytesInUse'>>;

interface Chunk {
  ctx: LogContext;
  records: LogRecord[];
  dropped?: number;
}

const CONTEXTS: readonly string[] = ['page', 'worker', 'popup', 'viewer'];
const LEVELS: readonly string[] = ['debug', 'info', 'warn', 'error'];

const isRecord = (value: unknown): value is LogRecord => {
  const r = value as Partial<LogRecord> | null;
  return (
    typeof r === 'object' &&
    r !== null &&
    Number.isFinite(r.t) &&
    LEVELS.includes(r.level as string) &&
    typeof r.cat === 'string' &&
    typeof r.msg === 'string'
  );
};

const chunkOf = (value: unknown): Chunk | null => {
  const c = value as Partial<Chunk> | null;
  if (typeof c !== 'object' || c === null || !CONTEXTS.includes(c.ctx as string) || !Array.isArray(c.records))
    return null;
  return {
    ctx: c.ctx as LogContext,
    records: c.records.filter(isRecord),
    ...(Number.isSafeInteger(c.dropped) && c.dropped! > 0 && { dropped: c.dropped! }),
  };
};

/** A writer's name: random, for this page load. */
export const randomId = (length = 12): string => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => alphabet[b & 63]).join('');
};

export interface SessionWriterDeps {
  ctx: LogContext;
  area: SessionArea;
  setting: DiagnosticsSetting;
  /** This writer's name; default: random. */
  writer?: string;
  flushMs?: number;
}

export interface SessionLogSink extends LogSink {
  /** Writes what is gathered now. */
  flush(): Promise<void>;
  dispose(): void;
}

/** The sink of a part that keeps its records for the companion. */
export const sessionLogSink = (deps: SessionWriterDeps): SessionLogSink => {
  const writer = deps.writer ?? randomId();
  const flushMs = deps.flushMs ?? SESSION_FLUSH_MS;
  let send: DiagnosticsLevel | null = null;
  let pending: LogRecord[] = [];
  let dropped = 0;
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> = Promise.resolve();
  const own: { key: string; size: number; records: number }[] = [];
  let ownBytes = 0;

  const threshold = (): ReturnType<typeof thresholdOf> => (send === null ? 'debug' : thresholdOf(send));

  const known = (level: DiagnosticsLevel): void => {
    send = level;
    const at = threshold();
    pending = at === null ? [] : pending.filter(r => passes(r.level, at));
    if (pending.length) schedule(false);
  };
  void deps.setting.get().then(level => send === null && known(level));
  const undo = deps.setting.subscribe?.(known);

  const write = async (): Promise<void> => {
    if (!pending.length) return;
    const chunk: Chunk = { ctx: deps.ctx, records: pending, ...(dropped > 0 && { dropped }) };
    const count = pending.length + dropped;
    pending = [];
    dropped = 0;
    const size = JSON.stringify(chunk).length;
    try {
      const used = (await deps.area.getBytesInUse?.(null)) ?? 0;
      if (used + size > SESSION_BYTES) {
        dropped += count;
        return;
      }
      const key = `${SESSION_PREFIX}${writer}.${seq++}`;
      await deps.area.set({ [key]: chunk });
      own.push({ key, size, records: chunk.records.length });
      ownBytes += size;
      const gone: string[] = [];
      while (ownBytes > WRITER_BYTES && own.length > 1) {
        const oldest = own.shift()!;
        ownBytes -= oldest.size;
        dropped += oldest.records;
        gone.push(oldest.key);
      }
      // A chunk the reader took already is simply not there.
      if (gone.length) await deps.area.remove(gone);
    } catch {
      dropped += count;
    }
  };

  const flush = (): Promise<void> => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    writing = writing.then(write, write);
    return writing;
  };

  const schedule = (now: boolean): void => {
    if (send === null) return;
    if (now) return void flush();
    timer ??= setTimeout(() => void flush(), flushMs);
  };

  return {
    write(entry) {
      const at = threshold();
      if (at === null || !passes(entry.level, at)) return;
      const record = recordOf(entry);
      pending.push(record);
      if (send === null) {
        if (pending.length > EARLY_RECORDS) pending.shift();
        return;
      }
      schedule(record.level === 'error');
    },
    flush,
    dispose() {
      undo?.();
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    },
  };
};

/**
 * Takes every part's records out of the session area: the records with where each was written, oldest first, and how
 * many the writers dropped. The chunks read are removed; a failure reads nothing.
 */
export const takeSessionLog = async (area: SessionArea): Promise<{ records: DiagnosticRecord[]; dropped: number }> => {
  try {
    const all = (await area.get(null)) as Record<string, unknown>;
    const keys = Object.keys(all).filter(k => k.startsWith(SESSION_PREFIX));
    if (!keys.length) return { records: [], dropped: 0 };
    await area.remove(keys);
    let dropped = 0;
    const records: DiagnosticRecord[] = [];
    for (const key of keys) {
      const chunk = chunkOf(all[key]);
      if (!chunk) continue;
      dropped += chunk.dropped ?? 0;
      for (const record of chunk.records) records.push({ ...record, ctx: chunk.ctx });
    }
    records.sort((a, b) => a.t - b.t);
    return { records, dropped };
  } catch {
    return { records: [], dropped: 0 };
  }
};

type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/** Each new chunk any part writes to the session area; the undo. */
export const onSessionLog = (events: StorageEvents | null, listener: () => void): (() => void) => {
  if (!events) return () => undefined;
  const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
    if (name !== 'session') return;
    if (
      Object.entries(changes).some(([key, change]) => key.startsWith(SESSION_PREFIX) && change.newValue !== undefined)
    )
      listener();
  };
  events.addListener(on);
  return () => events.removeListener(on);
};

/** The other parts' records as the Projects page takes them: Chrome's session area, or none where there is none. */
export const chromeKeptRecords = (): {
  take(): Promise<{ records: DiagnosticRecord[]; dropped: number }>;
  onKept(listener: () => void): () => void;
} => {
  const area = typeof chrome !== 'undefined' && chrome.storage?.session ? chrome.storage.session : null;
  return {
    take: () => (area ? takeSessionLog(area) : Promise.resolve({ records: [], dropped: 0 })),
    onKept: listener => onSessionLog(area && chrome.storage.onChanged ? chrome.storage.onChanged : null, listener),
  };
};
