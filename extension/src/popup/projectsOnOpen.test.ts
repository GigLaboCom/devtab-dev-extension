/**
 * The toolbar menu's projects when it opens with none (./projectsOnOpen.ts): asked of the service worker; the
 * projects read again when it made some, nothing when it answers 0, something it does not know or nothing at all.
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

describe('the menu’s projects when it opened with none', () => {
  it('asks the worker and reads the projects it made, as the menu reads them', async () => {
    const w = worker({ projects: 1 });
    const read = vi.fn(() => Promise.resolve([REPO]));
    expect(await projectsOnOpen({ runtime: w.runtime, read })).toEqual([REPO]);
    expect(w.asked).toEqual([{ type: MENU_PROJECTS_QUERY }]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('none made, an answer it does not know, no worker to answer: nothing, and nothing read', async () => {
    for (const answer of [{ projects: 0 }, undefined, { projects: 'x' }, { projects: -1 }, new Error('no receiver')]) {
      const read = vi.fn(() => Promise.resolve([REPO]));
      expect(await projectsOnOpen({ runtime: worker(answer).runtime, read })).toBeNull();
      expect(read).not.toHaveBeenCalled();
    }
  });

  it('the registry still empty when read again: nothing', async () => {
    expect(
      await projectsOnOpen({ runtime: worker({ projects: 2 }).runtime, read: () => Promise.resolve([]) }),
    ).toBeNull();
  });
});
