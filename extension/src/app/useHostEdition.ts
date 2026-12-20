/**
 * What the edition in force says to the pages, followed while the page is open: whether the history is part of it and
 * whether automatic copying exists, whether the Projects section has scratch files, what stands behind the editor's
 * profiles and a project's editor settings, what the section does with a file opened from the system, whether it
 * restores a version from a project's local history, compares a point with the previous one, puts labels in it,
 * follows a file across the page's renames and folds the copies of one action, whether the person chooses a project's
 * mark, whether an open project has its links, whether Settings lets a project's tabs be kept in a tab group, whether
 * it lets the toolbar menu save an open tab, whether the section makes a project without a folder (HistoryHost
 * `included`, `automaticCopying`, `scratches`, `editorProfiles`, `projectEditorSettings`, `openFiles`, `historyRestore`,
 * `historyComparePrevious`, `historyLabels`, `historyAcrossRenames`, `historyGroups`, `projectMarkChoice`,
 * `projectLinkList`, `projectTabGroup`, `projectOpenTab`, `projectWithoutFolder`, `projectFromOpenTabs`, `projectParts`,
 * `projectOwnSettings`, `projectFolderTree`, `terminalLayoutPresets`;
 * Settings → Terminal's
 * `terminalSwitchInPage`, `terminalKeepOnClose`, `terminalRestoreAfterClose`, `terminalAttention`), and — where
 * the build follows a licence — the licence's state. A page reads them here, never once at mount: when the edition or the licence state
 * changes (`onEdition`), every place re-renders with the new values.
 */
import { useCallback, useSyncExternalStore } from 'react';
import type { OpenFilesEdition } from '@src/edition/edition';
import type { SourceState } from '@src/edition/source';
import type { EditorProfilesStore } from '@src/editorSettings/profilesStore';
import type { ProjectEditorSettingsFactory } from '@src/editorSettings/project';
import type { HistoryHost } from '@src/history/behaviors';

/** What the edition in force says, as it is now; re-renders on every change. */
export const useHostEdition = (
  host: HistoryHost,
): {
  readonly included: boolean;
  readonly automaticCopying: boolean;
  readonly scratches: boolean;
  readonly editorProfiles: EditorProfilesStore;
  readonly projectEditorSettings: ProjectEditorSettingsFactory;
  readonly openFiles: OpenFilesEdition;
  readonly historyRestore: boolean;
  readonly historyComparePrevious: boolean;
  readonly historyLabels: boolean;
  readonly historyAcrossRenames: boolean;
  readonly historyGroups: boolean;
  readonly projectMarkChoice: boolean;
  readonly projectLinkList: boolean;
  readonly projectTabGroup: boolean;
  readonly projectOpenTab: boolean;
  readonly projectWithoutFolder: boolean;
  readonly projectFromOpenTabs: boolean;
  readonly projectParts: boolean;
  readonly projectOwnSettings: boolean;
  readonly projectFolderTree: boolean;
  readonly terminalLayoutPresets: boolean;
  readonly terminalSwitchInPage: boolean;
  readonly terminalKeepOnClose: boolean;
  readonly terminalRestoreAfterClose: boolean;
  readonly terminalAttention: boolean;
} => {
  const subscribe = useCallback((listener: () => void) => host.onEdition(listener), [host]);
  const included = useSyncExternalStore(
    subscribe,
    useCallback(() => host.included, [host]),
  );
  const automaticCopying = useSyncExternalStore(
    subscribe,
    useCallback(() => host.automaticCopying, [host]),
  );
  const scratches = useSyncExternalStore(
    subscribe,
    useCallback(() => host.scratches, [host]),
  );
  const editorProfiles = useSyncExternalStore(
    subscribe,
    useCallback(() => host.editorProfiles, [host]),
  );
  const projectEditorSettings = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectEditorSettings, [host]),
  );
  const openFiles = useSyncExternalStore(
    subscribe,
    useCallback(() => host.openFiles, [host]),
  );
  const historyRestore = useSyncExternalStore(
    subscribe,
    useCallback(() => host.historyRestore, [host]),
  );
  const historyComparePrevious = useSyncExternalStore(
    subscribe,
    useCallback(() => host.historyComparePrevious, [host]),
  );
  const historyLabels = useSyncExternalStore(
    subscribe,
    useCallback(() => host.historyLabels, [host]),
  );
  const historyAcrossRenames = useSyncExternalStore(
    subscribe,
    useCallback(() => host.historyAcrossRenames, [host]),
  );
  const historyGroups = useSyncExternalStore(
    subscribe,
    useCallback(() => host.historyGroups, [host]),
  );
  const projectMarkChoice = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectMarkChoice, [host]),
  );
  const projectLinkList = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectLinkList, [host]),
  );
  const projectTabGroup = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectTabGroup, [host]),
  );
  const projectOpenTab = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectOpenTab, [host]),
  );
  const projectWithoutFolder = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectWithoutFolder, [host]),
  );
  const projectFromOpenTabs = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectFromOpenTabs, [host]),
  );
  const projectParts = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectParts, [host]),
  );
  const projectOwnSettings = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectOwnSettings, [host]),
  );
  const projectFolderTree = useSyncExternalStore(
    subscribe,
    useCallback(() => host.projectFolderTree, [host]),
  );
  const terminalLayoutPresets = useSyncExternalStore(
    subscribe,
    useCallback(() => host.terminalLayoutPresets, [host]),
  );
  const terminalSwitchInPage = useSyncExternalStore(
    subscribe,
    useCallback(() => host.terminalSwitchInPage, [host]),
  );
  const terminalKeepOnClose = useSyncExternalStore(
    subscribe,
    useCallback(() => host.terminalKeepOnClose, [host]),
  );
  const terminalRestoreAfterClose = useSyncExternalStore(
    subscribe,
    useCallback(() => host.terminalRestoreAfterClose, [host]),
  );
  const terminalAttention = useSyncExternalStore(
    subscribe,
    useCallback(() => host.terminalAttention, [host]),
  );
  return {
    included,
    automaticCopying,
    scratches,
    editorProfiles,
    projectEditorSettings,
    openFiles,
    historyRestore,
    historyComparePrevious,
    historyLabels,
    historyAcrossRenames,
    historyGroups,
    projectMarkChoice,
    projectLinkList,
    projectTabGroup,
    projectOpenTab,
    projectWithoutFolder,
    projectFromOpenTabs,
    projectParts,
    projectOwnSettings,
    projectFolderTree,
    terminalLayoutPresets,
    terminalSwitchInPage,
    terminalKeepOnClose,
    terminalRestoreAfterClose,
    terminalAttention,
  };
};

/**
 * The licence state for Settings → Pro and the History notice; `undefined` without a licence (a build whose source is
 * fixed: `fixedPro`, `fixedFree`). The source keeps one state object until it changes, so it is read as it is.
 */
export const useLicenceState = (host: Pick<HistoryHost, 'licence' | 'onEdition'>): SourceState | undefined => {
  const subscribe = useCallback((listener: () => void) => host.onEdition(listener), [host]);
  return useSyncExternalStore(
    subscribe,
    useCallback(() => host.licence?.state(), [host]),
  );
};
