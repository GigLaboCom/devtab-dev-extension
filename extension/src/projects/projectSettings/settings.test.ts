/** A project's settings over the section's over the built-in (./settings.ts, project-settings §4.1). */
import {
  PROJECT_ASK_AT_BUILT_IN,
  PROJECT_SECTION_BUILT_IN,
  PROJECT_SETTINGS_BUILT_IN,
  changedProjectSettings,
  folderMemoryFor,
  mergedProjectSettings,
  projectAskAtOf,
  projectAsksBefore,
  projectDefaultsRecordOf,
  projectSettingsOf,
  projectSettingsRecordOf,
  projectSettingsStored,
} from './settings';
import { PROJECT_LINKS_OPEN_ALL_ASK } from '../projectLinks/store';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** The views built: one until project-folders-tree adds the tree; a test sets two. */
const built = vi.hoisted(() => ({ views: ['one'] as string[] }));
vi.mock('../projectFolderView', () => ({
  get PROJECT_FOLDER_VIEWS() {
    return built.views;
  },
}));

const A = 'p_abcdefgh23';
const B = 'p_other00001';

afterEach(() => {
  built.views = ['one'];
});

describe('projectSettingsOf', () => {
  it('nothing chosen anywhere gives exactly what is built in', () => {
    expect(projectSettingsOf(null, PROJECT_SECTION_BUILT_IN)).toEqual({
      ...PROJECT_SETTINGS_BUILT_IN,
      // Without project-folders-tree one view is built: the page reads `tree` as it.
      folderView: 'one',
    });
    expect(projectSettingsOf(null)).toEqual(projectSettingsOf(null, PROJECT_SECTION_BUILT_IN));
    expect(PROJECT_SETTINGS_BUILT_IN).toEqual({
      group: false,
      fold: false,
      reopen: 'all',
      linkPlace: 'beside',
      ownWindow: false,
      folderView: 'tree',
      folderMemory: 'shared',
    });
    expect(projectAskAtOf(null)).toBe(15);
    expect(PROJECT_ASK_AT_BUILT_IN).toBe(PROJECT_LINKS_OPEN_ALL_ASK);
  });

  it("the section's value wins over the built-in; the project's over the section's, field by field", () => {
    const section = { group: true, fold: true, reopen: 'page', linkPlace: 'end', ownWindow: true } as const;
    expect(projectSettingsOf(null, section)).toMatchObject({
      group: true,
      fold: true,
      reopen: 'page',
      linkPlace: 'end',
      ownWindow: true,
    });
    expect(projectSettingsOf({ group: 'off', linkPlace: 'beside' }, section)).toMatchObject({
      group: false,
      fold: true,
      reopen: 'page',
      linkPlace: 'beside',
      ownWindow: true,
    });
    // A project's value equal to the section's is its own all the same: the section may change later.
    expect(projectSettingsOf({ reopen: 'page' }, { ...section, reopen: 'all' }).reopen).toBe('page');
    expect(projectAskAtOf({ askAt: 0 })).toBe(0);
    expect(projectAsksBefore(6, 5)).toBe(true);
    expect(projectAsksBefore(4, 5)).toBe(false);
    expect(projectAsksBefore(500, 0)).toBe(false);
  });

  it('a record of another version, or a value not in the list, reads as nothing of the project’s for that field', () => {
    expect(projectSettingsRecordOf({ version: 2, group: 'on' })).toBeNull();
    expect(projectSettingsRecordOf('on')).toBeNull();
    expect(projectSettingsRecordOf(undefined)).toBeNull();
    expect(projectSettingsRecordOf({ version: 1, group: 'maybe', reopen: 'page', linkPlace: 7 })).toEqual({
      reopen: 'page',
    });
    expect(projectDefaultsRecordOf({ version: 1, askAt: 7, ownWindow: 'yes', linkPlace: 'end' })).toEqual({
      linkPlace: 'end',
    });
    expect(projectDefaultsRecordOf({ version: 3, askAt: 5 })).toBeNull();
    // A record with nothing said is not kept.
    expect(projectSettingsStored(changedProjectSettings({ reopen: 'page' }, { reopen: null }))).toBeNull();
    expect(projectSettingsStored({ reopen: 'page' })).toEqual({ version: 1, reopen: 'page' });
  });

  it("the section's tab-group switches are read from their keys of today; projects.defaults never holds them", () => {
    expect(projectDefaultsRecordOf({ version: 1, group: true, fold: true, keep: true })).toEqual({});
    expect(projectSettingsOf(null, { group: true, fold: false }).group).toBe(true);
  });

  it('the folder view is built in as tree; the section’s and the project’s override it; a view not in PROJECT_FOLDER_VIEWS reads as the first one there', () => {
    built.views = ['one', 'tree'];
    expect(projectSettingsOf(null).folderView).toBe('tree');
    expect(projectSettingsOf(null, { group: false, fold: false, folderView: 'one' }).folderView).toBe('one');
    expect(projectSettingsOf({ folderView: 'tree' }, { group: false, fold: false, folderView: 'one' }).folderView).toBe(
      'tree',
    );
    built.views = ['one'];
    expect(projectSettingsOf({ folderView: 'tree' }).folderView).toBe('one');
  });

  it('folder memory: the folder’s choice over the project’s over the section’s over shared; a folder not in the project is ignored', () => {
    const section = { folderMemory: 'own' } as const;
    expect(folderMemoryFor(null, {}, A)).toBe('shared');
    expect(folderMemoryFor(null, section, A)).toBe('own');
    expect(folderMemoryFor({ folderMemory: 'shared' }, section, A)).toBe('shared');
    expect(folderMemoryFor({ folderMemory: 'shared', folderMemoryOf: { [A]: 'own' } }, section, A)).toBe('own');
    expect(folderMemoryFor({ folderMemory: 'shared', folderMemoryOf: { [A]: 'own' } }, section, B)).toBe('shared');
    // Written, a folder's word of a folder the project does not hold goes.
    expect(changedProjectSettings({ folderMemoryOf: { [A]: 'own', [B]: 'own' } }, {}, [A])).toEqual({
      folderMemoryOf: { [A]: 'own' },
    });
    expect(changedProjectSettings(null, { folderMemoryOf: { 'not a folder': 'own' } })).toBeNull();
    expect(projectSettingsRecordOf({ version: 1, folderMemoryOf: { [A]: 'own', x: 'own', [B]: 'mine' } })).toEqual({
      folderMemoryOf: { [A]: 'own' },
    });
  });

  it('a merge keeps the survivor’s word on each field and takes the other’s where it says nothing', () => {
    expect(
      mergedProjectSettings(
        { reopen: 'page', folderMemoryOf: { [A]: 'own' } },
        { reopen: 'all', linkPlace: 'end', ownWindow: 'on', folderMemoryOf: { [A]: 'shared', [B]: 'own' } },
      ),
    ).toEqual({ reopen: 'page', linkPlace: 'end', ownWindow: 'on', folderMemoryOf: { [A]: 'own', [B]: 'own' } });
    expect(mergedProjectSettings(null, null)).toBeNull();
    expect(mergedProjectSettings({ group: 'on' }, null)).toEqual({ group: 'on' });
  });
});
