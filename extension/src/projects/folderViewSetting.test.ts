/**
 * project-settings' «Folders» as the page reads and the quick switch writes it (./folderViewSetting.ts,
 * project-folders-tree §4.1, §5) — through project-settings' store, the one writer of the records: the project's own
 * value over the section's over the built-in tree; the switch writes the field alone and keeps the rest of the record; a
 * record of another version reads as empty, and the person's choice writes one of this version anew.
 */
import {
  FOLDER_VIEW_BUILT_IN,
  folderViewChosen,
  folderViewSettingsOver,
  memoryFolderViewSettings,
} from './folderViewSetting';
import { PROJECT_FOLDER_VIEWS, offeredFolderViews, projectFolderViewOf } from './projectFolderView';
import { PROJECT_SETTINGS_BUILT_IN } from './projectSettings/settings';
import { memoryProjectSettings, storedProjectSettings } from './projectSettings/store';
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

  it('the built-in is the store’s: one place says it', () => {
    expect(FOLDER_VIEW_BUILT_IN).toBe(PROJECT_SETTINGS_BUILT_IN.folderView);
  });
});

describe('over project-settings’ store in chrome.storage.local', () => {
  const over = (storage: ReturnType<typeof fakeStorage>, area = storage.area) =>
    folderViewSettingsOver(
      storedProjectSettings(() => ({ area, onChanged: storage.onChanged, serially: (_lock, work) => work() })),
    );

  it('reads both records; the switch writes the field alone, keeps the others, and tells the watchers', async () => {
    const storage = fakeStorage();
    await storage.area.set({
      [`projects.settings.${ID}`]: { version: 1, reopen: 'page' },
      'projects.defaults': { version: 1, folderView: 'one', askAt: 10 },
    });
    const settings = over(storage);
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

  it('a record of another version reads as empty; the person’s choice writes one of this version, as the store does', async () => {
    const storage = fakeStorage();
    await storage.area.set({ [`projects.settings.${ID}`]: { version: 2, folderView: 'one' } });
    const settings = over(storage);
    expect(await settings.read(ID)).toEqual({ own: null, section: null });
    expect(await settings.setOwn(ID, 'tree')).toBe(true);
    expect(storage.rows.get(`projects.settings.${ID}`)).toEqual({ version: 1, folderView: 'tree' });
  });

  it('a refused write is false, never a rejection', async () => {
    const storage = fakeStorage();
    const area = { ...storage.area, set: () => Promise.reject(new Error('QUOTA_BYTES quota exceeded')) };
    expect(await over(storage, area).setOwn(ID, 'one')).toBe(false);
    expect(storage.rows.size).toBe(0);
  });

  it('a project id of another form is not read nor written', async () => {
    const storage = fakeStorage();
    const settings = over(storage);
    expect(await settings.setOwn('projects.defaults', 'one')).toBe(false);
    expect(await settings.read('projects.defaults')).toEqual({ own: null, section: null });
    expect(storage.rows.size).toBe(0);
  });

  it('what the project’s settings popover chose is what the page reads, and the switch is what the popover shows', async () => {
    const store = memoryProjectSettings({ defaults: { folderView: 'one' } });
    const settings = folderViewSettingsOver(store);
    expect(await settings.read(ID)).toEqual({ own: null, section: 'one' });
    await store.set(ID, { folderView: 'tree' });
    expect(await settings.read(ID)).toEqual({ own: 'tree', section: 'one' });
    expect(await settings.setOwn(ID, 'one')).toBe(true);
    expect((await store.get(ID))?.folderView).toBe('one');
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
