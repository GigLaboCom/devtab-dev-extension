/**
 * One session, many views (./views.ts): what each page tells the others — the sessions it shows, where it is, where its
 * shells started — read back by another page; a page that went (its lock let go) says nothing.
 */
import { storedViews } from './views';
import { describe, expect, it } from 'vitest';

const memoryArea = () => {
  const data = new Map<string, unknown>();
  return {
    data,
    area: {
      get: async (keys: null) => (keys === null ? Object.fromEntries(data) : {}),
      set: async (items: Record<string, unknown>) => {
        for (const [k, v] of Object.entries(items)) data.set(k, structuredClone(v));
      },
      remove: async (key: string) => void data.delete(key),
    } as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'>,
  };
};

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('terminal views', () => {
  it('a project’s panel says what it shows; the Terminal section reads it, not its own, and where a shell started', async () => {
    const { area, data } = memoryArea();
    const held = new Set(['w_section000', 'w_project000']);
    const views = storedViews(() => area, { held: async () => held });
    const project = { kind: 'project', project: 'p_repo', name: 'repo' } as const;
    views.publish('w_project000', project, ['t_one', 't_two']);
    views.publish('w_section000', { kind: 'terminal' }, ['t_two']);
    views.started('t_one', project);
    await settle();
    const seen = await views.read('w_section000');
    expect(seen.shown.get('t_one')).toEqual([project]);
    expect(seen.shown.get('t_two')).toEqual([project]);
    expect(seen.started.get('t_one')).toEqual(project);
    const fromProject = await views.read('w_project000');
    expect(fromProject.shown.get('t_two')).toEqual([{ kind: 'terminal' }]);
    // A page that went: its record says nothing; one that shows nothing any more removes it.
    held.delete('w_project000');
    expect((await views.read('w_section000')).shown.size).toBe(0);
    views.publish('w_section000', { kind: 'terminal' }, []);
    await settle();
    expect(data.has('terminalViews.w_section000')).toBe(false);
  });
});
