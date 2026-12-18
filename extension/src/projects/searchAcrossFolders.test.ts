/**
 * Find in files across a project's folders (./searchAcrossFolders.ts, project-folders-tree §4.5): one folder at a time
 * — the companion runs one search per connection —, the current one first, collapsed ones too; parts streamed under
 * their folder; a new query or «Stop» cancels and the queue ends; «Only {folder}» searches one.
 */
import { searchAcrossFolders, searchOrder } from './searchAcrossFolders';
import { CompanionError } from './types';
import { describe, expect, it } from 'vitest';
import type { FolderSearchEvent } from './searchAcrossFolders';
import type { SearchDone, SearchHit } from './types';

const A = 'p_aaaaaaaaaa';
const B = 'p_bbbbbbbbbb';
const C = 'p_cccccccccc';

const hit = (path: string): SearchHit => ({ path, matches: [{ line: 0, text: 'x', ranges: [[0, 1]] }] }) as SearchHit;
const done = (matches: number): SearchDone => ({ matches, files: matches, truncated: false }) as SearchDone;

/** A companion that answers one search at a time, by hand: what was asked, in order, and how to end each. */
const companion = () => {
  const asked: string[] = [];
  let open = 0;
  let most = 0;
  const pending: {
    folder: string;
    onHit: (hit: SearchHit) => void;
    end: (d: SearchDone) => void;
    fail: (e: unknown) => void;
  }[] = [];
  return {
    asked,
    most: () => most,
    pending,
    search: (folder: string, signal: AbortSignal, onHit: (hit: SearchHit) => void) =>
      new Promise<SearchDone>((resolve, reject) => {
        asked.push(folder);
        open += 1;
        most = Math.max(most, open);
        const settle = (): void => void (open -= 1);
        signal.addEventListener('abort', () => {
          settle();
          reject(new CompanionError('cancelled', 'cancelled'));
        });
        pending.push({
          folder,
          onHit,
          end: d => {
            settle();
            resolve(d);
          },
          fail: e => {
            settle();
            reject(e);
          },
        });
      }),
  };
};

const tick = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

describe('the order', () => {
  it('the current folder first, then the others in the project’s order; «Only» — that one; one not in the project — none', () => {
    expect(searchOrder([A, B, C], B)).toEqual([B, A, C]);
    expect(searchOrder([A, B, C], undefined)).toEqual([A, B, C]);
    expect(searchOrder([A, B, C], 'p_gone000000')).toEqual([A, B, C]);
    expect(searchOrder([A, B, C], B, C)).toEqual([C]);
    expect(searchOrder([A, B, C], B, 'p_gone000000')).toEqual([]);
  });
});

// project-folders-tree §12.1, 8 (the queue)
describe('the queue', () => {
  it('one folder at a time: the next starts when the one before ended; parts under their folder', async () => {
    const fake = companion();
    const events: FolderSearchEvent[] = [];
    const ended = searchAcrossFolders({
      folders: [B, A, C],
      search: fake.search,
      onEvent: e => events.push(e),
      signal: new AbortController().signal,
    });
    await tick();
    expect(fake.asked).toEqual([B]);
    fake.pending[0]!.onHit(hit('b.txt'));
    fake.pending[0]!.end(done(1));
    await tick();
    expect(fake.asked).toEqual([B, A]);
    fake.pending[1]!.end(done(0));
    await tick();
    fake.pending[2]!.onHit(hit('c.txt'));
    fake.pending[2]!.end(done(1));
    expect(await ended).toBe('done');
    expect(fake.asked).toEqual([B, A, C]);
    expect(fake.most()).toBe(1);
    expect(events.map(e => `${e.kind}:${e.folder}${e.kind === 'folder' ? `:${e.index}/${e.count}` : ''}`)).toEqual([
      `folder:${B}:1/3`,
      `hit:${B}`,
      `done:${B}`,
      `folder:${A}:2/3`,
      `done:${A}`,
      `folder:${C}:3/3`,
      `hit:${C}`,
      `done:${C}`,
    ]);
  });

  it('aborted by the page (a new query, «Stop»): the folder searching is cancelled and no other starts', async () => {
    const fake = companion();
    const controller = new AbortController();
    const ended = searchAcrossFolders({
      folders: [A, B],
      search: fake.search,
      onEvent: () => undefined,
      signal: controller.signal,
    });
    await tick();
    controller.abort();
    expect(await ended).toBe('aborted');
    await tick();
    expect(fake.asked).toEqual([A]);
  });

  it('cancelled by the companion (another tab’s search on the connection): the queue stops, said as stopped', async () => {
    const fake = companion();
    const ended = searchAcrossFolders({
      folders: [A, B],
      search: fake.search,
      onEvent: () => undefined,
      signal: new AbortController().signal,
    });
    await tick();
    fake.pending[0]!.fail(new CompanionError('cancelled', 'another search'));
    expect(await ended).toBe('stopped');
    expect(fake.asked).toEqual([A]);
  });

  it('`rate-limited` is asked again after the wait the companion names; a folder that fails is said and the queue goes on', async () => {
    const fake = companion();
    const waits: number[] = [];
    const events: FolderSearchEvent[] = [];
    const ended = searchAcrossFolders({
      folders: [A, B],
      search: fake.search,
      onEvent: e => events.push(e),
      signal: new AbortController().signal,
      wait: ms => {
        waits.push(ms);
        return Promise.resolve();
      },
    });
    await tick();
    fake.pending[0]!.fail(new CompanionError('rate-limited', 'wait', { retryAfterMs: 250 }));
    await tick();
    expect(waits).toEqual([250]);
    expect(fake.asked).toEqual([A, A]);
    fake.pending[1]!.end(done(0));
    await tick();
    fake.pending[2]!.fail(new Error('the folder is gone'));
    expect(await ended).toBe('done');
    expect(events.filter(e => e.kind === 'failed')).toEqual([
      { kind: 'failed', folder: B, message: 'the folder is gone' },
    ]);
  });
});
