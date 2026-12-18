/**
 * `Edition`: Pro (D21, D24) — the tools' parameters are kept in the browser's storage with the other per-tool settings
 * (chrome.storage.local, `toolSettings.params`), so a tool opens with what the person chose last time, and a tool's page
 * offers "Reset settings" while they differ from its defaults; the tools' work is recorded in the history, in the
 * IndexedDB of the extension's origin (or in the store the host gives instead, when it has no database); "Copy
 * automatically after generating" exists; the editor has profiles, kept in a record of their own in the browser's
 * storage (`editorProfiles`, D39), and a project's `.editorconfig` applies to its files (read through the backend, in
 * a chunk loaded when the first project asks); a file opened from the system is written as the companion's mode for
 * it says (D42); a version from a project's local history is restored into its file in one action (D96), and labels
 * of a project's history are put, renamed and deleted on the page and a file's history goes on across the renames the
 * page made (D96, supplement); the terminal's ready-made layouts apply (D79), its section allows the terminal itself (D81), closing
 * a terminal's pane may keep its session (`whenClosed`), and sessions a closed tab left come back (D81).
 * Another storage for Pro (a remote one) is the line
 * `parameters` changed (docs/tools/settings-storage.md §7).
 */
import { areaEditorProfiles } from '../editorSettings/profilesStore';
import { lazyProjectEditorSettings } from '../editorSettings/project';
import { idbStore } from '../history/idbStore';
import { localParameterStorage } from '../tools/settings';
import type { Edition } from './edition';

export const pro: Edition = {
  id: 'pro',
  parameters: localParameterStorage,
  history: place => ({ store: 'store' in place ? place.store : idbStore(place.indexedDB), recording: true }),
  automaticCopying: true,
  // D34: Free or Pro is the owner's decision, not made yet; on in both editions until then.
  scratches: true,
  editorProfiles: browser => areaEditorProfiles(browser),
  projectEditorSettings: lazyProjectEditorSettings('editorconfig', () =>
    import('../editorSettings/editorconfig/editorConfigReader').then(m => m.editorConfigSettings),
  ),
  // D42 (owner's decision): editing a file opened from the system is Pro.
  openFiles: 'edit',
  // D96 (owner's decision): restoring from a project's local history is Pro.
  historyRestore: true,
  // D96, supplement (owner's decision): comparing with the previous version is in both editions.
  historyComparePrevious: true,
  // D96, supplement (owner's decision): putting, renaming and deleting labels of a project's history is Pro.
  historyLabels: true,
  // D96, supplement (owner's decision): a file's history across the page's renames is Pro.
  historyAcrossRenames: true,
  // D96, supplement (owner's decision): groups and the marks of git operations are in both editions. One line here
  // moves it.
  historyGroups: true,
  // Free or Pro is the owner's decision, not made yet: choosing a project's mark is in both editions until then. One
  // line here moves it.
  projectMarkChoice: true,
  // Free or Pro is the owner's decision, not made yet: a project's links are in both editions until then. One line here
  // moves it.
  projectLinkList: true,
  // Free or Pro is the owner's decision, not made yet: a project's tab group is in both editions until then. One line
  // here moves it.
  projectTabGroup: true,
  // Free or Pro is the owner's decision, not made yet: saving an open tab to a project is in both editions until then.
  // One line here moves it.
  projectOpenTab: true,
  // Free or Pro is the owner's decision, not made yet: a project without a folder is in both editions until then. One
  // line here moves it.
  projectWithoutFolder: true,
  // Free or Pro is the owner's decision, not made yet: a new project from what is open is in both editions until then.
  // One line here moves it.
  projectFromOpenTabs: true,
  // Free or Pro is the owner's decision, not made yet: a project's parts (folders many to many, merging) are in both
  // editions until then. One line here moves it.
  projectParts: true,
  // Free or Pro is the owner's decision, not made yet: a project's own settings are in both editions until then. One
  // line here moves it.
  projectOwnSettings: true,
  // Free or Pro is the owner's decision, not made yet: all of a project's folders in one tree is in both editions until
  // then. One line here moves it.
  projectFolderTree: true,
  // D79 (owner's decision): the terminal's ready-made layouts are Pro.
  terminalLayoutPresets: true,
  // D81 (owner's decision): in Pro the page raises the terminal's position with one action.
  terminalSwitchInPage: true,
  // Owner's decision (step 14): keeping a session after closing its pane or tab is Pro.
  terminalKeepOnClose: true,
  // D81 (owner's decision): bringing back what a closed tab left is Pro.
  terminalRestoreAfterClose: true,
  // Owner's decision (step 25): every notification about terminals is Pro.
  terminalAttention: true,
};
