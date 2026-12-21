/**
 * The toolbar menu's ask when it opens (./projectsOnOpen.ts): asked of the service worker; what the rows come from read
 * again with any answer — projects made or none, the word on the connection may have changed (projects-offline-hide) —,
 * nothing when the answer is something it does not know or does not come at all.
 */
import { projectsOnOpen } from './projectsOnOpen';
import { MENU_PROJECTS_QUERY } from '@src/shared/menuProjectsWire';
import { describe, expect, it, vi } from 'vitest';

const REPO = { id: 'p_abcdefgh23', name: 'repo' };

const worker = (answer: unknown | Error) => {
  const asked: unknown[] = [];
  return {
    asked,
    runtime: {
      sendMessage: (message: unknown) => {
        asked.push(message);
        return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
      },
    } as unknown as Pick<typeof chrome.runtime, 'sendMessage'>,
  };
};

describe('the menu’s ask when it opens', () => {
  it('asks the worker and reads again what the rows come from, as the menu reads it', async () => {
    const w = worker({ projects: 1 });
    const read = vi.fn(() => Promise.resolve([REPO]));
    expect(await projectsOnOpen({ runtime: w.runtime, read })).toEqual([REPO]);
    expect(w.asked).toEqual([{ type: MENU_PROJECTS_QUERY }]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('none made: read again all the same — the word on the connection may have changed', async () => {
    const read = vi.fn(() => Promise.resolve([]));
    expect(await projectsOnOpen({ runtime: worker({ projects: 0 }).runtime, read })).toEqual([]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('an answer it does not know, no worker to answer: nothing, and nothing read', async () => {
    for (const answer of [undefined, { projects: 'x' }, { projects: -1 }, new Error('no receiver')]) {
      const read = vi.fn(() => Promise.resolve([REPO]));
      expect(await projectsOnOpen({ runtime: worker(answer).runtime, read })).toBeNull();
      expect(read).not.toHaveBeenCalled();
    }
  });
});
