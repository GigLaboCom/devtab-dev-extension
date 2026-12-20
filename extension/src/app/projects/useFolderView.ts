/**
 * Which view the page shows a project with several folders in (project-folders-tree §4.1): project-settings'
 * «Folders» — the project's own value, over the section's default, over the built-in (src/projects/folderViewSetting.ts)
 * —, the views the edition offers only, followed as the records change (Settings, another tab). The quick switch writes
 * the project's own value and changes the page at once; a write that fails still changes it this time, and says so.
 * Without the seam every project shows one folder at a time.
 */
import { createDebug } from '@extension/logger';
import { folderViewChosen } from '@src/projects/folderViewSetting';
import { projectFolderViewOf } from '@src/projects/projectFolderView';
import { useCallback, useEffect, useState } from 'react';
import type { FolderViewChoice, FolderViewSettings } from '@src/projects/folderViewSetting';
import type { ProjectFolderView } from '@src/projects/projectFolderView';

const debug = createDebug('extension:projects');

export interface FolderViewNow {
  /** The view in force. */
  view: ProjectFolderView;
  /** Whether the choice has been read (until then the page waits, so the view does not change under the person). */
  ready: boolean;
  /** Whether the quick switch is there: the seam, and more than one view offered. */
  switchable: boolean;
  /** The last write of the view failed: said under the switch. */
  notSaved: boolean;
  /** The quick switch: the project's own value, kept; the page changes at once. */
  choose(view: ProjectFolderView): void;
}

export const useFolderView = (
  settings: FolderViewSettings | undefined,
  project: string | undefined,
  offered: readonly ProjectFolderView[],
): FolderViewNow => {
  const [read, setRead] = useState<{ project: string; choice: FolderViewChoice } | null>(null);
  // The view chosen on this page whose write failed: kept for the page's life, for that project.
  const [kept, setKept] = useState<{ project: string; view: ProjectFolderView } | null>(null);
  useEffect(() => {
    if (!settings || project === undefined) return;
    let live = true;
    const load = (): void =>
      void settings.read(project).then(choice => {
        if (live) setRead({ project, choice });
      });
    load();
    const undo = settings.watch(load);
    return () => {
      live = false;
      undo();
    };
  }, [settings, project]);
  const choice = read && read.project === project ? read.choice : null;
  const failed = kept && kept.project === project ? kept : null;
  const view = failed
    ? projectFolderViewOf(failed.view, offered)
    : settings && choice
      ? projectFolderViewOf(folderViewChosen(choice), offered)
      : projectFolderViewOf(undefined, offered);
  const choose = useCallback(
    (next: ProjectFolderView) => {
      if (!settings || project === undefined) return;
      // At once on the page; the record follows.
      setRead(now => (now && now.project === project ? { project, choice: { ...now.choice, own: next } } : now));
      setKept(null);
      void settings.setOwn(project, next).then(saved => {
        if (saved) return;
        debug.warn('save the folder view');
        setKept({ project, view: next });
      });
    },
    [settings, project],
  );
  return {
    view,
    ready: !settings || project === undefined || choice !== null || failed !== null,
    switchable: !!settings && offered.length > 1,
    notSaved: failed !== null,
    choose,
  };
};
