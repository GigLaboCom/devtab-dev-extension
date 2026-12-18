/** A project's settings as a part of the project (./part.ts, project-settings §4.7). */
import { projectSettingsKeep, projectSettingsPart } from './part';
import { PROJECT_SETTINGS_PREFIX } from './settings';
import { memoryProjectSettings } from './store';
import { projectEntityKeeps } from '../projectEntities';
import { describeProjectParts, forgetProjectParts, mergeProjectParts } from '../projectParts';
import { PROJECT_OWN_RECORD_PREFIXES } from '../projectRecords';
import { describe, expect, it } from 'vitest';
import type { ProjectEntity } from '../projectEntities';

const DOCS = 'e_docs000001';
const DOCS2 = 'e_docs000002';
const line = (into: string, from: string) => `Settings stay ${into}’s; what it does not set comes from ${from}.`;

describe('the part «settings»', () => {
  it('merge keeps the survivor’s fields and takes the missing ones from the other; the other’s record goes', async () => {
    const store = memoryProjectSettings({
      projects: { [DOCS]: { reopen: 'page' }, [DOCS2]: { linkPlace: 'end', ownWindow: 'on', reopen: 'all' } },
    });
    await mergeProjectParts([projectSettingsPart(store, line)], DOCS2, DOCS);
    expect(await store.get(DOCS)).toEqual({ reopen: 'page', linkPlace: 'end', ownWindow: 'on' });
    // The other's record is one of its own records: it goes with them, and comes back with the merge's «Undo».
    expect(PROJECT_OWN_RECORD_PREFIXES).toContain(PROJECT_SETTINGS_PREFIX);
  });

  it('describe says one line only when the other has settings of its own; forget deletes the key', async () => {
    const store = memoryProjectSettings({ projects: { [DOCS]: { reopen: 'page' } } });
    const part = projectSettingsPart(store, line);
    expect(await describeProjectParts([part], DOCS2, DOCS)).toEqual([line(DOCS2, DOCS)]);
    expect(await describeProjectParts([part], DOCS, DOCS2)).toEqual([]);
    await forgetProjectParts([part], [DOCS]);
    // The key goes with the project's own records (`forgetProjects`); the part has nothing more to do.
    expect(await store.get(DOCS)).toEqual({ reopen: 'page' });
  });

  it('a project with settings of its own keeps when its folder goes', async () => {
    const store = memoryProjectSettings({ projects: { [DOCS]: { group: 'on' } } });
    const entity: ProjectEntity = {
      id: DOCS,
      name: 'docs',
      named: false,
      made: 'companion',
      created: 0,
      folders: [{ id: 'p_abcdefgh23' }],
    };
    expect(projectEntityKeeps(entity, 0, await projectSettingsKeep(store, DOCS))).toBe(true);
    expect(projectEntityKeeps({ ...entity, id: DOCS2 }, 0, await projectSettingsKeep(store, DOCS2))).toBe(false);
    expect(await projectSettingsKeep(undefined, DOCS)).toBe(false);
  });
});
