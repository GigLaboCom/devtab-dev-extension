/**
 * Seam `ProjectMemory` (./projectMemory.ts; docs: specs/project-switching.md §2, §4): the same contract for both
 * implementations — the page's memory alone and the page's memory over chrome.storage.local — then what only the
 * stored one does: one write 500 ms after the last change, the flush, the round trip into a new page, the 32 KiB
 * bound, a bad record dropped, and what never reaches the disk (the commit message, the query, the log's filters).
 */
import {
  DISK_DELAY_MS,
  DISK_LIMIT_BYTES,
  LIMITS,
  STATE_PREFIX,
  diskPiecesOf,
  diskRecordOf,
  pageProjectMemory,
  storedProjectMemory,
} from './projectMemory';
import { fakeStorage } from '../test/fakes';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectMemory, ProjectRecord } from './projectMemory';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const RECORD: ProjectRecord = {
  file: { path: 'src/main.ts', view: 'file' },
  recent: [{ path: 'src/main.ts', line: 41, column: 7 }],
  expanded: ['', 'src'],
  chosen: [['src/main.ts', 'diff']],
  commit: {
    selected: 'a.ts',
    checks: [['a.ts', [0, 2]]],
    seen: ['a.ts'],
    byFolder: true,
    collapsed: [],
    message: 'Fix it',
  },
  search: { pattern: 'TODO', regex: false, matchCase: true, word: false, includeIgnored: false, ran: true },
  log: { scope: { kind: 'project' }, text: 'fix', author: 'ann', selected: 'abc123' },
  back: [{ path: 'src/a.ts', line: 3, column: 0 }],
};

const IMPLEMENTATIONS: Record<string, () => ProjectMemory> = {
  page: () => pageProjectMemory(),
  stored: () => storedProjectMemory({ area: () => fakeStorage().area }),
};

describe.each(Object.entries(IMPLEMENTATIONS))('contract: %s', (_, make) => {
  it('a project never seen is empty; what is put is got back, piece by piece', async () => {
    const memory = make();
    expect(memory.get('p_a')).toEqual({});
    expect(await memory.load('p_a')).toEqual({});
    memory.put('p_a', RECORD);
    expect(memory.get('p_a')).toEqual(RECORD);
    memory.put('p_a', { expanded: [''] });
    expect(memory.get('p_a')).toEqual({ ...RECORD, expanded: [''] });
  });

  it('projects are apart: one project’s pieces are not another’s', () => {
    const memory = make();
    memory.put('p_a', { expanded: ['src'] });
    memory.put('p_b', { expanded: ['lib'] });
    expect(memory.get('p_a').expanded).toEqual(['src']);
    expect(memory.get('p_b').expanded).toEqual(['lib']);
  });

  it('lists are bounded: recent files, folders, the back stack, a long query and message cut', () => {
    const memory = make();
    memory.put('p_a', {
      recent: Array.from({ length: 50 }, (_, i) => ({ path: `f${i}`, line: 0, column: 0 })),
      expanded: Array.from({ length: 500 }, (_, i) => `d${i}`),
      back: Array.from({ length: 80 }, (_, i) => ({ path: `f${i}`, line: 0, column: 0 })),
      search: { ...RECORD.search!, pattern: 'x'.repeat(5_000) },
      commit: { ...RECORD.commit!, message: 'm'.repeat(100_000) },
    });
    const got = memory.get('p_a');
    expect(got.recent).toHaveLength(LIMITS.recent);
    expect(got.recent![0]!.path).toBe('f0');
    expect(got.expanded).toHaveLength(LIMITS.expanded);
    expect(got.back!.length).toBeLessThanOrEqual(LIMITS.back);
    expect(got.search!.pattern.length).toBeLessThanOrEqual(LIMITS.query);
    expect(got.commit!.message.length).toBeLessThanOrEqual(LIMITS.message);
  });

  it('forget: the project is as never seen', async () => {
    const memory = make();
    memory.put('p_a', RECORD);
    await memory.forget('p_a');
    expect(memory.get('p_a')).toEqual({});
  });
});

describe('the stored memory (chrome.storage.local)', () => {
  const stored = () => {
    const storage = fakeStorage();
    const set = vi.spyOn(storage.area, 'set');
    const memory = storedProjectMemory({ area: () => storage.area });
    return { storage, set, memory };
  };

  it('one write 500 ms after the last of several changes', async () => {
    const { set, memory } = stored();
    for (let i = 0; i < 5; i++) memory.put('p_a', { expanded: ['', `d${i}`] });
    await vi.advanceTimersByTimeAsync(DISK_DELAY_MS - 1);
    expect(set).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('only the page’s pieces changed: nothing is written', async () => {
    const { set, memory } = stored();
    memory.put('p_a', {
      commit: RECORD.commit!,
      search: RECORD.search!,
      log: RECORD.log!,
      chosen: RECORD.chosen!,
      back: RECORD.back!,
    });
    await vi.advanceTimersByTimeAsync(DISK_DELAY_MS * 4);
    memory.flush();
    expect(set).not.toHaveBeenCalled();
  });

  it('privacy: on the disk only the open file, the recent files’ places and the open folders — never the message, the query, the filters', async () => {
    const { storage, memory } = stored();
    memory.put('p_a', RECORD);
    memory.flush();
    const disk = storage.rows.get(STATE_PREFIX + 'p_a') as Record<string, unknown>;
    expect(Object.keys(disk).sort()).toEqual(['expanded', 'file', 'recent', 'version']);
    const text = JSON.stringify(disk);
    for (const secret of ['Fix it', 'TODO', 'ann', 'abc123', 'a.ts']) expect(text).not.toContain(secret);
  });

  it('round trip: a new page reads the open file, the recent carets and the folders back', async () => {
    const { storage, memory } = stored();
    memory.put('p_a', RECORD);
    memory.flush();
    const next = storedProjectMemory({ area: () => storage.area });
    expect(await next.load('p_a')).toEqual({ file: RECORD.file, recent: RECORD.recent, expanded: RECORD.expanded });
  });

  it('what the page changed before the disk answered wins over the disk', async () => {
    const { storage, memory } = stored();
    memory.put('p_a', { expanded: ['', 'old'] });
    memory.flush();
    const next = storedProjectMemory({ area: () => storage.area });
    next.put('p_a', { expanded: ['', 'new'] });
    expect((await next.load('p_a')).expanded).toEqual(['', 'new']);
  });

  it('a record of another version or shape is dropped whole', async () => {
    const { storage, memory } = stored();
    await storage.area.set({ [STATE_PREFIX + 'p_a']: { version: 9, file: 'x' } });
    expect(await memory.load('p_a')).toEqual({});
    expect(storage.rows.has(STATE_PREFIX + 'p_a')).toBe(false);
    expect(diskPiecesOf('nonsense')).toBeNull();
    // A bad entry of a good record is skipped alone.
    expect(diskPiecesOf({ version: 1, recent: [{ path: 3 }] })).toEqual({ recent: [] });
  });

  it('a record over 32 KiB: its lists are cut until it fits', () => {
    const long = 'd/'.repeat(1_000);
    const record: ProjectRecord = {
      file: { path: 'a', view: 'file' },
      recent: Array.from({ length: LIMITS.recent }, (_, i) => ({ path: `${long}${i}`, line: 1, column: 1 })),
      expanded: Array.from({ length: LIMITS.expanded }, (_, i) => `${long}${i}`),
    };
    const disk = diskRecordOf(record);
    expect(JSON.stringify(disk).length).toBeLessThanOrEqual(DISK_LIMIT_BYTES);
    expect((disk.recent as unknown[]).length).toBeGreaterThan(0);
  });

  it('forget removes the project’s record from the disk', async () => {
    const { storage, memory } = stored();
    memory.put('p_a', RECORD);
    memory.flush();
    await memory.forget('p_a');
    expect(storage.rows.has(STATE_PREFIX + 'p_a')).toBe(false);
  });
});
