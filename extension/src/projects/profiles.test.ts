/** What the companion says of its browser profiles (./profiles.ts), as the page reads it. */
import { changedProfileOf, foldersElsewhere, otherProfiles, readProfiles, welcomeProfileOf } from './profiles';
import { describe, expect, it } from 'vitest';
import type { ProfileCaller, ProfilesList } from './profiles';

const own = { id: 'b_aaaaaaaaab', name: 'Work', named: true, namedMs: 5 };
const project = (id: string) => ({ id, name: `repo ${id}`, displayPath: `~/${id}` });
const profile = (id: string, projects: string[]) => ({
  id,
  name: id,
  named: false,
  namedMs: 0,
  seenMs: 0,
  scratches: 0,
  projects: projects.map(project),
});

describe('the browser profiles of a companion', () => {
  it('`welcome.profile`: not said — everybody’s; said in no known shape — unavailable, never an empty list', () => {
    expect(welcomeProfileOf(undefined)).toBeUndefined();
    expect(welcomeProfileOf({ state: 'chosen', ...own })).toEqual({ state: 'chosen', ...own });
    expect(welcomeProfileOf({ state: 'choose', profiles: [] })).toEqual({ state: 'choose', profiles: [] });
    for (const said of [{ state: 'unavailable' }, { state: 'chosen' }, { state: 'later' }, 'chosen', 7])
      expect(welcomeProfileOf(said)).toEqual({ state: 'unavailable' });
  });

  it('`profiles.changed`: the page’s own profile, or none yet', () => {
    expect(changedProfileOf({ profile: own })).toEqual(own);
    expect(changedProfileOf({ profile: null })).toBeNull();
    expect(changedProfileOf(null)).toBeNull();
  });

  it('`profiles.list` as far as it reads; an answer that is not one is an error', async () => {
    const caller = (answer: unknown): ProfileCaller => ({ call: () => Promise.resolve(answer) });
    const list = { profile: 'b_a', profiles: [profile('b_a', ['p1'])] };
    expect(await readProfiles(caller(list))).toEqual(list);
    expect(await readProfiles(caller({ profiles: [{ id: 'b_a' }, profile('b_b', [])] }))).toEqual({
      profiles: [profile('b_b', [])],
    });
    await expect(readProfiles(caller([]))).rejects.toThrow('profiles.list');
  });

  it('the others, and the folders they have and this one has not — each once, with whose it is', () => {
    const list: ProfilesList = {
      profile: 'b_a',
      profiles: [profile('b_a', ['p1']), profile('b_b', ['p1', 'p2']), profile('b_c', ['p3', 'p2'])],
    };
    expect(otherProfiles(list).map(p => p.id)).toEqual(['b_b', 'b_c']);
    expect(foldersElsewhere(list)).toEqual([
      { ...project('p2'), profiles: ['b_b', 'b_c'] },
      { ...project('p3'), profiles: ['b_c'] },
    ]);
  });
});
