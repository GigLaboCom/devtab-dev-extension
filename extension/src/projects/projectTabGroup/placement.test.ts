/**
 * A link's tab handed to the service worker for its project's group (./placement.ts): once, with the project and the
 * page's tab; never a rejection.
 */
import { projectTabGroupPlacement } from './placement';
import { describe, expect, it, vi } from 'vitest';

const owner = { id: 'p_abcdefgh23', name: 'repo' };

describe('a link’s tab in its project’s group', () => {
  it('a link’s tab is handed to the service worker once, with the project and the page’s tab; it never rejects, also when nothing answers', async () => {
    const sendMessage = vi.fn(async () => ({ v: 1, did: 'grouped' }));
    const placement = projectTabGroupPlacement(() => ({ sendMessage }) as never);
    await placement.place({ id: 41, windowId: 2 }, owner, { id: 7, windowId: 2, index: 3 });
    await placement.place({ id: 42, windowId: 5 }, owner, null);
    expect(sendMessage.mock.calls).toEqual([
      [{ type: 'projectTabGroup/place', v: 1, tabId: 41, project: 'p_abcdefgh23', page: 7 }],
      [{ type: 'projectTabGroup/place', v: 1, tabId: 42, project: 'p_abcdefgh23', page: null }],
    ]);
    // The name of the project, the link's address: never sent.
    expect(JSON.stringify(sendMessage.mock.calls)).not.toContain('repo');

    const silent = projectTabGroupPlacement(
      () =>
        ({
          sendMessage: () => Promise.reject(new Error('Could not establish connection. Receiving end does not exist.')),
        }) as never,
    );
    await expect(silent.place({ id: 43, windowId: 2 }, owner, null)).resolves.toBeUndefined();
    const throwing = projectTabGroupPlacement(
      () =>
        ({
          sendMessage: () => {
            throw new Error('Extension context invalidated.');
          },
        }) as never,
    );
    await expect(throwing.place({ id: 44, windowId: 2 }, owner, null)).resolves.toBeUndefined();
    await expect(projectTabGroupPlacement(() => null).place({ id: 45, windowId: 2 }, owner, null)).resolves.toBe(
      undefined,
    );
  });
});
