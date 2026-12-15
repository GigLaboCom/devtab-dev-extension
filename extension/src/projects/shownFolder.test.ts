/**
 * Seam `ShownFolders` (./shownFolder.ts, project-parts §4.3): the folder a project with several folders showed last.
 */
import { shownFolderOf } from './projectEntities';
import { SHOWN_FOLDER_PREFIX, memoryShownFolders, storedShownFolders } from './shownFolder';
import { fakeStorage } from '../test/fakes';
import { expect, it } from 'vitest';

const DOCS = 'e_k3m9qa2x7d';
const A = 'p_abcdefgh23';
const B = 'p_hostile001';

// project-parts §12.1, 15
it('the shown folder is remembered per project; another version or a folder no longer there reads as none', async () => {
  const storage = fakeStorage();
  const shown = storedShownFolders(() => storage.area);
  expect(await shown.get(DOCS)).toBeNull();
  await shown.set(DOCS, B);
  expect(storage.rows.get(SHOWN_FOLDER_PREFIX + DOCS)).toEqual({ version: 1, folder: B });
  expect(await shown.get(DOCS)).toBe(B);
  expect(await shown.get('e_other00000')).toBeNull();
  // Another version: none.
  storage.rows.set(SHOWN_FOLDER_PREFIX + DOCS, { version: 2, folder: B });
  expect(await shown.get(DOCS)).toBeNull();
  storage.rows.set(SHOWN_FOLDER_PREFIX + DOCS, { version: 1, folder: 'not a folder' });
  expect(await shown.get(DOCS)).toBeNull();
  // A folder the project no longer holds: passed over, the first opens.
  const docs = { folders: [{ id: A }] };
  expect(shownFolderOf(docs, undefined, B)).toBe(A);
  // Nothing is kept of an id of another shape; no storage keeps nothing.
  await shown.set('not a project', A);
  expect([...storage.rows.keys()].filter(k => k.startsWith(SHOWN_FOLDER_PREFIX))).toEqual([SHOWN_FOLDER_PREFIX + DOCS]);
  expect(await storedShownFolders(() => null).get(DOCS)).toBeNull();
  const memory = memoryShownFolders();
  await memory.set(DOCS, A);
  expect(await memory.get(DOCS)).toBe(A);
});
