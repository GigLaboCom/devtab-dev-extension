/** What the companion says of its browser profiles (./profiles.ts), as the page reads it. */
import { memoryProfileName } from './profileName';
import {
  browsersOf,
  changedProfileOf,
  continueAs,
  foldersElsewhere,
  newProfile,
  otherProfiles,
  readProfiles,
  welcomeProfileOf,
} from './profiles';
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

  it('which browsers a profile is in: as far as they are known here; a companion that says none — none', async () => {
    const caller = (browsers?: unknown): ProfileCaller => ({
      call: () =>
        Promise.resolve({ profiles: [{ ...profile('b_a', []), ...(browsers !== undefined && { browsers }) }] }),
    });
    const read = async (browsers?: unknown) => browsersOf((await readProfiles(caller(browsers))).profiles[0]!);
    expect(await read(['chrome', 'a later one', 'firefox'])).toEqual(['chrome', 'firefox']);
    expect(await read()).toEqual([]);
    expect(await read('chrome')).toEqual([]);
  });

  describe('the person’s answer', () => {
    /** A companion that answers `profile.choose` as asked, and what it was asked. */
    const companion = (answer: (params: { profile?: string }) => unknown) => {
      const asked: unknown[] = [];
      const caller: ProfileCaller = {
        call: (method, params) => {
          asked.push([method, params]);
          return Promise.resolve().then(() => (method === 'profile.choose' ? answer(params as never) : {}));
        },
      };
      return { asked, caller };
    };
    const work = { ...profile('b_work', []), name: 'Work', named: true, namedMs: 5 };
    const chosen = { id: 'b_work', name: 'Work', named: true, namedMs: 5 };

    it('«New profile»: asked for without one', async () => {
      const { asked, caller } = companion(() => own);
      await newProfile(caller);
      expect(asked).toEqual([['profile.choose', {}]]);
    });

    it('«Continue as»: the name kept here goes, so that it is not given to the other browser’s profile', async () => {
      const kept = memoryProfileName({ name: 'Firefox', namedMs: 900 });
      const { asked, caller } = companion(() => chosen);
      await continueAs(caller, kept, work);
      expect(asked).toEqual([['profile.choose', { profile: 'b_work' }]]);
      expect(kept.kept).toBeNull();
    });

    it('a companion that heard the name at the handshake has given it to that profile: its own is given back', async () => {
      const kept = memoryProfileName({ name: 'Firefox', namedMs: 900 });
      const { asked, caller } = companion(() => ({ ...chosen, name: 'Firefox', namedMs: 900 }));
      await continueAs(caller, kept, work);
      expect(asked).toEqual([
        ['profile.choose', { profile: 'b_work' }],
        ['profile.setName', { name: 'Work' }],
      ]);
      expect(kept.kept).toBeNull();
    });

    it('not taken: the name here is as it was, and the reason is the caller’s to say', async () => {
      const kept = memoryProfileName({ name: 'Firefox', namedMs: 900 });
      const { caller } = companion(() => Promise.reject(new Error('gone')));
      await expect(continueAs(caller, kept, work)).rejects.toThrow('gone');
      expect(kept.kept).toEqual({ name: 'Firefox', namedMs: 900 });
    });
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
