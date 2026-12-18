/**
 * project-settings' «Folders» as the page reads and the quick switch writes it (./folderViewSetting.ts,
 * project-folders-tree §4.1, §5): the project's own value over the section's over the built-in tree; the switch writes
 * the field alone and keeps the rest of the record; a record of another version is read as empty and never written over.
 */
import {
  FOLDER_VIEW_BUILT_IN,
  folderViewChosen,
  folderViewOfRecord,
  memoryFolderViewSettings,
  storedFolderViewSettings,
  withFolderView,
} from './folderViewSetting';
import { PROJECT_FOLDER_VIEWS, offeredFolderViews, projectFolderViewOf } from './projectFolderView';
import { fakeStorage } from '@src/test/fakes';
import { describe, expect, it } from 'vitest';

const ID = 'e_k3m9qa2x7d';

// project-folders-tree §12.1, 1
it('the tree view joins the views; an edition without the tree offers one folder at a time alone', () => {
  expect(PROJECT_FOLDER_VIEWS).toEqual(['one', 'tree']);
  expect(projectFolderViewOf('tree')).toBe('tree');
  expect(projectFolderViewOf('nonsense')).toBe('one');
  expect(offeredFolderViews(false)).toEqual(['one']);
  expect(projectFolderViewOf('tree', offeredFolderViews(false))).toBe('one');
});

describe('precedence', () => {
  it('the project’s own value, over the section’s, over the built-in tree', () => {
    expect(FOLDER_VIEW_BUILT_IN).toBe('tree');
    expect(folderViewChosen({ own: null, section: null })).toBe('tree');
    expect(folderViewChosen({ own: null, section: 'one' })).toBe('one');
    expect(folderViewChosen({ own: 'tree', section: 'one' })).toBe('tree');
  });

  it('a record of another version, or a value that is no view, says nothing', () => {
    expect(folderViewOfRecord({ version: 1, folderView: 'one' })).toBe('one');
    expect(folderViewOfRecord({ version: 2, folderView: 'one' })).toBeNull();
    expect(folderViewOfRecord({ version: 1, folderView: 'grid' })).toBeNull();
    expect(folderViewOfRecord(['one'])).toBeNull();
    expect(withFolderView(undefined, 'one')).toEqual({ version: 1, folderView: 'one' });
    expect(withFolderView({ version: 1, group: 'on' }, 'tree')).toEqual({
      version: 1,
      group: 'on',
      folderView: 'tree',
    });
    expect(withFolderView({ version: 2, group: 'on' }, 'tree')).toBeNull();
  });
});

describe('in chrome.storage.local', () => {
  it('reads both records; the switch writes the field alone, keeps the others, and tells the watchers', async () => {
    const storage = fakeStorage();
    await storage.area.set({
      [`projects.settings.${ID}`]: { version: 1, reopen: 'page' },
      'projects.defaults': { version: 1, folderView: 'one', askAt: 10 },
    });
    const settings = storedFolderViewSettings(() => ({ area: storage.area, onChanged: storage.onChanged }));
    expect(await settings.read(ID)).toEqual({ own: null, section: 'one' });
    let told = 0;
    const undo = settings.watch(() => (told += 1));
    expect(await settings.setOwn(ID, 'tree')).toBe(true);
    expect(storage.rows.get(`projects.settings.${ID}`)).toEqual({ version: 1, reopen: 'page', folderView: 'tree' });
    expect(storage.rows.get('projects.defaults')).toEqual({ version: 1, folderView: 'one', askAt: 10 });
    expect(await settings.read(ID)).toEqual({ own: 'tree', section: 'one' });
    expect(told).toBe(1);
    undo();
    await storage.area.set({ unrelated: 1 });
    expect(told).toBe(1);
  });

  it('a record of another version is never written over: the switch says it was not saved', async () => {
    const storage = fakeStorage();
    await storage.area.set({ [`projects.settings.${ID}`]: { version: 2, folderView: 'one' } });
    const settings = storedFolderViewSettings(() => ({ area: storage.area }));
    expect(await settings.read(ID)).toEqual({ own: null, section: null });
    expect(await settings.setOwn(ID, 'tree')).toBe(false);
    expect(storage.rows.get(`projects.settings.${ID}`)).toEqual({ version: 2, folderView: 'one' });
  });

  it('a refused write is false, never a rejection; no storage reads as nothing chosen', async () => {
    const storage = fakeStorage();
    const area = { ...storage.area, set: () => Promise.reject(new Error('QUOTA_BYTES quota exceeded')) };
    const settings = storedFolderViewSettings(() => ({ area }));
    expect(await settings.setOwn(ID, 'one')).toBe(false);
    const none = storedFolderViewSettings(() => null);
    expect(await none.read(ID)).toEqual({ own: null, section: null });
    expect(await none.setOwn(ID, 'one')).toBe(false);
  });

  it('a project id of another form is not read nor written', async () => {
    const storage = fakeStorage();
    const settings = storedFolderViewSettings(() => ({ area: storage.area }));
    expect(await settings.setOwn('projects.defaults', 'one')).toBe(false);
    expect(storage.rows.size).toBe(0);
  });
});

it('the page’s memory: the switch, the section’s default, a refusal', async () => {
  const settings = memoryFolderViewSettings({ section: 'one' });
  let told = 0;
  settings.watch(() => (told += 1));
  expect(await settings.read(ID)).toEqual({ own: null, section: 'one' });
  expect(await settings.setOwn(ID, 'tree')).toBe(true);
  settings.setSection('tree');
  expect(await settings.read(ID)).toEqual({ own: 'tree', section: 'tree' });
  expect(told).toBe(2);
  settings.refuse = true;
  expect(await settings.setOwn(ID, 'one')).toBe(false);
});
