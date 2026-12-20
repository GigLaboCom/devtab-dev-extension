/** Seam `ProjectLinks` (./store.ts): one suite for the extension's storage and the page's memory (./contract.ts). */
import { projectLinksContract } from './contract';
import { memoryProjectLinks, storedProjectLinks } from './storage';
import { PROJECT_LINKS_PREFIX, projectLinksKey } from './store';
import { fakeStorage } from '../../test/fakes';
import { describe, expect, it } from 'vitest';

projectLinksContract('chrome.storage.local', () => {
  const storage = fakeStorage();
  let writes = 0;
  const area = {
    get: storage.area.get,
    set: (items: Record<string, unknown>) => {
      writes += 1;
      return storage.area.set(items);
    },
    remove: (keys: string | string[]) => {
      writes += 1;
      return storage.area.remove(keys);
    },
  } as typeof storage.area;
  const page = () => storedProjectLinks(() => ({ area, onChanged: storage.onChanged, own: null }));
  return { store: page(), other: page, writes: () => writes };
});

projectLinksContract('the page’s memory', () => {
  const store = memoryProjectLinks({}, () => null);
  return { store, other: () => store };
});

describe('a project’s links by its id', () => {
  it('an e_ id is a project’s id here too', async () => {
    // A project made in the extension (project-entity) keeps its links as one of the companion's does.
    expect(projectLinksKey('e_k3m9qa2x7d')).toBe(`${PROJECT_LINKS_PREFIX}e_k3m9qa2x7d`);
    expect(projectLinksKey('x_k3m9qa2x7d')).toBeNull();
    const storage = fakeStorage();
    const store = storedProjectLinks(() => ({ area: storage.area, onChanged: storage.onChanged, own: null }));
    const answer = await store.add('e_k3m9qa2x7d', [{ url: 'https://tracker.example.com/x' }]);
    expect(answer.added).toHaveLength(1);
    expect((await store.list('e_k3m9qa2x7d')).map(l => l.url)).toEqual(['https://tracker.example.com/x']);
    expect(storage.rows.has(`${PROJECT_LINKS_PREFIX}e_k3m9qa2x7d`)).toBe(true);
  });
});
