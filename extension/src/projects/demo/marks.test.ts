/**
 * The marks as the demo serves them (./marks.ts): the file at a label by the companion's rule (history-labels §4.5,
 * its table), which labels a file's feed reaches (§4.4), and the window of a page of the project's feed (A.4). The
 * scripted companion's copy of the rule (scripts/e2e-projects/markMethods.mjs) answers the same table.
 */
import { fileMarks, stateAt, windowMarks } from './marks';
import { stateAt as scriptedStateAt } from '../../../../scripts/e2e-projects/markMethods.mjs';
import { describe, expect, it } from 'vitest';
import type { Mark, MarkState } from '../types';
import type { MarkedPoint } from './marks';

const S = (label: string, timeMs: number, content = true): MarkedPoint => ({
  point: `s:${label}@${timeMs}`,
  label,
  source: 'server',
  timeMs,
  content,
});
const K = (label: string, timeMs: number, content = true): MarkedPoint => ({
  point: `c:${label}@${timeMs}`,
  label,
  source: 'companion',
  timeMs,
  content,
});
const G = (label: string, timeMs: number): MarkedPoint => ({
  point: `g:${label}@${timeMs}`,
  label,
  source: 'commit',
  timeMs,
  content: true,
});
const newestFirst = (points: MarkedPoint[]): MarkedPoint[] => [...points].sort((a, b) => b.timeMs - a.timeMs);
const version = (p: MarkedPoint): MarkState => ({ state: 'version', point: p.point });

const M = 100;
/** The table of §4.5: the points of a file, whether it is there now, and the file at a label of time 100. */
const TABLE: Array<[string, MarkedPoint[], boolean, MarkState]> = [
  ['the server’s save before', [S('Saved', 90)], true, version(S('Saved', 90))],
  ['a copy before, the server’s save after', [K('Before save', 90), S('Saved', 91)], true, version(S('Saved', 91))],
  [
    'two copies, the server did not write',
    [K('Before save', 90), K('Before save', 150)],
    true,
    version(K('Before save', 150)),
  ],
  ['a copy before and nothing after, the file there', [K('Before save', 90)], true, { state: 'now' }],
  [
    'a copy before and nothing after, the file gone without a point',
    [K('Before save', 90)],
    false,
    { state: 'unknown' },
  ],
  ['a copy at the label’s time comes after it', [K('Before save', 100)], true, version(K('Before save', 100))],
  [
    'the server’s save at the label’s time comes before it',
    [S('Saved', 100), K('Before save', 130)],
    true,
    version(S('Saved', 100)),
  ],
  ['made after the label', [K('Before create', 120, false)], true, { state: 'absent' }],
  ['deleted before the label', [S('Deleted', 80)], false, { state: 'absent' }],
  ['found while away without its text', [K('Changed while away', 95, false)], true, { state: 'unknown' }],
  [
    'a copy before, found while away after',
    [K('Before save', 90), K('Changed while away', 130)],
    true,
    { state: 'unknown' },
  ],
  ['nothing before the label, a copy after', [K('Before save', 130)], true, version(K('Before save', 130))],
];

describe('the file at a label', () => {
  it.each(TABLE)('%s', (_name, points, fileNow, at) => {
    expect(stateAt(newestFirst(points), M, fileNow)).toEqual(at);
    expect(scriptedStateAt(newestFirst(points), M, fileNow)).toEqual(at);
  });

  it('leaves the commits out of the rule', () => {
    expect(stateAt([G('Fix', 95), K('Before save', 90)], M, true)).toEqual({ state: 'now' });
  });
});

const mark = (id: string, timeMs: number, kind: Mark['kind'] = 'user'): Mark => ({
  id,
  timeMs,
  kind,
  name: id,
  ...(kind === 'system' && { operation: 'commit' as const }),
});

describe('the labels of a file’s feed', () => {
  it('a label shows once the file has a point (a commit too) at or before it; a system mark never', () => {
    const points = newestFirst([G('Add', 50), S('Saved', 90)]);
    const marks = [
      mark('m_aaaaaaaaaa', 40),
      mark('m_bbbbbbbbbb', 50),
      mark('m_cccccccccc', 95),
      mark('m_dddddddddd', 96, 'system'),
    ];
    expect(fileMarks(marks, points, true).map(m => [m.mark.id, m.at])).toEqual([
      ['m_cccccccccc', version(S('Saved', 90))],
      // Only the commit is at or before it, and the commit is not the disk: not known.
      ['m_bbbbbbbbbb', { state: 'unknown' }],
    ]);
  });
});

describe('the marks of a page of the project’s feed', () => {
  it('takes each mark once: three pages of two over points 1000, 900, 800 and marks 1000, 950, 900, 850, 100', () => {
    const marks = [1000, 950, 900, 850, 100].map((t, i) => mark(`m_${'abcde'[i]!.repeat(10)}`, t));
    const pages = [windowMarks(marks, { hi: null, lo: 900 }), windowMarks(marks, { hi: 900, lo: 0 })].map(page =>
      page.map(m => m.timeMs),
    );
    expect(pages).toEqual([
      [1000, 950, 900],
      [850, 100],
    ]);
    expect(windowMarks(marks, { hi: null, lo: 0, since: 900 }).map(m => m.timeMs)).toEqual([1000, 950, 900]);
  });
});
