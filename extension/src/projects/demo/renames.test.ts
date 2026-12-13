/** The demo's walk through the page's renames (./renames.ts), on the companion's own cases (history-rename-follow §4.2). */
import { MAX_HOPS, belongs, chain, holds, renamedAway, renamedTo } from './renames';
import { describe, expect, it } from 'vitest';
import type { PageRename, Stretch } from './renames';

const file = (from: string, to: string, timeMs: number): PageRename => ({ timeMs, from, to, kind: 'file' });

describe('the history across the page’s renames, in the demo', () => {
  it('the demo follows a file, a folder and a chain as the companion does', () => {
    // A file renamed once: its stretch from the rename on, the old name's up to it (the copy «Before rename» at T).
    const once = [file('a', 'b', 100)];
    expect(chain(once, 'b')).toEqual({
      stretches: [
        { path: 'b', from: 100, until: null },
        { path: 'a', until: 100 },
      ],
      junctions: [{ timeMs: 100, from: 'a', to: 'b' }],
      away: null,
    });
    const [now, old] = chain(once, 'b').stretches as [Stretch, Stretch];
    expect([holds(now, 100), holds(now, 99), holds(old, 100), holds(old, 101)]).toEqual([true, false, true, false]);
    // A new file at the freed path: its own points after the rename, and where the earlier ones went.
    expect(chain(once, 'a')).toEqual({
      stretches: [{ path: 'a', after: 100, until: null }],
      junctions: [],
      away: { timeMs: 100, from: 'a', to: 'b' },
    });
    expect([
      renamedAway(once, 'a'),
      renamedAway(once, 'b'),
      renamedTo(once, 'a', 100),
      renamedTo(once, 'a', 99),
    ]).toEqual([true, false, 'b', null]);

    // A folder: the files it moved go on with their old paths; one made in it later starts its own history.
    const folder: PageRename[] = [{ timeMs: 200, from: 'src/w', to: 'src/p', kind: 'folder', files: ['x.ts'] }];
    expect(chain(folder, 'src/p/x.ts').junctions).toEqual([
      { timeMs: 200, from: 'src/w/x.ts', to: 'src/p/x.ts', folder: { from: 'src/w', to: 'src/p' } },
    ]);
    expect(chain(folder, 'src/p/y.ts')).toEqual({
      stretches: [{ path: 'src/p/y.ts', until: null }],
      junctions: [],
      away: null,
    });
    expect(belongs(folder, 'src/p/x.ts', 'src/w/x.ts', 150)).toBe(true);
    expect(belongs(folder, 'src/p/x.ts', 'src/w/x.ts', 250)).toBe(false);
    expect(belongs(folder, 'src/p/y.ts', 'src/w/x.ts', 150)).toBe(false);

    // There and back: three stretches; the oldest is the name asked for again. A chain longer than the limit stops.
    const back = [file('a', 'b', 100), file('b', 'a', 200)];
    expect(chain(back, 'a').stretches.map(s => s.path)).toEqual(['a', 'b', 'a']);
    expect(chain(back, 'a').junctions.map(j => `${j.from}→${j.to}`)).toEqual(['b→a', 'a→b']);
    const long = Array.from({ length: MAX_HOPS + 1 }, (_, i) => file(`f${i}`, `f${i + 1}`, i + 1));
    expect(chain(long, `f${MAX_HOPS + 1}`).junctions).toHaveLength(MAX_HOPS);
  });
});
