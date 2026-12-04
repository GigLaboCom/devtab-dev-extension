/**
 * The rows of a snapshot in the page and the windows asked for (./rowStore.ts): calls counted, answers held and let go
 * by the test, the pause after `rate-limited` on fake timers. No test measures time.
 */
import { chainModel } from './fakeGraph';
import { MARGIN_ROWS, PAGE_ROW_CACHE, RATE_LIMIT_RETRY_MS, createRowStore } from './rowStore';
import { STALE_SNAPSHOT } from '@src/projects/api/draft';
import { CompanionError } from '@src/projects/types';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GraphRows } from '@src/projects/api/draft';

const TOTAL = 200_000;
const model = chainModel(TOTAL);

/** A window as the companion answers it: the rows with their margins, `served` of the count. */
const windowOf = (start: number, count: number, served = count): GraphRows => {
  const rows = [];
  for (let r = Math.max(0, start - MARGIN_ROWS); r < Math.min(TOTAL, start + served + MARGIN_ROWS); r++)
    rows.push(model.row(r));
  return { snapshot: 'g_0000000001', served, rows };
};

/** A fetch that holds every answer until the test lets it go. */
const held = () => {
  const asked: { start: number; count: number; answer: (served?: number) => void; fail: (e: unknown) => void }[] = [];
  return {
    asked,
    fetch: (start: number, count: number) =>
      new Promise<GraphRows>((resolve, reject) =>
        asked.push({ start, count, answer: served => resolve(windowOf(start, count, served)), fail: reject }),
      ),
  };
};

const turns = async (n = 5): Promise<void> => {
  for (let i = 0; i < n; i++) await Promise.resolve();
};

afterEach(() => vi.useRealTimers());

describe('the windows the store asks for', () => {
  it('requests_are_coalesced: 100 frames of scrolling while the first answer is held — 2 calls in all', async () => {
    const fake = held();
    const store = createRowStore({ total: TOTAL, fetch: fake.fetch, onStale: vi.fn(), onError: vi.fn() });
    for (let frame = 0; frame < 100; frame++) store.want(frame * 100, frame * 100 + 19);
    expect(store.requests).toBe(1);
    fake.asked[0]!.answer();
    await turns();
    expect(store.requests).toBe(2);
    // The last one remembered: rows 9900…9919 seen, from 10 above them.
    expect(fake.asked[1]).toMatchObject({ start: 9890, count: 40 });
    fake.asked[1]!.answer();
    await turns();
    expect(store.requests).toBe(2);
    for (let r = 9890 - MARGIN_ROWS; r < 9890 + 40 + MARGIN_ROWS; r++) expect(store.get(r)?.row).toBe(r);
  });

  it('served_less_continues: 50 served of 60 — the next window from start + 50', async () => {
    const fake = held();
    const store = createRowStore({ total: TOTAL, fetch: fake.fetch, onStale: vi.fn(), onError: vi.fn() });
    store.want(100, 139);
    expect(fake.asked[0]).toMatchObject({ start: 90, count: 60 });
    fake.asked[0]!.answer(50);
    await turns();
    expect(store.requests).toBe(2);
    expect(fake.asked[1]).toMatchObject({ start: 140, count: 10 });
  });

  it('no_request_when_covered: a scroll of 5 rows within what came asks nothing', async () => {
    const store = createRowStore({
      total: TOTAL,
      fetch: (start, count) => Promise.resolve(windowOf(start, count)),
      onStale: vi.fn(),
      onError: vi.fn(),
    });
    store.want(1000, 1019);
    await turns();
    store.want(1100, 1119);
    await turns();
    expect(store.requests).toBe(2);
    store.want(1095, 1114);
    await turns();
    expect(store.requests).toBe(2);
  });

  it('cache_is_bounded: through 20 000 rows at most 5000 are kept, never the window seen with its margins', async () => {
    const store = createRowStore({
      total: TOTAL,
      fetch: (start, count) => Promise.resolve(windowOf(start, count)),
      onStale: vi.fn(),
      onError: vi.fn(),
    });
    for (let first = 0; first <= 20_000; first += 20) {
      store.want(first, first + 19);
      await turns();
      expect(store.size).toBeLessThanOrEqual(PAGE_ROW_CACHE);
    }
    for (let r = 20_000 - 10 - MARGIN_ROWS; r < 20_000 - 10 + 40 + MARGIN_ROWS; r++) expect(store.get(r)?.row).toBe(r);
  });

  it('rate_limited_retries: the same window again after 1000 ms of the fake clock, none before', async () => {
    vi.useFakeTimers();
    const fake = held();
    const store = createRowStore({ total: TOTAL, fetch: fake.fetch, onStale: vi.fn(), onError: vi.fn() });
    store.want(0, 19);
    fake.asked[0]!.fail(new CompanionError('rate-limited', 'too many reads', { retryAfterMs: 1000 }));
    await vi.advanceTimersByTimeAsync(RATE_LIMIT_RETRY_MS - 1);
    store.want(50, 69);
    expect(store.requests).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(store.requests).toBe(2);
    expect(fake.asked[1]).toMatchObject({ start: fake.asked[0]!.start, count: fake.asked[0]!.count });
  });

  it('a stale snapshot is told once and asks nothing more; another failure is told; cancelled is not', async () => {
    const fake = held();
    const onStale = vi.fn();
    const onError = vi.fn();
    const store = createRowStore({ total: TOTAL, fetch: fake.fetch, onStale, onError });
    store.want(0, 19);
    fake.asked[0]!.fail(new CompanionError(STALE_SNAPSHOT, 'gone', { reason: 'changed' }));
    await turns();
    expect(onStale).toHaveBeenCalledWith('changed');
    store.want(500, 519);
    expect(store.requests).toBe(1);

    const other = held();
    const failing = createRowStore({ total: TOTAL, fetch: other.fetch, onStale, onError });
    failing.want(0, 19);
    other.asked[0]!.fail(new CompanionError('cancelled', 'the call was cancelled'));
    await turns();
    expect(onError).not.toHaveBeenCalled();
    failing.want(100, 119);
    other.asked[1]!.fail(new CompanionError('internal', 'broke'));
    await turns();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('a snapshot forgotten keeps nothing and drops an answer still on its way', async () => {
    const fake = held();
    const store = createRowStore({ total: TOTAL, fetch: fake.fetch, onStale: vi.fn(), onError: vi.fn() });
    store.want(0, 19);
    store.invalidate();
    fake.asked[0]!.answer();
    await turns();
    expect(store.size).toBe(0);
    store.want(100, 119);
    expect(store.requests).toBe(1);
  });
});
