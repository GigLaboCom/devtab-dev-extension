/**
 * Seam `CompletionSource` (./completionSource.ts, D66): one suite every source passes, then each source and the
 * factory. Off tells the module `off` and asks nobody; Words tells it `words` everywhere, and to ask the page (level 2)
 * only at a project's file where the companion's methods are there; a stale question asks nothing more and answers
 * nothing (on a fake clock).
 */
import { CODE_COMPLETION } from './completion';
import { completionSource, offCompletion, PROJECT_NAMES_LIMIT, wordsCompletion } from './completionSource';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompletionSource, ProjectCompletions } from './completionSource';

const query = { project: 'p1', path: 'src/a.rs', prefix: 'ite' };

/** A companion whose `names` answers after `ms` on the test's clock and records what it was asked. */
const fakeProject = (names: string[], ms = 0) => {
  const asked: unknown[] = [];
  const project: ProjectCompletions = {
    names: (q, signal) =>
      new Promise((resolve, reject) => {
        asked.push(q);
        const timer = setTimeout(
          () => resolve({ items: names.map(name => ({ name, kind: 'function' })), complete: true }),
          ms,
        );
        signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new DOMException('aborted', 'AbortError'));
        });
      }),
    paths: () => Promise.resolve({ items: [] }),
  };
  return { project, asked };
};

const SOURCES: [string, () => CompletionSource][] = [
  ['off', () => offCompletion],
  ['words without the companion', () => wordsCompletion()],
  ['words with the companion', () => wordsCompletion({ project: fakeProject(['items']).project })],
];

describe.each(SOURCES)('every completion source: %s', (_, make) => {
  it('tells the module a level it knows, and asks the page only at a project', () => {
    const source = make();
    for (const place of [{}, { project: 'p1', path: 'a.rs' }]) {
      const options = source.editorOptions(place);
      expect(['off', 'words']).toContain(options.level);
      if (!place.project) expect(options.host ?? false).toBe(false);
    }
  });

  it('answers with data and never throws, and an aborted question answers without asking', async () => {
    const source = make();
    const signal = AbortSignal.abort();
    const answer = await source.projectNames(query, signal);
    expect(['off', 'no-data']).toContain(answer.kind);
  });
});

describe('the sources', () => {
  afterEach(() => vi.useRealTimers());

  it('Off: the module is told off, nobody is asked', async () => {
    expect(offCompletion.editorOptions({ project: 'p1', path: 'a.rs' })).toEqual({ level: 'off' });
    expect(await offCompletion.projectNames(query)).toEqual({ kind: 'off' });
  });

  it('Words without the companion methods: level 1 everywhere, the module never asks, nothing is asked', async () => {
    const source = wordsCompletion({ labels: { keyword: 'keyword' } });
    expect(source.editorOptions({ project: 'p1', path: 'a.rs' })).toEqual({
      level: 'words',
      host: false,
      labels: { keyword: 'keyword' },
    });
    expect(await source.projectNames(query)).toEqual({ kind: 'no-data' });
  });

  it('Words with the companion: asks the page at a project file only — not at a scratch or in Compare code', async () => {
    const { project, asked } = fakeProject(['itemCount', 'items']);
    const source = wordsCompletion({ project });
    expect(source.editorOptions({ project: 'p1', path: 'a.rs' }).host).toBe(true);
    expect(source.editorOptions({}).host).toBe(false);
    expect(await source.projectNames(query)).toEqual({ kind: 'names', names: ['itemCount', 'items'] });
    expect(asked).toEqual([{ ...query, limit: PROJECT_NAMES_LIMIT }]);
  });

  it('a question made stale before the companion answers asks nothing more and answers no data', async () => {
    vi.useFakeTimers();
    const { project } = fakeProject(['items'], 300);
    const source = wordsCompletion({ project });
    const stale = new AbortController();
    const first = source.projectNames(query, stale.signal);
    await vi.advanceTimersByTimeAsync(100);
    stale.abort();
    expect(await first).toEqual({ kind: 'no-data' });
    // The next one is answered in its time.
    const next = source.projectNames({ ...query, prefix: 'item' });
    await vi.advanceTimersByTimeAsync(300);
    expect(await next).toEqual({ kind: 'names', names: ['items'] });
  });

  it('a refusal of the companion (a rate limit, an error) is no data, not an error', async () => {
    const project: ProjectCompletions = {
      names: () => Promise.reject(Object.assign(new Error('rate-limited'), { retryAfterMs: 500 })),
      paths: () => Promise.resolve({ items: [] }),
    };
    expect(await wordsCompletion({ project }).projectNames(query)).toEqual({ kind: 'no-data' });
  });
});

describe('the factory completionSource', () => {
  it('makes the source each choice names, and the default for one it does not know', () => {
    for (const choice of CODE_COMPLETION) expect(completionSource(choice).id).toBe(choice);
    expect(completionSource('precise' as never).id).toBe('words');
  });

  it('Off makes no list and no question even with the companion there', async () => {
    const { project, asked } = fakeProject(['items']);
    const source = completionSource('off', { project });
    expect(source.editorOptions({ project: 'p1', path: 'a.rs' })).toEqual({ level: 'off' });
    expect(await source.projectNames(query)).toEqual({ kind: 'off' });
    expect(asked).toEqual([]);
  });
});
