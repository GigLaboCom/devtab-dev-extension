/**
 * A stored list from another build: paid plans whose links this build refuses make it unusable — the page shows it as
 * if none were stored (so the person's action fetches a new one), the worker never calls it fresh, and an answer whose
 * paid plans are all refused is not kept.
 */
import { viewOf } from './follow';
import { buildOf, fitsBuild, parseCatalog } from './model';
import { SAMPLE_CATALOG, SAMPLE_RULES } from './sample';
import { plansWorker } from '@src/background/plans/worker';
import { fakeStorage } from '@src/test/fakes';
import { describe, expect, it, vi } from 'vitest';
import type { PlansRecord } from '@src/shared/plansRecord';

const NOW = Date.UTC(2026, 11, 7, 12);
const BUILD = buildOf('http://localhost:8080', SAMPLE_RULES.payHosts);
const RULES = { ...SAMPLE_RULES, build: BUILD };
/** The sample catalog with its paid links on a host this build refuses (an earlier build's site). */
const ELSEWHERE = JSON.parse(JSON.stringify(SAMPLE_CATALOG).replaceAll('web.example.invalid', 'devtab.dev'));
const stored = (body: unknown, build?: string): PlansRecord => ({
  v: 1,
  fetchedAt: NOW - 60_000,
  body,
  ...(build !== undefined ? { build } : {}),
  attempts: { failures: 0 },
});

describe('fitsBuild', () => {
  it('buildOf ignores the order of hosts', () => {
    expect(buildOf('o', ['b', 'a'])).toBe(buildOf('o', ['a', 'b']));
    expect(buildOf('o', ['a'])).not.toBe(buildOf('p', ['a']));
  });

  it('every paid plan refused: never fits; none refused: fits whatever build stored it', () => {
    expect(fitsBuild(parseCatalog(ELSEWHERE, RULES), BUILD, RULES)).toBe(false);
    expect(fitsBuild(parseCatalog(SAMPLE_CATALOG, RULES), undefined, RULES)).toBe(true);
  });

  it('some paid plans refused: fits only the build that stored it', () => {
    const mixed = structuredClone(SAMPLE_CATALOG) as unknown as { plans: { checkoutUrl: string | null }[] };
    mixed.plans[1].checkoutUrl = 'https://devtab.dev/pro/checkout/';
    const parse = parseCatalog(mixed, RULES);
    expect(fitsBuild(parse, BUILD, RULES)).toBe(true);
    expect(fitsBuild(parse, 'another', RULES)).toBe(false);
    expect(fitsBuild(parse, undefined, RULES)).toBe(false);
  });

  it('the page: a fresh list from another build is shown as nothing stored', () => {
    expect(viewOf(stored(ELSEWHERE, 'old'), RULES, NOW).kind).toBe('idle');
    expect(viewOf(stored(SAMPLE_CATALOG, BUILD), RULES, NOW).kind).toBe('fresh');
  });
});

describe('the worker with a list from another build', () => {
  const setup = (body: unknown) => {
    const storage = fakeStorage();
    storage.rows.set('plans', stored(ELSEWHERE, 'old'));
    const get = vi.fn(() => Promise.resolve({ kind: 'ok' as const, body }));
    const worker = plansWorker({
      area: storage.area,
      server: { get },
      rules: RULES,
      now: () => NOW,
      hasLicence: () => Promise.resolve(false),
    });
    return { worker, get, record: () => storage.rows.get('plans') as PlansRecord };
  };

  it('the person’s press fetches again although the stored list is fresh; the new list carries the build', async () => {
    const { worker, get, record } = setup(SAMPLE_CATALOG);
    expect(await worker.refresh({ reason: 'person' })).toEqual({ ok: true });
    expect(get).toHaveBeenCalledTimes(1);
    expect(record()).toMatchObject({ body: SAMPLE_CATALOG, build: BUILD, fetchedAt: NOW });
    expect(viewOf(record(), RULES, NOW).kind).toBe('fresh');
  });

  it('no request on `opened` in the free version', async () => {
    const { worker, get } = setup(SAMPLE_CATALOG);
    await worker.refresh({ reason: 'opened' });
    expect(get).not.toHaveBeenCalled();
  });

  it('an answer whose paid plans are all refused is not kept: the page says so with the site link', async () => {
    const { worker, record } = setup(ELSEWHERE);
    expect(await worker.refresh({ reason: 'person' })).toEqual({ ok: false, error: 'bad-answer' });
    expect(viewOf(record(), RULES, NOW)).toMatchObject({ kind: 'unavailable', why: 'bad-answer' });
  });
});
