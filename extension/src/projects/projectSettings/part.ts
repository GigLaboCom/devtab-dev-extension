/**
 * A project's settings as a part of the project (project-settings §4.7; seam `ProjectPartHandlers`,
 * ../projectParts.ts):
 *
 *   merge   the surviving project's word on each setting, and where it says nothing the other's (a folder's memory word
 *           likewise, folder by folder); the other's record goes with its own records (`projects.settings.` is one of
 *           the project's own prefixes, ../projectRecords.ts) and comes back with the merge's «Undo» (the snapshot)
 *   forget  with the project's own records
 *   keeps   a project with settings of its own holds something of its own: it stays when its last folder goes
 *           (`projectEntityKeeps`' `extra`, ../projectEntities.ts)
 *
 * No DOM, no React: the dialog's line comes in its words (`line`).
 */
import { mergedProjectSettings } from './settings';
import type { ProjectPartHandler } from '../projectParts';
import type { ProjectSettingsChange } from './settings';
import type { ProjectSettingsStore } from './store';

export const projectSettingsPart = (
  store: ProjectSettingsStore,
  /** «Settings stay {project}’s; what it does not set comes from {other}.» — of these two projects. */
  line: (into: string, from: string) => string,
): ProjectPartHandler => ({
  id: 'settings',
  async describe(into, from) {
    return (await store.get(from)) ? line(into, from) : null;
  },
  async merge(from, into) {
    const [mine, theirs] = await Promise.all([store.get(into), store.get(from)]);
    const merged = mergedProjectSettings(mine, theirs);
    if (!theirs || !merged) return;
    await store.set(into, merged as ProjectSettingsChange);
  },
  // The record goes with the project's own (`projects.settings.<id>`).
  forget: () => Promise.resolve(),
});

/** Whether the project has settings of its own (`projectEntityKeeps`' `extra`); no store — none. */
export const projectSettingsKeep = async (store: ProjectSettingsStore | undefined, project: string): Promise<boolean> =>
  !!store && (await store.get(project)) !== null;
