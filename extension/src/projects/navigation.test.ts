/**
 * Seam `NavigationSource` (./navigation.ts, D64): the factory makes the source the setting names; every source passes
 * the same suite (data, never an exception; nothing asked once aborted); Off offers no jump and asks nothing of
 * anyone; By name, for now, answers «no data» and asks nothing either.
 */
import { byNameNavigation, navigationSource, offNavigation } from './navigation';
import { CODE_NAVIGATION } from '../editorSettings/navigation';
import { describe, expect, it, vi } from 'vitest';
import type { CodeNavigation } from '../editorSettings/navigation';
import type { NavigationSource, SymbolQueries } from './navigation';

/** Symbol methods that count every call: what a source would ask the companion. */
const countedSymbols = () => {
  const find = vi.fn<SymbolQueries['find']>(() => Promise.resolve([]));
  const outline = vi.fn<SymbolQueries['outline']>(() => Promise.resolve([]));
  return {
    symbols: { find, outline } satisfies SymbolQueries,
    calls: () => find.mock.calls.length + outline.mock.calls.length,
  };
};

const QUERY = { project: 'p1', path: 'src/main.ts', name: 'start' };
const FILE = { project: 'p1', path: 'src/main.ts' };

/** The suite every source passes, whichever the setting names. */
const contract = (name: string, make: (symbols: SymbolQueries) => NavigationSource) =>
  describe(`${name}: what every source does`, () => {
    it('answers with data, never an exception, for a declaration and for an outline', async () => {
      const source = make(countedSymbols().symbols);
      for (const answer of [await source.declarations(QUERY), await source.outline(FILE)])
        expect(['off', 'no-data', 'found']).toContain(answer.kind);
    });

    it('stands for a choice of the setting and says whether the editor offers the jump', () => {
      const source = make(countedSymbols().symbols);
      expect(CODE_NAVIGATION).toContain(source.id);
      expect(typeof source.offers).toBe('boolean');
    });

    it('asks nothing once the request is aborted', async () => {
      const { symbols, calls } = countedSymbols();
      const source = make(symbols);
      const stop = new AbortController();
      stop.abort();
      await source.declarations(QUERY, stop.signal);
      await source.outline(FILE, stop.signal);
      expect(calls()).toBe(0);
    });
  });

for (const choice of CODE_NAVIGATION) contract(choice, symbols => navigationSource(choice, { symbols }));

describe('the factory', () => {
  it('makes the source each choice names', () => {
    expect(navigationSource('off')).toBe(offNavigation);
    expect(navigationSource('byName').id).toBe('byName');
    expect(byNameNavigation().id).toBe('byName');
  });

  it('a choice it does not know (a later build’s, «precise») makes the default’s: By name', () => {
    expect(navigationSource('precise' as CodeNavigation).id).toBe('byName');
  });
});

describe('Off', () => {
  it('offers no jump — no ⌘-click, no underline, no key — and asks nothing of the companion', async () => {
    const { symbols, calls } = countedSymbols();
    const source = navigationSource('off', { symbols });
    expect(source.offers).toBe(false);
    expect(await source.declarations(QUERY)).toEqual({ kind: 'off' });
    expect(await source.outline(FILE)).toEqual({ kind: 'off' });
    expect(calls()).toBe(0);
  });
});

describe('By name (the stand-in until navigation is built)', () => {
  it('offers the jump, answers «no data» and asks nothing yet', async () => {
    const { symbols, calls } = countedSymbols();
    const source = navigationSource('byName', { symbols });
    expect(source.offers).toBe(true);
    expect(await source.declarations(QUERY)).toEqual({ kind: 'no-data' });
    expect(await source.outline(FILE)).toEqual({ kind: 'no-data' });
    expect(calls()).toBe(0);
  });
});
