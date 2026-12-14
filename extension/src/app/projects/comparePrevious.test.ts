/**
 * A point compared with the previous one (./comparePrevious.ts): which row is the previous one in a file's feed, which
 * one is newer, the stretch the companion did not watch between two, and what each side is called.
 */
import { gapBetween, hasText, newerOf, previousOf, sideTitle } from './comparePrevious';
import { formatTime } from './text';
import { describe, expect, it } from 'vitest';
import type { FilePoint } from '@src/projects/types';

let n = 0;
/** A row of a file's feed; the time only matters where a test says it. */
const row = (label: string, source: FilePoint['source'], content?: boolean, timeMs = 0): FilePoint => ({
  label,
  source,
  point: `${source}:${++n}`,
  size: 0,
  timeMs,
  ...(content !== undefined && { content }),
});
const saved = (content = true) => row('Saved', 'server', content);
const beforeEdit = (content = true) => row('Before edit', 'companion', content);
const commit = (content = true) => row('Second commit', 'commit', content);

describe('the previous point in a file’s feed', () => {
  it('the previous point is the next row below that keeps a text', () => {
    const feed = [saved(), saved(), beforeEdit(), commit()];
    expect(previousOf(feed, 0)).toEqual({ kind: 'point', index: 1, skipped: 0 });
    expect(previousOf(feed, 1)).toEqual({ kind: 'point', index: 2, skipped: 0 });
    expect(previousOf(feed, 2)).toEqual({ kind: 'point', index: 3, skipped: 0 });
  });

  it('rows of an unknown state are skipped and counted', () => {
    // A binary or too large file's copies: kept without a text, what the file held is not known.
    const feed = [saved(), beforeEdit(false), row('Before save', 'companion', false), saved(), beforeEdit(false)];
    expect(previousOf(feed, 0)).toEqual({ kind: 'point', index: 3, skipped: 2 });
    expect(previousOf(feed, 3)).toEqual({ kind: 'none', skipped: 1 });
  });

  it('«Before create», «Deleted while away» and a commit without the file stop with an empty side', () => {
    for (const empty of [
      row('Before create', 'companion', false),
      row('Deleted while away', 'companion', false),
      row('Remove notes.txt', 'commit', false),
    ]) {
      const feed = [saved(), beforeEdit(false), empty, row('Older', 'server')];
      expect(previousOf(feed, 0)).toEqual({ kind: 'absent', index: 2, skipped: 1 });
    }
  });

  it('the companion’s own «Deleted» says the file was not there; the server’s «Deleted» keeps its last version', () => {
    // Its own watching notes a file gone without a text: an empty side, not a row of an unknown state passed over.
    const gone = row('Deleted', 'companion', false);
    const feed = [row('External change', 'companion'), beforeEdit(false), gone, row('External change', 'companion')];
    expect(previousOf(feed, 0)).toEqual({ kind: 'absent', index: 2, skipped: 1 });
    expect(hasText(gone)).toBe(false);
    expect(newerOf(feed, 3)).toBe(0);
    // The server's «Deleted» points at the last version before the deletion: the previous version itself.
    const server = row('Deleted', 'server', true);
    expect(previousOf([saved(), server, saved()], 0)).toEqual({ kind: 'point', index: 1, skipped: 0 });
    const at = Date.UTC(2026, 11, 13, 9, 30);
    expect(sideTitle({ label: 'Deleted', source: 'companion', timeMs: at }, true)).toBe(
      `Deleted ${formatTime(at)}: no file`,
    );
  });

  it('the oldest row with a text has no previous; neither does one with only unknown rows below', () => {
    expect(previousOf([saved(), commit()], 1)).toEqual({ kind: 'none', skipped: 0 });
    expect(previousOf([saved()], 0)).toEqual({ kind: 'none', skipped: 0 });
    expect(previousOf([saved(), beforeEdit(false), row('Before save', 'companion', false)], 0)).toEqual({
      kind: 'none',
      skipped: 2,
    });
  });

  it('newer is the next row above that keeps a text', () => {
    const feed = [saved(), beforeEdit(false), row('Before create', 'companion', false), saved(), commit()];
    expect(newerOf(feed, 4)).toBe(3);
    expect(newerOf(feed, 3)).toBe(0);
    expect(newerOf(feed, 0)).toBeNull();
    expect(newerOf([commit()], 0)).toBeNull();
  });

  it('the feed’s own order decides, also within one millisecond', () => {
    // As the companion orders one millisecond: its copies, then the commits, then the server's points — never sorted.
    const copy = row('Before save', 'companion', true, 1000);
    const theCommit = row('Fix', 'commit', true, 1000);
    const server = row('Saved', 'server', true, 1000);
    const feed = [copy, theCommit, server];
    expect(previousOf(feed, 0)).toEqual({ kind: 'point', index: 1, skipped: 0 });
    expect(previousOf(feed, 1)).toEqual({ kind: 'point', index: 2, skipped: 0 });
    expect(newerOf(feed, 2)).toBe(1);
    expect(feed).toEqual([copy, theCommit, server]);
  });
});

describe('the stretch the companion did not watch between two points', () => {
  it('a gap that overlaps the stretch between the two is found; one that touches an end or lies outside is not', () => {
    const inside = { from: 150, to: 180 };
    const across = { from: 50, to: 120 };
    expect(gapBetween([inside], 100, 200)).toEqual(inside);
    expect(gapBetween([across], 100, 200)).toEqual(across);
    expect(gapBetween([{ from: 20, to: 300 }], 100, 200)).toEqual({ from: 20, to: 300 });
    expect(gapBetween([{ from: 50, to: 100 }], 100, 200)).toBeNull();
    expect(gapBetween([{ from: 200, to: 250 }], 100, 200)).toBeNull();
    expect(
      gapBetween(
        [
          { from: 10, to: 20 },
          { from: 300, to: 400 },
        ],
        100,
        200,
      ),
    ).toBeNull();
    expect(gapBetween([], 100, 200)).toBeNull();
    // Whichever of the two is the earlier.
    expect(gapBetween([inside], 200, 100)).toEqual(inside);
  });

  it('of several gaps the newest is said', () => {
    expect(
      gapBetween(
        [
          { from: 110, to: 120 },
          { from: 160, to: 170 },
          { from: 130, to: 140 },
        ],
        100,
        200,
      ),
    ).toEqual({ from: 160, to: 170 });
  });
});

describe('what each side is called', () => {
  it('side titles: «Before …» and server points by label, the server’s «Deleted» as the last version, a commit with its summary, an empty side with «no file»', () => {
    const at = Date.UTC(2026, 11, 11, 9, 30);
    const time = formatTime(at);
    expect(sideTitle({ label: 'Before edit', source: 'companion', timeMs: at }, false)).toBe(`Before edit ${time}`);
    expect(sideTitle({ label: 'Saved', source: 'server', timeMs: at }, false)).toBe(`Saved ${time}`);
    expect(sideTitle({ label: 'External change', source: 'companion', timeMs: at }, false)).toBe(
      `External change ${time}`,
    );
    expect(sideTitle({ label: 'Deleted', source: 'server', timeMs: at }, false)).toBe(
      `Last version before deletion, ${time}`,
    );
    expect(sideTitle({ label: 'Answer 404 with a formatted zero', source: 'commit', timeMs: at }, false)).toBe(
      `Commit Answer 404 with a formatted zero, ${time}`,
    );
    expect(sideTitle({ label: 'Before create', source: 'companion', timeMs: at }, true)).toBe(
      `Before create ${time}: no file`,
    );
    expect(sideTitle({ label: 'Remove notes.txt', source: 'commit', timeMs: at }, true)).toBe(
      `Commit Remove notes.txt, ${time}: no file`,
    );
  });

  it('a companion older than `content` is read by its labels', () => {
    // No `content` on any row: the rows are made without it.
    const feed = [row('Saved', 'server'), row('Deleted while away', 'companion'), row('Saved', 'server')];
    expect(feed.some(p => 'content' in p)).toBe(false);
    expect(feed.map(hasText)).toEqual([true, false, true]);
    expect(previousOf(feed, 0)).toEqual({ kind: 'absent', index: 1, skipped: 0 });
    expect(previousOf(feed, 2)).toEqual({ kind: 'none', skipped: 0 });
    // A commit from such a companion is read as keeping its text.
    expect(previousOf([row('Saved', 'server'), row('Fix', 'commit')], 0)).toEqual({
      kind: 'point',
      index: 1,
      skipped: 0,
    });
  });
});
