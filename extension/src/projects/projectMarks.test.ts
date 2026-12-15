/**
 * Seam `ProjectMarks` (./projectMarks.ts): one contract for both implementations — over chrome.storage.local (a fake
 * area shared by two pages) and the page's memory —, then what only the page's default does without any storage.
 */
import { PROJECT_MARK_PREFIX, chromeProjectMarks, memoryProjectMarks, storedProjectMarks } from './projectMarks';
import { fakeStorage } from '../test/fakes';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChosenProjectMark } from './projectMark';
import type { ProjectMarks } from './projectMarks';

interface Pages {
  /** The page under test. */
  marks: ProjectMarks;
  /** Another page of the same profile. */
  other: ProjectMarks;
  /** What is kept under the project's key, where the implementation has one. */
  record?: (id: string) => unknown;
}

const IMPLEMENTATIONS: Array<[string, () => Pages]> = [
  [
    'chrome.storage.local',
    () => {
      const storage = fakeStorage();
      const page = () => storedProjectMarks(() => ({ area: storage.area, onChanged: storage.onChanged }));
      return { marks: page(), other: page(), record: id => storage.rows.get(PROJECT_MARK_PREFIX + id) };
    },
  ],
  [
    'the page’s memory',
    () => {
      const marks = memoryProjectMarks();
      return { marks, other: marks };
    },
  ],
];

describe.each(IMPLEMENTATIONS)('seam ProjectMarks: %s', (_, make) => {
  it('a choice is kept under the project’s own key, with its version', async () => {
    const { marks, record } = make();
    await marks.set('p_abcdefgh23', { colour: 'green' });
    expect(await marks.get('p_abcdefgh23')).toEqual({ colour: 'green' });
    if (record) expect(record('p_abcdefgh23')).toEqual({ version: 1, colour: 'green' });
    await marks.set('p_abcdefgh23', { colour: 'green', letter: 'G' });
    expect(await marks.get('p_abcdefgh23')).toEqual({ colour: 'green', letter: 'G' });
    if (record) expect(record('p_abcdefgh23')).toEqual({ version: 1, colour: 'green', letter: 'G' });
    // Another project is another key.
    expect(await marks.get('p_hostile001')).toBeNull();
    if (record) expect(record('p_hostile001')).toBeUndefined();
  });

  it('an e_ id is a project’s id here too', async () => {
    const { marks, other, record } = make();
    const heard: string[] = [];
    other.watch(id => heard.push(id));
    await marks.set('e_k3m9qa2x7d', { colour: 'cyan' });
    expect(await marks.get('e_k3m9qa2x7d')).toEqual({ colour: 'cyan' });
    expect([...(await marks.getMany(['e_k3m9qa2x7d', 'p_abcdefgh23'])).keys()]).toEqual(['e_k3m9qa2x7d']);
    if (record) expect(record('e_k3m9qa2x7d')).toEqual({ version: 1, colour: 'cyan' });
    expect(heard).toEqual(['e_k3m9qa2x7d']);
  });

  it('no part chosen removes the key', async () => {
    const { marks, record } = make();
    await marks.set('p_abcdefgh23', { colour: 'green', letter: 'G' });
    await marks.set('p_abcdefgh23', {});
    expect(await marks.get('p_abcdefgh23')).toBeNull();
    if (record) expect(record('p_abcdefgh23')).toBeUndefined();
  });

  it('an unknown colour and a letter outside the packaged ones are not kept', async () => {
    const { marks, record } = make();
    await marks.set('p_abcdefgh23', { colour: 'magenta', letter: 'Я' } as unknown as ChosenProjectMark);
    expect(await marks.get('p_abcdefgh23')).toEqual({ letter: 'Я' });
    await marks.set('p_abcdefgh23', { colour: 'cyan', letter: 'g' });
    expect(await marks.get('p_abcdefgh23')).toEqual({ colour: 'cyan' });
    if (record) expect(record('p_abcdefgh23')).toEqual({ version: 1, colour: 'cyan' });
    // Nothing good left: nothing kept.
    await marks.set('p_abcdefgh23', { colour: 'magenta', letter: '日' } as unknown as ChosenProjectMark);
    expect(await marks.get('p_abcdefgh23')).toBeNull();
    // An id of another form is no project.
    await marks.set('../x', { colour: 'red' });
    expect(await marks.get('../x')).toBeNull();
  });

  it('a change made on any page reaches every watcher with its project', async () => {
    const { marks, other } = make();
    const here: Array<[string, ChosenProjectMark | null]> = [];
    const there: Array<[string, ChosenProjectMark | null]> = [];
    const undoHere = marks.watch((id, chosen) => here.push([id, chosen]));
    const undoThere = other.watch((id, chosen) => there.push([id, chosen]));
    await other.set('p_abcdefgh23', { colour: 'green' });
    await marks.set('p_hostile001', { letter: 'Ж' });
    await other.set('p_abcdefgh23', {});
    const said: Array<[string, ChosenProjectMark | null]> = [
      ['p_abcdefgh23', { colour: 'green' }],
      ['p_hostile001', { letter: 'Ж' }],
      ['p_abcdefgh23', null],
    ];
    // The page that wrote hears it too.
    expect(here).toEqual(said);
    expect(there).toEqual(said);
    undoHere();
    await other.set('p_abcdefgh23', { colour: 'red' });
    expect(here).toHaveLength(3);
    expect(there).toHaveLength(4);
    undoThere();
  });

  it('many projects are read at once; a project with no record is not in the answer', async () => {
    const { marks } = make();
    await marks.set('p_a', { colour: 'yellow' });
    await marks.set('p_b', { letter: '9' });
    const many = await marks.getMany(['p_a', 'p_b', 'p_c']);
    expect([...many.entries()]).toEqual([
      ['p_a', { colour: 'yellow' }],
      ['p_b', { letter: '9' }],
    ]);
    expect((await marks.getMany([])).size).toBe(0);
  });
});

describe('seam ProjectMarks: the stored records', () => {
  it('a record of another shape or version reads as no choice, and is left until the next write', async () => {
    const storage = fakeStorage();
    storage.rows.set(`${PROJECT_MARK_PREFIX}p_a`, { version: 2, colour: 'green' });
    storage.rows.set(`${PROJECT_MARK_PREFIX}p_b`, { version: 1, colour: 'magenta', letter: 'B' });
    const marks = storedProjectMarks(() => ({ area: storage.area, onChanged: storage.onChanged }));
    expect(await marks.get('p_a')).toBeNull();
    expect(await marks.get('p_b')).toEqual({ letter: 'B' });
    expect(storage.rows.get(`${PROJECT_MARK_PREFIX}p_a`)).toEqual({ version: 2, colour: 'green' });
    // Another key of the area is no project's mark.
    const seen: string[] = [];
    marks.watch(id => seen.push(id));
    await storage.area.set({ 'projects.state.p_a': {}, [`${PROJECT_MARK_PREFIX}../x`]: { version: 1 } });
    expect(seen).toEqual([]);
  });

  it('an area that fails is no choice and no error', async () => {
    const failing = {
      get: () => Promise.reject(new Error('gone')),
      set: () => Promise.reject(new Error('gone')),
      remove: () => Promise.reject(new Error('gone')),
    } as unknown as chrome.storage.StorageArea;
    const marks = storedProjectMarks(() => ({ area: failing }));
    expect(await marks.get('p_a')).toBeNull();
    expect((await marks.getMany(['p_a'])).size).toBe(0);
    await expect(marks.set('p_a', { colour: 'red' })).resolves.toBeUndefined();
    await expect(marks.set('p_a', {})).resolves.toBeUndefined();
    expect(marks.watch(() => undefined)).toBeTypeOf('function');
  });
});

describe('seam ProjectMarks: the page’s default', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('without storage nothing fails and nothing is kept past the page', async () => {
    vi.stubGlobal('chrome', undefined);
    const page = chromeProjectMarks();
    const seen: string[] = [];
    page.watch(id => seen.push(id));
    await page.set('p_abcdefgh23', { colour: 'green' });
    expect(await page.get('p_abcdefgh23')).toEqual({ colour: 'green' });
    expect(seen).toEqual(['p_abcdefgh23']);
    // The next page starts with nothing.
    expect(await chromeProjectMarks().get('p_abcdefgh23')).toBeNull();
  });

  it('with storage it is chrome.storage.local’s', async () => {
    const storage = fakeStorage();
    vi.stubGlobal('chrome', { storage: { local: storage.area, onChanged: storage.onChanged } });
    await chromeProjectMarks().set('p_abcdefgh23', { letter: 'Q' });
    expect(storage.rows.get(`${PROJECT_MARK_PREFIX}p_abcdefgh23`)).toEqual({ version: 1, letter: 'Q' });
    expect(await chromeProjectMarks().get('p_abcdefgh23')).toEqual({ letter: 'Q' });
  });
});
