/** The «Pro» entry's chip and the «Pro» badge, by the licence's state (pro-badge). */
import { ProBadge } from './ProBadge';
import { ProEntry } from './ProEntry';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { SourceState } from '@src/edition/source';

afterEach(cleanup);

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 7, 12);
const facts = (over: Record<string, unknown> = {}) => ({
  lid: 'lic_TEST0000000001',
  checkedAt: NOW - DAY,
  checkAfter: NOW + 6 * DAY,
  warnFrom: NOW + 22 * DAY,
  validUntil: NOW + 29 * DAY,
  paidUntil: NOW + 20 * DAY,
  term: 'month' as const,
  renews: true,
  ...over,
});

const hostOf = (state: SourceState, editionSource: 'licensed' | 'fixedPro' = 'licensed') => ({
  licence: { host: 'x.invalid', state: () => state } as never,
  onEdition: () => () => undefined,
  editionSource,
});

const entry = (state: SourceState) => {
  render(<ProEntry host={hostOf(state)} className="kit-toolbar-pro" now={() => NOW} />);
  return document.querySelector<HTMLAnchorElement>('a.kit-pro-entry')!;
};

describe('the «Pro» entry as a status chip', () => {
  it('free: the quiet «Get Pro» to the plans', () => {
    const a = entry({ kind: 'free' });
    expect([a.textContent, a.getAttribute('href'), a.dataset.proEntry]).toEqual(['Get Pro', '#/pro/plans', 'get']);
  });

  it('owned: «Pro» to the page; a trial with «Buy»; a licence that stopped with what to do', () => {
    expect(entry({ kind: 'active', licence: facts(), due: false }).textContent).toBe('Pro');
    expect(document.querySelector('a')!.getAttribute('href')).toBe('#/pro');
    cleanup();
    const trial = facts({ term: undefined, renews: false, paidUntil: NOW + 5 * DAY });
    const t = entry({ kind: 'active', licence: trial, due: false });
    expect(t.textContent).toBe('Trial · 5 days left · Buy');
    expect(t.querySelector('.kit-pro-entry-act')!.textContent).toBe('Buy');
    cleanup();
    expect(entry({ kind: 'ended', licence: facts() }).textContent).toBe('Pro ended · Renew');
    cleanup();
    expect(entry({ kind: 'active', licence: facts({ paidUntil: NOW - DAY }), due: false }).textContent).toBe(
      'Payment failed · Fix',
    );
    cleanup();
    expect(entry({ kind: 'expired', licence: facts() }).textContent).toBe('Pro paused · Check');
  });
});

describe('the «Pro» badge', () => {
  it('after the name while Pro is in force: reads «DevTab.Dev Pro»', () => {
    render(
      <h1>
        DevTab.Dev
        <ProBadge host={hostOf({ kind: 'active', licence: facts(), due: false })} now={() => NOW} />
      </h1>,
    );
    expect(document.querySelector('h1')!.textContent).toBe('DevTab.Dev Pro');
    expect(document.querySelector('.kit-pro-badge')).toBeTruthy();
  });

  it('none while free, after the end, or in a fixed build', () => {
    for (const state of [{ kind: 'free' }, { kind: 'ended', licence: facts() }] as SourceState[]) {
      render(<ProBadge host={hostOf(state)} now={() => NOW} />);
      expect(document.querySelector('.kit-pro-badge')).toBeNull();
      cleanup();
    }
    render(<ProBadge host={hostOf({ kind: 'active', licence: facts(), due: false }, 'fixedPro')} now={() => NOW} />);
    expect(document.querySelector('.kit-pro-badge')).toBeNull();
  });
});
