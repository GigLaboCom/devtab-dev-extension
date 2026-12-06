/**
 * The input queue on a recording `input` and fake timers: a paste cut in pieces of `maxInputBytes`, in order, one call
 * in flight; `rate-limited` sends the same piece again after its `retryAfterMs`, the rest waiting; `session-gone`
 * drops the queue and says so; the first piece after a pause tells the page, the terminal's answers do not.
 */
import { createInput } from './input';
import { CompanionError } from '../projects/types';
import { idle } from '../test/settle';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const timers = {
  setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
  clearTimeout: (t: unknown) => clearTimeout(t as number),
};

const setup = (fail: (call: number, data: Uint8Array) => Error | null = () => null) => {
  const calls: number[] = [];
  const started: string[] = [];
  const gone: string[] = [];
  let made = 0;
  const queue = createInput({
    input: (_attachment, data) => {
      const error = fail(made++, data);
      calls.push(data.length);
      return error ? Promise.reject(error) : Promise.resolve();
    },
    maxBytes: () => 65_536,
    timers,
    onStart: attachment => started.push(attachment),
    onGone: attachment => gone.push(attachment),
  });
  return { queue, calls, started, gone };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the input queue', () => {
  it('input_chunks_and_retries: 150 000 bytes, the first piece rate-limited for 1000 ms — 65 536, 65 536, 18 928 in order', async () => {
    const { queue, calls } = setup(call =>
      call === 0 ? new CompanionError('rate-limited', 'too many calls', { retryAfterMs: 1000 }) : null,
    );
    queue.send('a_1', new Uint8Array(150_000));
    await vi.advanceTimersByTimeAsync(999);
    // The refused piece only, nothing after it.
    expect(calls).toEqual([65_536]);
    await vi.advanceTimersByTimeAsync(1);
    await idle(5);
    expect(calls).toEqual([65_536, 65_536, 65_536, 18_928]);
  });

  it('what comes while a piece is in flight goes with the next one, in order', async () => {
    const sent: string[] = [];
    let release: () => void = () => undefined;
    const queue = createInput({
      input: (_a, data) => {
        sent.push(new TextDecoder().decode(data));
        return sent.length === 1 ? new Promise<void>(resolve => (release = resolve)) : Promise.resolve();
      },
      maxBytes: () => 65_536,
      timers,
      onStart: () => undefined,
      onGone: () => undefined,
    });
    const typed = (text: string) => queue.send('a_1', new TextEncoder().encode(text));
    typed('l');
    typed('s');
    typed('\r');
    expect(sent).toEqual(['l']);
    release();
    await idle(3);
    expect(sent).toEqual(['l', 's\r']);
  });

  it('session-gone drops the queue and says which attachment', async () => {
    const { queue, calls, gone } = setup(() => new CompanionError('session-gone', 'the session ended'));
    queue.send('a_1', new Uint8Array(100_000));
    await idle(3);
    expect(calls).toEqual([65_536]);
    expect(gone).toEqual(['a_1']);
  });

  it('the first piece after a pause tells the page; the terminal’s answers and the mouse do not', async () => {
    const { queue, started } = setup();
    queue.send('a_1', new Uint8Array([97]));
    queue.send('a_1', new Uint8Array([98]));
    await idle(3);
    queue.send('a_1', new Uint8Array([27]), false);
    await idle(3);
    queue.send('a_1', new Uint8Array([99]));
    expect(started).toEqual(['a_1', 'a_1']);
  });
});
