/**
 * A pane's size on its way to the pseudo-terminal, on fake timers: a drag of 2 s (a change every 60 ms) sends at most
 * 2000 / 250 + 2 sizes, the last one the last size; one change goes 100 ms after it.
 */
import { createResizer, RESIZE_MIN_GAP_MS, RESIZE_SETTLE_MS } from './resize';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const setup = () => {
  const sent: Array<[number, number, number]> = [];
  const resizer = createResizer({
    send: (pane, columns, lines) => sent.push([pane, columns, lines]),
    now: () => Date.now(),
    timers: { setTimeout: (run, ms) => setTimeout(run, ms), clearTimeout: t => clearTimeout(t as number) },
  });
  return { resizer, sent };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the size on its way to the pseudo-terminal', () => {
  it('resize_coalesced: 32 changes 60 ms apart — at most 10 sizes, the last one the last size', async () => {
    const { resizer, sent } = setup();
    for (let i = 0; i < 32; i++) {
      resizer.change(1, 80 + i, 24);
      await vi.advanceTimersByTimeAsync(60);
    }
    await vi.advanceTimersByTimeAsync(RESIZE_SETTLE_MS);
    expect(sent.length).toBeGreaterThan(1);
    expect(sent.length).toBeLessThanOrEqual(2000 / RESIZE_MIN_GAP_MS + 2);
    expect(sent.at(-1)).toEqual([1, 111, 24]);
  });

  it('one change goes 100 ms after it, not before; a pane that went sends nothing', async () => {
    const { resizer, sent } = setup();
    resizer.change(1, 100, 30);
    await vi.advanceTimersByTimeAsync(RESIZE_SETTLE_MS - 1);
    expect(sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(sent).toEqual([[1, 100, 30]]);
    resizer.change(2, 50, 20);
    resizer.forget(2);
    await vi.advanceTimersByTimeAsync(RESIZE_SETTLE_MS * 2);
    expect(sent).toEqual([[1, 100, 30]]);
  });
});
