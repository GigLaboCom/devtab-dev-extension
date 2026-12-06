/**
 * Step 25's part of the output pump: what a stream starts with that the session wrote before (its replay) is fed with
 * the pane's `pane_replay` on, off once fed; and while the page is hidden the credit goes back without a timer — at
 * `ACK_MIN_BYTES` and at the end of each task.
 */
import { fakeModule } from './fakeModule';
import { ACK_MIN_BYTES, createPump } from './pump';
import { describe, expect, it } from 'vitest';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

const setup = ({ hidden = false }: { hidden?: boolean } = {}) => {
  const module = fakeModule();
  const tasks: Array<() => void> = [];
  const acks: Array<{ attachment: string; bytes: number }> = [];
  const timers: Array<{ run: () => void; ms: number }> = [];
  const state = { hidden };
  const pump = createPump({
    module,
    ack: (attachment, n) => {
      acks.push({ attachment, bytes: n });
      return Promise.resolve();
    },
    replies: () => undefined,
    now: () => module.clock.now,
    schedule: task => tasks.push(task),
    timers: {
      setTimeout: (run, ms) => timers.push({ run, ms }),
      clearTimeout: () => undefined,
    },
    hidden: () => state.hidden,
  });
  const runTasks = async (): Promise<void> => {
    while (tasks.length > 0) {
      tasks.shift()!();
      await Promise.resolve();
    }
    // The acknowledgements' promises settle.
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  return { module, pump, acks, timers, state, runTasks };
};

describe('the pump, step 25', () => {
  it('replay_is_quiet (the page’s side): the replay is fed with `pane_replay` on, then off', async () => {
    const { module, pump, runTasks } = setup();
    pump.bind(1, 'a_1', 0, 10);
    expect(module.replays).toEqual([{ pane: 1, replay: true }]);
    pump.output('a_1', bytes('12345'));
    await runTasks();
    expect(module.replays).toEqual([{ pane: 1, replay: true }]);
    pump.output('a_1', bytes('67890'));
    pump.output('a_1', bytes('new'));
    await runTasks();
    expect(module.replays).toEqual([
      { pane: 1, replay: true },
      { pane: 1, replay: false },
    ]);
  });

  it('a stream with nothing to replay, or one followed from where it was, never turns it on', () => {
    const { module, pump } = setup();
    pump.bind(1, 'a_1', 0, 0);
    pump.bind(2, 'a_2', 50);
    expect(module.replays).toEqual([]);
  });

  it('a stream unbound in its replay turns it off', () => {
    const { module, pump } = setup();
    pump.bind(1, 'a_1', 0, 100);
    pump.unbind('a_1');
    expect(module.replays).toEqual([
      { pane: 1, replay: true },
      { pane: 1, replay: false },
    ]);
  });

  it('a skip past the replay’s end ends it', async () => {
    const { module, pump, runTasks } = setup();
    pump.bind(1, 'a_1', 0, 100);
    pump.skip('a_1', 200);
    await runTasks();
    expect(module.replays.at(-1)).toEqual({ pane: 1, replay: false });
  });

  it('hidden, the credit goes back at the end of the task, with no timer', async () => {
    const { pump, acks, timers, runTasks } = setup({ hidden: true });
    pump.bind(1, 'a_1', 0);
    pump.output('a_1', bytes('hello'));
    await runTasks();
    expect(acks).toEqual([{ attachment: 'a_1', bytes: 5 }]);
    expect(timers).toHaveLength(0);
  });

  it('seen, a little output waits for the timer as before', async () => {
    const { pump, acks, timers, runTasks } = setup();
    pump.bind(1, 'a_1', 0);
    pump.output('a_1', bytes('hello'));
    await runTasks();
    expect(acks).toHaveLength(0);
    expect(timers).toHaveLength(1);
    timers[0]!.run();
    expect(acks).toEqual([{ attachment: 'a_1', bytes: 5 }]);
  });

  it('hidden, a large piece goes back at ACK_MIN_BYTES too', async () => {
    const { pump, acks, runTasks } = setup({ hidden: true });
    pump.bind(1, 'a_1', 0);
    pump.output('a_1', new Uint8Array(ACK_MIN_BYTES));
    await runTasks();
    expect(acks.reduce((n, a) => n + a.bytes, 0)).toBe(ACK_MIN_BYTES);
  });
});
