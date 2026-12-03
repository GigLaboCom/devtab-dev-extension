/**
 * Seam `NavigationSource` (./navigation.ts, D64): the factory makes the source the setting names; every source passes
 * the same suite (data, never an exception; nothing asked once aborted); Off offers no jump and asks nothing of
 * anyone; By name asks the companion's `symbols.find` and `symbols.outline` and turns their answers into places — and
 * without them offers no jump, says it is unavailable and asks nothing.
 */
import { byNameNavigation, navigationSource, offNavigation } from './navigation';
import { CompanionError } from './types';
import { CODE_NAVIGATION } from '../editorSettings/navigation';
import { describe, expect, it, vi } from 'vitest';
import type { CodeNavigation } from '../editorSettings/navigation';
import type { NavigationSource, SymbolQueries } from './navigation';
import type { OutlineItem } from './types';

/** Symbol methods that count every call: what a source would ask the companion. */
const countedSymbols = () => {
  const find = vi.fn<SymbolQueries['find']>(() => Promise.resolve({ items: [], indexing: false, complete: true }));
  const outline = vi.fn<SymbolQueries['outline']>(() => Promise.resolve({ items: [], complete: true }));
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
      expect(source.offers && source.unavailable).toBe(false);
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

const range = (line: number, col: number, length: number) => ({
  start: { line, col },
  end: { line, col: col + length },
});

describe('By name', () => {
  it('asks symbols.find for the name and gives every declaration as a place', async () => {
    const { symbols } = countedSymbols();
    symbols.find.mockResolvedValueOnce({
      items: [
        { name: 'start', kind: 'function', path: 'src/a.ts', range: range(4, 16, 5) },
        { name: 'start', kind: 'method', container: 'Server', path: 'src/server.ts', range: range(10, 2, 5) },
      ],
      indexing: false,
      complete: true,
    });
    const source = navigationSource('byName', { symbols });
    expect(source.offers).toBe(true);
    expect(source.unavailable).toBe(false);
    expect(await source.declarations(QUERY)).toEqual({
      kind: 'found',
      indexing: false,
      places: [
        { path: 'src/a.ts', line: 4, column: 16, name: 'start', kind: 'function' },
        { path: 'src/server.ts', line: 10, column: 2, name: 'start', kind: 'method', container: 'Server' },
      ],
    });
    expect(symbols.find).toHaveBeenCalledWith({ project: 'p1', name: 'start' }, undefined);
  });

  it('says when the index is still being built', async () => {
    const { symbols } = countedSymbols();
    symbols.find.mockResolvedValueOnce({ items: [], indexing: true, complete: false });
    expect(await navigationSource('byName', { symbols }).declarations(QUERY)).toEqual({
      kind: 'found',
      indexing: true,
      places: [],
    });
  });

  it('gives the outline as one list in the file’s order, each with its depth', async () => {
    const { symbols } = countedSymbols();
    const node = (name: string, line: number, children: OutlineItem[] = []): OutlineItem => ({
      name,
      kind: 'class' as const,
      range: range(line, 0, 20),
      selectionRange: range(line, 6, name.length),
      children,
    });
    symbols.outline.mockResolvedValueOnce({
      items: [node('Server', 1, [node('start', 2), node('stop', 5)]), node('main', 9)],
      complete: true,
    });
    const answer = await navigationSource('byName', { symbols }).outline(FILE);
    expect(answer.kind === 'found' && answer.places.map(p => [p.name, p.line, p.column, p.depth])).toEqual([
      ['Server', 1, 6, 0],
      ['start', 2, 6, 1],
      ['stop', 5, 6, 1],
      ['main', 9, 6, 0],
    ]);
    expect(symbols.outline).toHaveBeenCalledWith(FILE, undefined);
  });

  it('a refusal of the companion is «no data», never an exception', async () => {
    const { symbols } = countedSymbols();
    symbols.find.mockRejectedValueOnce(new CompanionError('rate-limited', 'slow down', { retryAfterMs: 500 }));
    symbols.outline.mockRejectedValueOnce(new CompanionError('too-large', 'too large', { size: 1, limit: 0 }));
    const source = navigationSource('byName', { symbols });
    expect(await source.declarations(QUERY)).toEqual({ kind: 'no-data' });
    expect(await source.outline(FILE)).toEqual({ kind: 'no-data' });
  });

  it('an answer that comes after the request was aborted is dropped', async () => {
    const { symbols } = countedSymbols();
    const stop = new AbortController();
    symbols.find.mockImplementationOnce(() => {
      stop.abort();
      return Promise.resolve({ items: [], indexing: false, complete: true });
    });
    expect(await navigationSource('byName', { symbols }).declarations(QUERY, stop.signal)).toEqual({
      kind: 'no-data',
    });
  });

  it('without the companion’s methods offers no jump, is unavailable and asks nothing', async () => {
    const source = byNameNavigation();
    expect(source.offers).toBe(false);
    expect(source.unavailable).toBe(true);
    expect(await source.declarations(QUERY)).toEqual({ kind: 'no-data' });
    expect(await source.outline(FILE)).toEqual({ kind: 'no-data' });
  });
});
