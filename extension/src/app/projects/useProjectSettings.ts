/**
 * A project's settings as the Projects section reads them (project-settings §4.1, §4.5): its own record and the
 * section's, followed on every page (`watch`: a choice made in another tab, Settings changed there), and what they give
 * — its own word over the section's over the built-in (src/projects/projectSettings/settings.ts `projectSettingsOf`).
 *
 * `useFolderMemoryKey` — the key a folder's view memory is read and written under as this project shows it
 * (src/projects/folderMemory.ts `folderMemoryKeyOf`, project-settings §4.11): the folder's id while its memory is
 * shared; the project's own copy when the setting says so — made from the shared one the first time the project opens
 * the folder with it, when the section's default chose it rather than a click. Unknown until the settings are read.
 *
 * `useOpenProjectWhere` — where a project chosen in the switcher or the list opens (project-settings §4.8).
 */
import { go } from '../route';
import { folderMemoryKeyOf } from '@src/projects/folderMemory';
import { copyFolderMemory } from '@src/projects/projectSettings/folderMemory';
import { openProjectWhere } from '@src/projects/projectSettings/openWhere';
import {
  PROJECT_SECTION_BUILT_IN,
  folderMemoryFor,
  projectAskAtOf,
  projectSettingsOf,
} from '@src/projects/projectSettings/settings';
import { useEffect, useMemo, useState } from 'react';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectOpenAsked } from '@src/projects/projectSettings/openWhere';
import type {
  OwnProjectSettings,
  ProjectSettings,
  SectionProjectSettings,
} from '@src/projects/projectSettings/settings';
import type { ProjectSettingsStore } from '@src/projects/projectSettings/store';

export interface ProjectSettingsNow {
  /** The project's own record; null — nothing said. */
  readonly own: OwnProjectSettings | null;
  /** What the section says now. */
  readonly section: SectionProjectSettings;
  /** Every setting decided. */
  readonly settings: ProjectSettings;
  /** «Ask before opening this many tabs at once» (the section's; 0 — never). */
  readonly askAt: number;
  /** Whether both records have been read. */
  readonly read: boolean;
}

/** A project's settings, followed; no store or no project — nothing said, read at once. */
export const useProjectSettings = (
  store: ProjectSettingsStore | undefined,
  project: string | undefined,
): ProjectSettingsNow => {
  const [kept, setKept] = useState<{
    project: string | undefined;
    own: OwnProjectSettings | null;
    section: SectionProjectSettings;
  } | null>(null);
  useEffect(() => {
    if (!store) return;
    let live = true;
    let asked = 0;
    const read = (): void => {
      const mine = ++asked;
      void Promise.all([project ? store.get(project) : Promise.resolve(null), store.defaults()]).then(
        ([own, section]) => {
          if (live && mine === asked) setKept({ project, own, section });
        },
      );
    };
    read();
    const undo = store.watch(heard => {
      if ('section' in heard || heard.project === project) read();
    });
    return () => {
      live = false;
      undo();
    };
  }, [store, project]);
  return useMemo(() => {
    const now = kept && kept.project === project ? kept : null;
    const own = now?.own ?? null;
    const section = now?.section ?? PROJECT_SECTION_BUILT_IN;
    return {
      own,
      section,
      settings: projectSettingsOf(own, section),
      askAt: projectAskAtOf(section),
      read: !store || now !== null,
    };
  }, [kept, project, store]);
};

/**
 * The key of the folder's view memory as the project shows it; undefined while the settings are read, or while the
 * project's own copy is made the first time.
 */
export const useFolderMemoryKey = (
  behaviors: Pick<ProjectsBehaviors, 'projectSettings' | 'folderMemory' | 'memory'>,
  project: string | undefined,
  folder: string | undefined,
): string | undefined => {
  const now = useProjectSettings(behaviors.projectSettings, project);
  const memory = folder && now.read ? folderMemoryFor(now.own, now.section, folder) : undefined;
  const key = project && folder && memory ? folderMemoryKeyOf(project, folder, memory) : undefined;
  // The own copy, made once a key: kept already, it is taken as it is.
  const [made, setMade] = useState<string | null>(null);
  const store = behaviors.projectSettings;
  const deps = behaviors.folderMemory;
  const pageMemory = behaviors.memory;
  useEffect(() => {
    if (memory !== 'own' || !key || !project || !folder || made === key) return;
    let live = true;
    const done = (): void => {
      if (live) setMade(key);
    };
    const found = deps?.();
    if (!store || !found) {
      done();
      return;
    }
    // What the page holds of the shared memory is written first, so the copy is of it.
    pageMemory?.flush();
    // In the project's turn (no change written): two tabs opening the folder at once make one copy.
    void store.set(project, {}, { first: () => copyFolderMemory(found, project, folder) }).then(done, done);
    return () => {
      live = false;
    };
  }, [memory, key, project, folder, made, store, deps, pageMemory]);
  return memory === 'own' && made !== key ? undefined : key;
};

/**
 * Where a chosen project opens (project-settings §4.8): through `openProjectWhere` — a plain choice of a project whose
 * setting says «Own window» brings its window forward or opens one; ⌘ / Ctrl and ⇧ as asked; absent where the section
 * keeps no settings (then the switcher and the list open as before).
 */
export const useOpenProjectWhere = (
  behaviors: Pick<ProjectsBehaviors, 'projectSettings' | 'projectWindows' | 'openWindow'>,
): ((id: string, asked: ProjectOpenAsked) => void) | undefined => {
  const store = behaviors.projectSettings;
  const windows = behaviors.projectWindows;
  const openWindow = behaviors.openWindow;
  return useMemo(
    () =>
      store
        ? (id: string, asked: ProjectOpenAsked) =>
            void openProjectWhere(id, asked, {
              ownWindow: async project => projectSettingsOf(await store.get(project), await store.defaults()).ownWindow,
              ...(windows && { windows }),
              current: async () => (await chrome.tabs.getCurrent())?.id ?? null,
              here: go,
              tab: hash =>
                window.open(`${window.location.pathname}${window.location.search}${hash}`, '_blank', 'noopener'),
              ...(openWindow && { window: openWindow }),
            })
        : undefined,
    [store, windows, openWindow],
  );
};
