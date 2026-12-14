/** Seam `ProjectLinks` (./store.ts): one suite for the extension's storage and the page's memory (./contract.ts). */
import { projectLinksContract } from './contract';
import { memoryProjectLinks, storedProjectLinks } from './storage';
import { fakeStorage } from '../../test/fakes';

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
