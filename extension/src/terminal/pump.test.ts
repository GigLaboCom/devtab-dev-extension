/**
 * The output pump on a recording module, a counted task queue and a fake clock: the panes' pieces fed in the order they
 * came, each to its pane; the credit given back in batches (at once from `ACK_MIN_BYTES`, else `ACK_MAX_DELAY_MS`
 * after the first byte, one in flight); a task feeds for at most `FEED_SLICE_MS` of the clock; `skip` starts the pane
 * afresh; an open synchronized update gets the clock until it closes; the end waits for what came before it.
 */
import { fakeModule } from './fakeModule';
import { ACK_MAX_DELAY_MS, ACK_MIN_BYTES, createPump, SYNC_TICK_MS } from './pump';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Pump } from './pump';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

const setup = () => {
  const module = fakeModule();
  const tasks: Array<() => void> = [];
  const acks: Array<{ attachment: string; bytes: number }> = [];
  const replies: Array<{ pane: number; bytes: string }> = [];
  const pump: Pump = createPump({
    module,
    ack: (attachment, n) => {
      acks.push({ attachment, bytes: n });
      return Promise.resolve();
    },
    replies: (pane, owed) => replies.push({ pane, bytes: new TextDecoder().decode(owed) }),
    now: () => module.clock.now,
    schedule: task => tasks.push(task),
    timers: { setTimeout: (run, ms) => setTimeout(run, ms), clearTimeout: t => clearTimeout(t as number) },
  });
  /** Runs the queued tasks one by one; how many ran. */
  const runTasks = async (): Promise<number> => {
    let ran = 0;
    while (tasks.length > 0) {
      tasks.shift()!();
      ran++;
      await Promise.resolve();
    }
    return ran;
  };
  return { module, pump, tasks, acks, replies, runTasks };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the output pump', () => {
  it('feeds_in_order: three pieces of two panes — fed in the order they came, each pane its own bytes', async () => {
    const { module, pump, runTasks } = setup();
    pump.bind(1, 'a_1', 0);
    pump.bind(2, 'a_2', 0);
    pump.output('a_1', bytes('one '));
    pump.output('a_2', bytes('two'));
    pump.output('a_1', bytes('three'));
    await runTasks();
    expect(module.feeds).toEqual([
      { pane: 1, bytes: 4 },
      { pane: 2, bytes: 3 },
      { pane: 1, bytes: 5 },
    ]);
    expect(module.text(1)).toBe('one three');
    expect(module.text(2)).toBe('two');
    expect(pump.fed('a_1')).toBe(9);
  });

  it('acks_batched: 1 048 576 bytes in pieces of 4 096 — at most 17 acknowledgements, 1 048 576 acknowledged', async () => {
    const { pump, acks, runTasks } = setup();
    pump.bind(1, 'a_1', 0);
    for (let i = 0; i < 256; i++) pump.output('a_1', new Uint8Array(4096));
    await runTasks();
    await vi.advanceTimersByTimeAsync(ACK_MAX_DELAY_MS * 4);
    expect(acks.length).toBeGreaterThan(0);
    expect(acks.length).toBeLessThanOrEqual(1_048_576 / ACK_MIN_BYTES + 1);
    expect(acks.reduce((n, a) => n + a.bytes, 0)).toBe(1_048_576);
    expect(new Set(acks.map(a => a.attachment))).toEqual(new Set(['a_1']));
  });

  it('ack_after_delay: 100 bytes — acknowledged 16 ms of the clock after they were fed, not before', async () => {
    const { pump, acks, runTasks } = setup();
    pump.bind(1, 'a_1', 0);
    pump.output('a_1', new Uint8Array(100));
    await runTasks();
    await vi.advanceTimersByTimeAsync(ACK_MAX_DELAY_MS - 1);
    expect(acks).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(acks).toEqual([{ attachment: 'a_1', bytes: 100 }]);
  });

  it('slice_bounded: 2 MiB at once, each 64 KiB costs 1 ms — at most 8 pieces a task, the queue done in 4 tasks', async () => {
    const { module, pump, tasks } = setup();
    module.feedCost = 1;
    pump.bind(1, 'a_1', 0);
    for (let i = 0; i < 32; i++) pump.output('a_1', new Uint8Array(65_536));
    const perTask: number[] = [];
    while (tasks.length > 0) {
      const before = module.feeds.length;
      tasks.shift()!();
      perTask.push(module.feeds.length - before);
      await Promise.resolve();
    }
    expect(perTask).toEqual([8, 8, 8, 8]);
    expect(pump.fed('a_1')).toBe(2_097_152);
  });

  it('skip_resets: `skip {to: 5000}` — the pane starts afresh, fed is 5000', async () => {
    const { module, pump, runTasks } = setup();
    pump.bind(1, 'a_1', 0);
    pump.output('a_1', bytes('before'));
    pump.skip('a_1', 5000);
    await runTasks();
    expect(module.resets).toEqual([1]);
    expect(pump.fed('a_1')).toBe(5000);
  });

  it('what a pane’s core owes its program is handed on after the piece that asked', async () => {
    const { module, pump, replies, runTasks } = setup();
    pump.bind(1, 'a_1', 0);
    module.replies.set(1, bytes('\x1b[1;1R'));
    pump.output('a_1', bytes('\x1b[6n'));
    await runTasks();
    expect(replies).toEqual([{ pane: 1, bytes: '\x1b[1;1R' }]);
  });

  it('an open synchronized update gets the clock every 50 ms until it is closed', async () => {
    const { module, pump, runTasks } = setup();
    const tick = vi.spyOn(module, 'tick');
    module.syncOpen = true;
    pump.bind(1, 'a_1', 0);
    pump.output('a_1', bytes('\x1b[?2026h'));
    await runTasks();
    await vi.advanceTimersByTimeAsync(SYNC_TICK_MS);
    expect(tick).toHaveBeenCalledTimes(1);
    module.syncOpen = false;
    await vi.advanceTimersByTimeAsync(SYNC_TICK_MS);
    expect(tick).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(SYNC_TICK_MS * 4);
    expect(tick).toHaveBeenCalledTimes(2);
  });

  it('the end of a stream waits for what came before it; an unbound attachment’s pieces are dropped', async () => {
    const { module, pump, runTasks } = setup();
    pump.bind(1, 'a_1', 0);
    pump.output('a_1', bytes('last screen'));
    const order: string[] = [];
    pump.drain('a_1', () => order.push(`end after ${module.text(1)}`));
    await runTasks();
    expect(order).toEqual(['end after last screen']);
    pump.output('a_1', bytes(' more'));
    pump.unbind('a_1');
    await runTasks();
    expect(module.text(1)).toBe('last screen');
  });
});
