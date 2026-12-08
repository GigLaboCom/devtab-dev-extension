/** What the «Pro» entry says, by the licence's state (pro-entry). */
import { proEntryView, wearsBadge } from './proEntryView';
import { describe, expect, it } from 'vitest';
import type { SourceState } from '@src/edition/source';

const T0 = Date.UTC(2026, 11, 7, 12);
const DAY = 86_400_000;
const facts = (over: Record<string, unknown> = {}) => ({
  lid: 'lic_TEST0000000001',
  checkedAt: T0 - DAY,
  checkAfter: T0 + 6 * DAY,
  warnFrom: T0 + 22 * DAY,
  validUntil: T0 + 29 * DAY,
  paidUntil: T0 + 20 * DAY,
  term: 'month' as const,
  renews: true,
  ...over,
});

describe('the «Pro» entry', () => {
  it('nothing bought: «Get Pro», in every state without a licence in force', () => {
    for (const kind of ['free', 'revoked', 'invalid'] as const)
      expect(proEntryView({ kind } as unknown as SourceState, T0)).toEqual({ kind: 'get' });
  });

  it('a licence that stopped: ended, paused, or a payment that failed', () => {
    expect(proEntryView({ kind: 'ended', licence: facts() } as SourceState, T0)).toEqual({ kind: 'ended' });
    expect(proEntryView({ kind: 'expired', licence: facts() } as SourceState, T0)).toEqual({ kind: 'paused' });
    const late = facts({ paidUntil: T0 - DAY });
    expect(proEntryView({ kind: 'active', licence: late, due: false } as SourceState, T0)).toEqual({ kind: 'pastDue' });
    const cancelled = facts({ paidUntil: T0 - DAY, renews: false, term: 'month' });
    expect(proEntryView({ kind: 'active', licence: cancelled, due: false } as SourceState, T0)).toEqual({
      kind: 'owned',
    });
  });

  it('the badge: Pro in force, a trial too; not while nothing is bought or after the end', () => {
    expect(wearsBadge({ kind: 'owned' })).toBe(true);
    expect(wearsBadge({ kind: 'trial', days: 3 })).toBe(true);
    for (const kind of ['get', 'ended', 'paused', 'none'] as const) expect(wearsBadge({ kind })).toBe(false);
  });

  it('a licence in force: the quiet «Pro»; a trial: its days left', () => {
    expect(proEntryView({ kind: 'active', licence: facts(), due: false } as SourceState, T0)).toEqual({
      kind: 'owned',
    });
    const trial = facts({ term: undefined, renews: false, paidUntil: T0 + 3 * DAY - 1 });
    expect(proEntryView({ kind: 'active', licence: trial, due: false } as SourceState, T0)).toEqual({
      kind: 'trial',
      days: 3,
    });
  });

  it('a state not known yet, or no licence at all: no entry', () => {
    expect(proEntryView(undefined, T0)).toEqual({ kind: 'none' });
    expect(proEntryView({ kind: 'unknown' }, T0)).toEqual({ kind: 'none' });
  });
});
