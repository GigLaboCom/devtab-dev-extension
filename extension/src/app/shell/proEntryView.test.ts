/** What the «Pro» entry says, by the licence's state (pro-entry). */
import { proEntryView } from './proEntryView';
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
    for (const kind of ['free', 'expired', 'ended', 'revoked', 'invalid'] as const)
      expect(proEntryView({ kind } as unknown as SourceState, T0)).toEqual({ kind: 'get' });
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
