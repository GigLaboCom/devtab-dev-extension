/**
 * How many plaques fit and the `+N` badge (./fitLabels.ts), with the specification's `measure` (7 px a character) or
 * one of the test's; the badge's tooltip (./RowLabels.tsx); the cache that measures each text once.
 */
import { cachedMeasure, fitLabels, labelsWidth } from './fitLabels';
import { pairedLabels } from './labels';
import { moreTitle } from './RowLabels';
import { TEXT } from '../text';
import { describe, expect, it } from 'vitest';
import type { LabelGroup } from './labels';
import type { GraphRef } from './types';

const local = (name: string): GraphRef => ({ name, kind: 'local', current: false });
const sevenPx = (text: string): number => text.length * 7;
const texts = (groups: readonly LabelGroup[]): string[] => groups.map(g => g.text);

/** Three plaques of 60 px (text 40) and a badge of 22 (text 14). */
const three = pairedLabels.groups([local('a'), local('b'), local('c')], null);
const sixty = (text: string): number => (text.startsWith('+') ? 14 : 40);

describe('fitLabels', () => {
  it('40 local branches in 200 px at 7 px a character (a plaque 41 px): the first 3 and +37', () => {
    const refs = Array.from({ length: 40 }, (_, i) => local(`b${String(i).padStart(2, '0')}`));
    const fitted = fitLabels(pairedLabels.groups(refs, null), 0, 200, sevenPx);
    expect(texts(fitted.shown)).toEqual(['b00', 'b01', 'b02']);
    expect(fitted.more).toBe(37);
    // The fourth fitted (41 × 4 + 3 × 4 = 176) but left no room for the badge (176 + 4 + 8 + 21 = 209).
    expect(41 * 3 + 2 * 4 + 4 + 8 + 21).toBeLessThanOrEqual(200);
  });

  it('50 refs and refsMore 10: +N counts those 10 too', () => {
    const refs = Array.from({ length: 50 }, (_, i) => local(`b${String(i).padStart(2, '0')}`));
    const fitted = fitLabels(pairedLabels.groups(refs, null), 10, 200, sevenPx);
    expect(fitted.shown).toHaveLength(3);
    expect(fitted.more).toBe(47 + 10);
    // All of them shown and still more: the badge is there for the 10 alone.
    const wide = fitLabels(pairedLabels.groups(refs.slice(0, 2), null), 10, 1000, sevenPx);
    expect(wide).toEqual({ shown: pairedLabels.groups(refs.slice(0, 2), null), more: 10 });
  });

  it('more_badge_fits: 3 plaques of 60 px, the badge 22, 140 px — 1 plaque and +2', () => {
    const fitted = fitLabels(three, 0, 140, sixty);
    expect(texts(fitted.shown)).toEqual(['a']);
    expect(fitted.more).toBe(2);
  });

  it('badge_fits_exactly: the same in 150 px — 2 plaques and +1 (60 + 4 + 60 + 4 + 22 = 150)', () => {
    const fitted = fitLabels(three, 0, 150, sixty);
    expect(texts(fitted.shown)).toEqual(['a', 'b']);
    expect(fitted.more).toBe(1);
  });

  it('nothing_fits: 10 px — no plaque, +N with every ref', () => {
    const tags = pairedLabels.groups(
      [local('a'), { name: 'v1', kind: 'tag', current: false }, { name: 'v2', kind: 'tag', current: false }],
      null,
    );
    expect(fitLabels(tags, 0, 10, sevenPx)).toEqual({ shown: [], more: 3 });
  });

  it('everything fits: no badge', () => {
    expect(fitLabels(three, 0, 188, sixty)).toEqual({ shown: three, more: 0 });
    expect(fitLabels([], 0, 100, sevenPx)).toEqual({ shown: [], more: 0 });
  });

  it('the room: 40 % of the commit cell, never under 80 px', () => {
    expect(labelsWidth(0)).toBe(80);
    expect(labelsWidth(199)).toBe(80);
    expect(labelsWidth(412)).toBe(164);
    expect(labelsWidth(1001)).toBe(400);
  });
});

describe('the badge’s tooltip', () => {
  it('tooltip_lists_ten: 15 hidden refs — 10 names in the order of labels and «and 5 more»', () => {
    const hidden = Array.from({ length: 15 }, (_, i) => local(`b${String(14 - i).padStart(2, '0')}`));
    const lines = moreTitle(hidden, 15).split('\n');
    expect(lines).toEqual([
      ...Array.from({ length: 10 }, (_, i) => `b${String(i).padStart(2, '0')}`),
      TEXT.log.labelMoreTail(5),
    ]);
    expect(lines.at(-1)).toBe('and 5 more');
  });

  it('refs the companion did not send (refsMore) are counted, not named', () => {
    expect(moreTitle([local('x')], 3).split('\n')).toEqual(['x', 'and 2 more']);
    expect(moreTitle([local('x')], 1)).toBe('x');
  });
});

describe('the cache', () => {
  it('measures each text once, however often it is asked', () => {
    let calls = 0;
    const measure = cachedMeasure(text => (calls++, text.length));
    for (let i = 0; i < 100; i++) for (const text of ['main', 'v1.0', '+3']) measure(text);
    expect(calls).toBe(3);
  });

  it('is bounded: full, it starts again', () => {
    let calls = 0;
    const measure = cachedMeasure(text => (calls++, text.length), 2);
    for (const text of ['a', 'b', 'c', 'a']) measure(text);
    expect(calls).toBe(4);
  });
});
