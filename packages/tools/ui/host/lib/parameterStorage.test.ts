import { fakeRemote } from './fakeRemote.testing';
import { parameterStorageContract } from './parameterStorageContract';
import { PLACES } from './places.testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

for (const [name, place] of PLACES) parameterStorageContract(name, place);

describe('the fake remote (tests only)', () => {
  afterEach(() => void vi.useRealTimers());

  // Its own clock: how long a hop takes is the remote's to say, not this machine's speed.
  it('answers after its delay, and reports a change made on another device to every device that is in reach', async () => {
    vi.useFakeTimers();
    const remote = fakeRemote({ delay: 5 });
    const here = remote.connect();
    const heard: Array<[string, unknown]> = [];
    here.watch((toolId, entry) => heard.push([toolId, entry?.parameters]));
    let answered = false;
    const write = here.write('json', { schema: 1, values: { indent: 4 } }, undefined).then(answer => {
      answered = true;
      return answer;
    });
    // The request is on its way to the server.
    await vi.advanceTimersByTimeAsync(4);
    expect(remote.held('json')).toBeUndefined();
    // On the server; the answer is on its way back.
    await vi.advanceTimersByTimeAsync(1);
    expect(remote.held('json')).toEqual({ schema: 1, values: { indent: 4 } });
    expect(remote.writes).toBe(1);
    await vi.advanceTimersByTimeAsync(4);
    expect(answered).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(answered).toBe(true);
    expect((await write).status).toBe('accepted');
    remote.elsewhere('json', { schema: 1, values: { indent: 2 } });
    expect(remote.held('json')).toEqual({ schema: 1, values: { indent: 2 } });
    expect(heard.at(-1)).toEqual(['json', { schema: 1, values: { indent: 4 } }]);
    await vi.advanceTimersByTimeAsync(5);
    expect(heard.at(-1)).toEqual(['json', { schema: 1, values: { indent: 2 } }]);
  });

  // On real timers, as the contract suites use it: done on the sign that nothing is on its way, not after a time.
  it('settles once nothing is on its way: a report and a write with an answer still to come', async () => {
    const remote = fakeRemote({ delay: 5 });
    const here = remote.connect();
    const heard: Array<[string, unknown]> = [];
    here.watch((toolId, entry) => heard.push([toolId, entry?.parameters]));
    remote.elsewhere('json', { schema: 1, values: { indent: 2 } });
    let answered = false;
    void here.write('date-calc', { schema: 1, values: { zones: ['UTC'] } }, undefined).then(() => (answered = true));
    await remote.settle();
    expect(answered).toBe(true);
    expect(heard).toEqual([
      ['json', { schema: 1, values: { indent: 2 } }],
      ['date-calc', { schema: 1, values: { zones: ['UTC'] } }],
    ]);
  });
});
