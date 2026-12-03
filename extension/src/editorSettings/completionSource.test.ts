/**
 * Seam `CompletionSource` (./completionSource.ts, D66): one suite every source passes, then each source and the
 * factory. Off tells the module `off` and asks nobody; Words tells it `words` everywhere, and to ask the page (level 2)
 * only at a project's file where the companion's methods are there — never at a scratch, in «Compare code» or at a file
 * outside projects; a stale question asks nothing more and answers nothing; a refusal (the companion's rate limit) is no
 * data, and the source asks nothing until the wait it named passed (all on a fake clock).
 */
import { CODE_COMPLETION } from './completion';
import { completionSource, offCompletion, PROJECT_NAMES_LIMIT, wordsCompletion } from './completionSource';
import { CompanionError } from '@src/projects/types';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompletionSource, ProjectCompletions } from './completionSource';

const query = { project: 'p1', path: 'src/a.rs', prefix: 'ite' };
const pathQuery = { project: 'p1', from: 'src/a.ts', prefix: './s' };

/** A companion whose methods answer after `ms` on the test's clock and record what they were asked. */
const fakeProject = (names: string[], ms = 0) => {
  const asked: unknown[] = [];
  const later = <T>(q: unknown, value: T, signal?: AbortSignal) =>
    new Promise<T>((resolve, reject) => {
      asked.push(q);
      const timer = setTimeout(() => resolve(value), ms);
      signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new CompanionError('cancelled', 'the call was cancelled'));
      });
    });
  const project: ProjectCompletions = {
    names: (q, signal) =>
      later(
        q,
        { items: names.map(name => ({ name, kind: 'function' as const, path: 'src/b.rs' })), complete: true },
        signal,
      ),
    paths: (q, signal) =>
      later(
        q,
        {
          items: [
            { name: 'src', kind: 'dir' as const },
            { name: 'setup.ts', kind: 'file' as const },
          ],
          complete: true,
        },
        signal,
      ),
  };
  return { project, asked };
};

/** A companion that refuses every call with `error`, and counts the calls. */
const refusing = (error: unknown) => {
  let calls = 0;
  const project: ProjectCompletions = {
    names: () => (calls++, Promise.reject(error)),
    paths: () => (calls++, Promise.reject(error)),
  };
  return { project, calls: () => calls };
};

const SOURCES: [string, () => CompletionSource][] = [
  ['off', () => offCompletion],
  ['words without the companion', () => wordsCompletion()],
  ['words with the companion', () => wordsCompletion({ project: fakeProject(['items']).project })],
];

describe.each(SOURCES)('every completion source: %s', (_, make) => {
  it('tells the module a level it knows, and asks the page only at a project’s file', () => {
    const source = make();
    for (const place of [{}, { project: 'p1' }, { project: 'p1', path: 'a.rs' }]) {
      const options = source.editorOptions(place);
      expect(['off', 'words']).toContain(options.level);
      if (!place.project || !('path' in place)) expect(options.host ?? false).toBe(false);
    }
  });

  it('answers with data and never throws, and an aborted question answers without asking', async () => {
    const source = make();
    const signal = AbortSignal.abort();
    expect(['off', 'no-data']).toContain((await source.projectNames(query, signal)).kind);
    expect(['off', 'no-data']).toContain((await source.projectPaths(pathQuery, signal)).kind);
  });
});

describe('the sources', () => {
  afterEach(() => vi.useRealTimers());

  it('Off: the module is told off, nobody is asked', async () => {
    expect(offCompletion.editorOptions({ project: 'p1', path: 'a.rs' })).toEqual({ level: 'off' });
    expect(await offCompletion.projectNames(query)).toEqual({ kind: 'off' });
    expect(await offCompletion.projectPaths(pathQuery)).toEqual({ kind: 'off' });
  });

  it('Words without the companion methods: level 1 everywhere, the module never asks, nothing is asked', async () => {
    const source = wordsCompletion({ labels: { keyword: 'keyword' } });
    expect(source.editorOptions({ project: 'p1', path: 'a.rs' })).toEqual({
      level: 'words',
      host: false,
      labels: { keyword: 'keyword' },
    });
    expect(await source.projectNames(query)).toEqual({ kind: 'no-data' });
    expect(await source.projectPaths(pathQuery)).toEqual({ kind: 'no-data' });
  });

  it('the level by the place: level 2 at a project’s file only — not a scratch, «Compare code», a file outside projects', () => {
    const source = wordsCompletion({ project: fakeProject([]).project });
    // A project's file.
    expect(source.editorOptions({ project: 'p1', path: 'src/a.rs' }).host).toBe(true);
    // A scratch, «Compare code», a file opened from the system: no project.
    expect(source.editorOptions({}).host).toBe(false);
    expect(source.editorOptions({ path: 'notes.txt' }).host).toBe(false);
    // A project with no file open: nothing to ask about.
    expect(source.editorOptions({ project: 'p1' }).host).toBe(false);
  });

  it('Words with the companion: a project’s names, and a path’s entries — a folder’s with `/` after it', async () => {
    const { project, asked } = fakeProject(['itemCount', 'items']);
    const source = wordsCompletion({ project });
    expect(await source.projectNames(query)).toEqual({ kind: 'names', names: ['itemCount', 'items'] });
    expect(await source.projectPaths(pathQuery)).toEqual({ kind: 'names', names: ['src/', 'setup.ts'] });
    expect(asked).toEqual([
      { ...query, limit: PROJECT_NAMES_LIMIT },
      { ...pathQuery, limit: PROJECT_NAMES_LIMIT },
    ]);
  });

  it('a question made stale before the companion answers asks nothing more and answers no data', async () => {
    vi.useFakeTimers();
    const { project, asked } = fakeProject(['items'], 300);
    const source = wordsCompletion({ project });
    const stale = new AbortController();
    const first = source.projectNames(query, stale.signal);
    await vi.advanceTimersByTimeAsync(100);
    stale.abort();
    expect(await first).toEqual({ kind: 'no-data' });
    const stalePath = new AbortController();
    const path = source.projectPaths(pathQuery, stalePath.signal);
    stalePath.abort();
    expect(await path).toEqual({ kind: 'no-data' });
    // The next one is answered in its time; a cancel was no refusal, so nothing waits.
    const next = source.projectNames({ ...query, prefix: 'item' });
    await vi.advanceTimersByTimeAsync(300);
    expect(await next).toEqual({ kind: 'names', names: ['items'] });
    expect(asked).toHaveLength(3);
  });

  it('`rate-limited`: no data, never an error, and nothing asked until the wait it named passed', async () => {
    vi.useFakeTimers();
    const { project, calls } = refusing(new CompanionError('rate-limited', 'too many', { retryAfterMs: 500 }));
    const source = wordsCompletion({ project });
    expect(await source.projectNames(query)).toEqual({ kind: 'no-data' });
    expect(calls()).toBe(1);
    // Inside the wait: neither names nor paths are asked.
    await vi.advanceTimersByTimeAsync(499);
    expect(await source.projectNames(query)).toEqual({ kind: 'no-data' });
    expect(await source.projectPaths(pathQuery)).toEqual({ kind: 'no-data' });
    expect(calls()).toBe(1);
    // After it: asked again.
    await vi.advanceTimersByTimeAsync(1);
    expect(await source.projectPaths(pathQuery)).toEqual({ kind: 'no-data' });
    expect(calls()).toBe(2);
  });

  it('a refusal that names no wait (an error, a lost connection) is no data, and the next question is asked', async () => {
    const { project, calls } = refusing(new CompanionError('not-running', 'gone'));
    const source = wordsCompletion({ project });
    expect(await source.projectNames(query)).toEqual({ kind: 'no-data' });
    expect(await source.projectNames(query)).toEqual({ kind: 'no-data' });
    expect(calls()).toBe(2);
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
    expect(await source.projectPaths(pathQuery)).toEqual({ kind: 'off' });
    expect(asked).toEqual([]);
  });
});
