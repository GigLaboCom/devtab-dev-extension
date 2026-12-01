/**
 * The extension's diagnostics below the Projects section (docs: research/logging.md §3.6): the logger's records and
 * its sinks (seam `LogSink`, @extension/logger), the ring that holds records in memory, the page's setting, the session
 * area where the other parts keep their records (stage Л4), and what nobody caught.
 */
import { REMOTE_SLOT, catchUncaught, uncaughtEntry } from './install';
import { RING_RECORDS, createLogRing } from './ring';
import { SESSION_PREFIX, sessionLogSink, takeSessionLog } from './session';
import { DIAGNOSTICS_KEY, memoryDiagnosticsSetting, storedDiagnosticsSetting, thresholdOf } from './setting';
import {
  CATEGORY,
  argsRecord,
  categoryOf,
  cleanFields,
  cleanText,
  createDebug,
  eventRecord,
  recordOf,
  sendEntry,
  setLogSink,
} from '@extension/logger';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DiagnosticRecord } from './ring';
import type { SessionArea } from './session';
import type { LogEntry, LogLevel, LogRecord, LogSink } from '@extension/logger';

/** A home folder on macOS, put together so that no such path stands in the sources. */
const HOME_PATH = ['', 'Users', 'someone'].join('/');

const undo: (() => void)[] = [];
afterEach(() => {
  for (const u of undo.splice(0)) u();
  vi.useRealTimers();
});

const collecting = (): LogSink & { records: LogRecord[]; entries: LogEntry[] } => {
  const records: LogRecord[] = [];
  const entries: LogEntry[] = [];
  return { records, entries, write: e => void (entries.push(e), records.push(recordOf(e))) };
};

/** An event's entry, as `debug.event` makes it. */
const entry = (
  level: LogLevel,
  cat: string,
  msg: string,
  fields?: Record<string, unknown>,
  t = Date.now(),
): LogEntry => ({ t, level, event: { cat, msg, ...(fields && { fields }) } });

describe('a record leaves the page without the content of its arguments', () => {
  it('takes the first string as the message, an error by name and message, other values by their type', () => {
    const record = argsRecord('warn', 'extension:history', [
      'save the entry',
      new TypeError(`Failed to read ${HOME_PATH}/work/app.ts`),
      { secret: 'value' },
      [1, 2],
    ]);
    expect(record).toMatchObject({
      level: 'warn',
      cat: 'extension.history',
      msg: 'save the entry',
      fields: { errorName: 'TypeError', errorMessage: 'Failed to read ~/work/app.ts', argTypes: 'Object, Array' },
    });
    expect(JSON.stringify(record)).not.toContain('value');
  });

  it('masks tokens, credentials in addresses and fields named as secrets; escapes what a terminal would obey', () => {
    expect(cleanText('token ghp_abcdefghijklmnopqrstuvwxyz0123456789 used')).toBe('token *** used');
    expect(cleanText('https://user:pa55@example.invalid/repo.git')).toBe('https://***@example.invalid/repo.git');
    expect(cleanText('jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig')).toBe('jwt ***');
    expect(cleanText('a\u001b[31mred‮b\nc')).toBe('a\\u{1b}[31mred\\u{202e}b\\u{a}c');
    expect(cleanText('word '.repeat(60))).toHaveLength(200);
    expect(cleanFields({ apiToken: 'abc', password: 'p', ok: 1, Bad: 2, 'bad-name': 3, nested: { a: 1 } })).toEqual({
      apiToken: '***',
      password: '***',
      ok: 1,
      nested: 'Object',
    });
    expect(
      Object.keys(cleanFields(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`f${i}`, i])))!),
    ).toHaveLength(12);
  });

  it('makes a category of any scope', () => {
    expect(categoryOf('extension:tool-settings')).toBe('extension.tool_settings');
    expect(categoryOf('app:compare')).toBe('app.compare');
    expect(categoryOf('projects.autosave')).toBe('projects.autosave');
    expect(categoryOf('')).toBe('extension');
    expect(categoryOf('9:A:b:c:d:e')).toMatch(CATEGORY);
    expect(eventRecord('info', 'Not A Category!', 'x').cat).toMatch(CATEGORY);
  });
});

describe('the logger’s sinks (seam LogSink)', () => {
  it('hands each call to the sink in force of every slot; the console gets the arguments, a record never does', () => {
    const remote = collecting();
    undo.push(setLogSink(REMOTE_SLOT, remote));
    const debug = createDebug('extension:test');
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    undo.push(() => quiet.mockRestore());
    debug.warn('load the plans', new Error('offline'));
    debug.event('error', 'projects.autosave', 'save failed', { attempt: 2 });
    expect(remote.records.map(r => [r.level, r.cat, r.msg])).toEqual([
      ['warn', 'extension.test', 'load the plans'],
      ['error', 'projects.autosave', 'save failed'],
    ]);
    expect(remote.records[1]!.fields).toEqual({ attempt: 2 });
    expect(quiet).toHaveBeenCalledWith('[WARN] [extension:test]', 'load the plans', expect.any(Error));
  });

  it('puts the last sink set in force, and a part’s own default under it; the undo brings the previous back', () => {
    const first = collecting();
    const second = collecting();
    const below = collecting();
    const unsetFirst = setLogSink(REMOTE_SLOT, first);
    const unsetSecond = setLogSink(REMOTE_SLOT, second);
    const unsetBelow = setLogSink(REMOTE_SLOT, below, true);
    undo.push(unsetFirst, unsetSecond, unsetBelow);
    sendEntry(entry('info', 'a', 'one'));
    unsetSecond();
    sendEntry(entry('info', 'a', 'two'));
    unsetFirst();
    sendEntry(entry('info', 'a', 'three'));
    expect([first, second, below].map(s => s.records.map(r => r.msg))).toEqual([['two'], ['one'], ['three']]);
  });

  it('sends a record of what nobody caught to the sinks that keep records, not to the console', () => {
    const remote = collecting();
    undo.push(setLogSink(REMOTE_SLOT, remote));
    const console = collecting();
    undo.push(setLogSink('console', console));
    const target = new EventTarget();
    undo.push(catchUncaught(target));
    const error = new RangeError('bad index 7');
    target.dispatchEvent(
      Object.assign(new Event('error'), {
        error,
        message: error.message,
        filename: 'chrome-extension://x/a/b.js?v=1',
        lineno: 12,
      }),
    );
    target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new TypeError('Failed to fetch') }));
    expect(remote.records.map(r => [r.level, r.cat, r.msg, r.fields])).toEqual([
      [
        'error',
        'uncaught',
        'uncaught error',
        { errorName: 'RangeError', errorMessage: 'bad index 7', file: 'b.js', line: 12 },
      ],
      ['error', 'uncaught', 'unhandled rejection', { errorName: 'TypeError', errorMessage: 'Failed to fetch' }],
    ]);
    expect(console.records).toEqual([]);
    expect(recordOf(uncaughtEntry(Object.assign(new Event('unhandledrejection'), { reason: 'plain' })))).toMatchObject({
      msg: 'unhandled rejection',
      fields: { reasonType: 'string' },
    });
  });
});

describe('the ring in memory', () => {
  const record = (n: number, extra: Partial<DiagnosticRecord> = {}): DiagnosticRecord => ({
    t: n,
    level: 'warn',
    cat: 'test',
    msg: `record ${n}`,
    ctx: 'page',
    ...extra,
  });

  it('drops the oldest when full and says how many with the next batch', () => {
    const ring = createLogRing({ records: 3 });
    for (let i = 1; i <= 5; i++) ring.push(record(i));
    expect(ring.size).toBe(3);
    const batch = ring.take(50, 32 * 1024, 99);
    expect(batch.map(r => r.msg)).toEqual(['log dropped', 'record 3', 'record 4', 'record 5']);
    expect(batch[0]).toMatchObject({ cat: 'log', fields: { count: 2 }, t: 99 });
    expect(ring.take(50, 32 * 1024, 100)).toEqual([]);
  });

  it('takes no more than the batch allows, and puts a batch back in front', () => {
    const ring = createLogRing();
    for (let i = 1; i <= 120; i++) ring.push(record(i));
    const first = ring.take(50, 32 * 1024, 0);
    expect(first).toHaveLength(50);
    ring.putBack(first);
    expect(ring.take(50, 32 * 1024, 0)[0]!.msg).toBe('record 1');
    const big = createLogRing();
    for (let i = 1; i <= 10; i++) big.push(record(i, { msg: 'x'.repeat(200) }));
    expect(big.take(50, 600, 0).length).toBeLessThan(10);
    expect(RING_RECORDS).toBe(500);
  });

  it('holds at most 256 KiB', () => {
    const ring = createLogRing();
    for (let i = 0; i < 500; i++)
      ring.push(record(i, { fields: { a: 'y'.repeat(200), b: 'z'.repeat(200), c: 'w'.repeat(200) } }));
    expect(ring.size).toBeLessThan(500);
    expect(ring.dropped).toBeGreaterThan(0);
  });
});

describe('the page’s setting', () => {
  it('is Off by default and the stricter of the page and the companion wins', async () => {
    const kept: Record<string, unknown> = {};
    const area = {
      get: (key: string) => Promise.resolve({ [key]: kept[key] }),
      set: (items: Record<string, unknown>) => Promise.resolve(void Object.assign(kept, items)),
    } as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set'>;
    const setting = storedDiagnosticsSetting(() => area);
    expect(await setting.get()).toBe('off');
    await setting.set('warn');
    expect(kept[DIAGNOSTICS_KEY]).toBe('warn');
    expect(await setting.get()).toBe('warn');
    kept[DIAGNOSTICS_KEY] = 'loud';
    expect(await setting.get()).toBe('off');
    expect(thresholdOf('off', 'debug')).toBeNull();
    expect(thresholdOf('debug', 'off')).toBeNull();
    expect(thresholdOf('debug', 'warn')).toBe('warn');
    expect(thresholdOf('error', 'debug')).toBe('error');
    expect(thresholdOf('warn')).toBe('warn');
  });
});

describe('the session area: the other parts’ records (Л4)', () => {
  const memoryArea = (): SessionArea & { items: Record<string, unknown> } => {
    const items: Record<string, unknown> = {};
    return {
      items,
      get: (keys: unknown) =>
        Promise.resolve(keys === null ? { ...items } : Object.fromEntries([[keys as string, items[keys as string]]])),
      set: (more: Record<string, unknown>) =>
        Promise.resolve(void Object.assign(items, JSON.parse(JSON.stringify(more)))),
      remove: (keys: string | string[]) => Promise.resolve(void [keys].flat().forEach(k => delete items[k])),
      getBytesInUse: () => Promise.resolve(JSON.stringify(items).length),
    } as unknown as SessionArea & { items: Record<string, unknown> };
  };
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };

  it('keeps nothing while the setting is Off', async () => {
    const area = memoryArea();
    const sink = sessionLogSink({ ctx: 'worker', area, setting: memoryDiagnosticsSetting('off'), flushMs: 0 });
    await settle();
    sink.write(entry('error', 'uncaught', 'uncaught error'));
    await sink.flush();
    expect(area.items).toEqual({});
    sink.dispose();
  });

  it('writes chunks of its own by the setting, an error at once; the reader takes all of them, oldest first', async () => {
    vi.useFakeTimers();
    const area = memoryArea();
    const setting = memoryDiagnosticsSetting('warn');
    const worker = sessionLogSink({ ctx: 'worker', area, setting, writer: 'workerAAAA' });
    const popup = sessionLogSink({ ctx: 'popup', area, setting, writer: 'popupBBBBB' });
    await settle();
    worker.write(entry('info', 'licence', 'checked', undefined, 1));
    worker.write(entry('warn', 'licence', 'check failed', { code: 'offline' }, 2));
    popup.write(entry('error', 'menu', 'open failed', undefined, 3));
    await settle();
    // The error went at once; the warning waits for the pause.
    expect(Object.keys(area.items)).toEqual([`${SESSION_PREFIX}popupBBBBB.0`]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(Object.keys(area.items).sort()).toEqual([`${SESSION_PREFIX}popupBBBBB.0`, `${SESSION_PREFIX}workerAAAA.0`]);
    const taken = await takeSessionLog(area);
    expect(taken.records.map(r => [r.ctx, r.msg])).toEqual([
      ['worker', 'check failed'],
      ['popup', 'open failed'],
    ]);
    expect(area.items).toEqual({});
    expect(await takeSessionLog(area)).toEqual({ records: [], dropped: 0 });
    worker.dispose();
    popup.dispose();
  });

  it('keeps at most its own budget, dropping its oldest chunks and counting them', async () => {
    const area = memoryArea();
    const sink = sessionLogSink({
      ctx: 'page',
      area,
      setting: memoryDiagnosticsSetting('debug'),
      writer: 'pageCCCCCC',
    });
    await settle();
    for (let i = 0; i < 2_000; i++) {
      sink.write(entry('debug', 'start', 'drawn', { note: 'n '.repeat(95), n: i }, i));
      if (i % 100 === 99) await sink.flush();
    }
    await sink.flush();
    const size = JSON.stringify(area.items).length;
    expect(size).toBeLessThan(300 * 1024);
    const taken = await takeSessionLog(area);
    expect(taken.dropped).toBeGreaterThan(0);
    expect(taken.records.length + taken.dropped).toBeLessThanOrEqual(2_000);
    sink.dispose();
  });
});
