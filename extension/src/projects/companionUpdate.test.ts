/**
 * The companion's update as the page reads it: the contract's own vectors (vectors/update.*.json) taken in their shape,
 * other shapes left out rather than guessed, and what a check and a restart come to — each answer and each refusal.
 */
import { VECTORS } from './companion/fakeLink';
import {
  checkUpdate,
  holdsForThePerson,
  offersUpdates,
  restartEnded,
  restartUpdate,
  restartingTo,
  updateStatusOf,
} from './companionUpdate';
import { CompanionError } from './types';
import { describe, expect, it } from 'vitest';

type Vector = { response?: { result?: unknown }; event?: { name: string; data?: unknown } };
const vectors = (file: string): Vector[] => VECTORS[file] as Vector[];

const caller = (answer: () => Promise<unknown>) => {
  const asked: [string, unknown][] = [];
  return {
    asked,
    call: (method: string, params: unknown) => {
      asked.push([method, params]);
      return answer();
    },
  };
};

describe('the companion’s update', () => {
  it('reads update.status and update.changed in the contract’s shape', () => {
    const [before, ready] = vectors('update.status.json').map(v => updateStatusOf(v.response?.result));
    expect(before).toEqual({
      running: '0.1.1',
      mode: 'notify',
      modeFrom: 'config',
      channel: 'stable',
      channelFrom: 'default',
      source: 'auto',
      sourceFrom: 'default',
      takenBack: [],
      restartable: false,
    });
    expect(ready).toMatchObject({ state: 'ready', version: '0.2.0', versionSource: 'service', restartable: true });
    expect(ready?.checkedMs).toBe(1_000_000);
    const changed = vectors('update.changed.json')[0]!.event!;
    expect(updateStatusOf(changed.data)).toEqual(ready);
  });

  it('leaves out what is not in its shape, and refuses what is not a status at all', () => {
    expect(updateStatusOf(null)).toBeNull();
    expect(updateStatusOf({ running: '0.1.1', mode: 'sometimes' })).toBeNull();
    const odd = updateStatusOf({
      running: '0.1.1',
      mode: 'auto',
      version: 7,
      checkedMs: -1,
      waitsFor: { sessions: 2, git: 'x' },
      takenBack: [{ version: '0.2.0', reason: 'not-healthy', atMs: 5 }, { version: 1 }],
      restartable: 'yes',
    });
    expect(odd).toEqual({
      running: '0.1.1',
      mode: 'auto',
      modeFrom: 'default',
      channel: 'stable',
      channelFrom: 'default',
      source: 'auto',
      sourceFrom: 'default',
      waitsFor: { sessions: 2, git: 0, confirmation: false, pageActive: false },
      takenBack: [{ version: '0.2.0', reason: 'not-healthy', atMs: 5 }],
      restartable: false,
    });
  });

  it('is offered only with all three methods; the person is asked only for what the restart would end', () => {
    expect(offersUpdates(['update.status', 'update.check', 'update.restart', 'companion.state'])).toBe(true);
    expect(offersUpdates(['update.status'])).toBe(false);
    expect(offersUpdates(undefined)).toBe(false);
    expect(holdsForThePerson({ sessions: 0, git: 0, confirmation: false, pageActive: true })).toBe(false);
    expect(holdsForThePerson({ sessions: 1, git: 0, confirmation: false, pageActive: false })).toBe(true);
    expect(holdsForThePerson({ sessions: 0, git: 0, confirmation: true, pageActive: false })).toBe(true);
  });

  it('a check: newer, nothing newer, failed, refused, and too soon', async () => {
    const [newer, soon] = vectors('update.check.json');
    expect(await checkUpdate(caller(() => Promise.resolve(newer!.response!.result)))).toEqual({
      kind: 'newer',
      version: '0.2.0',
    });
    expect(await checkUpdate(caller(() => Promise.resolve({ running: '0.2.0', verdict: 'nothing-newer' })))).toEqual({
      kind: 'none',
      running: '0.2.0',
    });
    expect(await checkUpdate(caller(() => Promise.resolve({ running: '0.2.0', verdict: 'failed' })))).toEqual({
      kind: 'failed',
    });
    expect(
      await checkUpdate(caller(() => Promise.resolve({ running: '0.2.0', verdict: 'refused', refusal: 'no-keys' }))),
    ).toEqual({ kind: 'refused', code: 'no-keys' });
    const tooSoon = (soon as unknown as { response: { error: { message: string; data: Record<string, unknown> } } })
      .response.error;
    expect(
      await checkUpdate(
        caller(() => Promise.reject(new CompanionError('rate-limited', tooSoon.message, tooSoon.data))),
      ),
    ).toEqual({ kind: 'later', retryAfterMs: 300_000 });
  });

  it('a restart: going, busy with what holds it, refused with its reason; endBusySessions only when said', async () => {
    const restart = vectors('update.restart.json') as unknown as {
      request: { params: Record<string, unknown> };
      response: { result?: unknown; error?: { message: string; data: Record<string, unknown> } };
    }[];
    const answerOf = (i: number) => () => {
      const { result, error } = restart[i]!.response;
      return error
        ? Promise.reject(new CompanionError('update-unavailable', error.message, error.data))
        : Promise.resolve(result);
    };
    expect(await restartUpdate(caller(answerOf(0)), false)).toEqual({ kind: 'unavailable', reason: 'not-ready' });
    expect(await restartUpdate(caller(answerOf(1)), false)).toEqual({
      kind: 'busy',
      waitsFor: { sessions: 0, git: 1, confirmation: false, pageActive: false },
    });
    const going = caller(answerOf(3));
    expect(await restartUpdate(going, true)).toEqual({ kind: 'restarting', version: '0.2.0' });
    expect(going.asked).toEqual([['update.restart', { endBusySessions: true }]]);
    const plain = caller(answerOf(3));
    await restartUpdate(plain, false);
    expect(plain.asked).toEqual([['update.restart', {}]]);
  });

  it('follows companion.restarting to how it ended', () => {
    const event = vectors('companion.restarting.json')[0]!.event!;
    expect(restartingTo(event)).toBe('0.2.0');
    expect(restartingTo({ name: 'companion.restarting', data: { reason: 'other', to: '0.2.0' } })).toBeNull();
    expect(restartingTo({ name: 'update.changed', data: {} })).toBeNull();
  });

  it('a restart ends with the new version, with it taken back since, or at the limit — not with the old one answering', () => {
    const restart = { to: '0.2.0', before: '0.1.1', at: 1_000 };
    const back = (version: string, atMs: number) => ({ version, reason: 'not-healthy', atMs });
    const failed = { phase: 'not-updated', to: '0.2.0', running: '0.1.1' };
    expect(restartEnded(restart, '0.2.0')).toEqual({ phase: 'updated', to: '0.2.0' });
    expect(restartEnded(restart, '0.2.0', [back('0.2.0', 2_000)], true)).toEqual({ phase: 'updated', to: '0.2.0' });
    expect(restartEnded(restart, '0.1.1')).toBeNull();
    // Taken back in an earlier try, and another version's: neither is this restart's end.
    expect(restartEnded(restart, '0.1.1', [back('0.2.0', 999), back('0.1.9', 2_000)])).toBeNull();
    expect(restartEnded(restart, '0.1.1', [back('0.2.0', 1_000)])).toEqual(failed);
    expect(restartEnded(restart, '0.1.1', [], true)).toEqual(failed);
    // A third version: somebody put it in, and this update is over.
    expect(restartEnded(restart, '0.1.9')).toEqual({ ...failed, running: '0.1.9' });
  });
});
