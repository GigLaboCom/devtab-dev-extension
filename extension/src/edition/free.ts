/**
 * `Edition`: the free version (D21, D24, D25) — every tool works in full, and nothing of the product's memory is kept:
 *
 *   - what the person chooses in a tool lives in the page's memory while the page is open, nothing of it is written
 *     anywhere, and a tool opens with its defaults on every visit: the storage of the saved parameters is switched off,
 *     and with it "Reset settings";
 *   - the tool history records nothing: the tools are told it is off, its store is an empty one in this page's memory
 *     that nothing writes to, and the history's database in the profile, if a Pro build left one, is neither opened,
 *     read nor deleted (a Pro build in the same profile finds it as it was);
 *   - "Copy automatically after generating" does not exist: no switch in Settings, no generator copies by itself, and a
 *     stored "on" is left as it is. The Copy buttons work as in Pro;
 *   - the editor has one set of settings, Default (kept, as in Pro): the profiles' record is never opened — no read,
 *     no write — so one a Pro build left is found as it was when Pro is back; and no project's `.editorconfig` is read.
 *     Settings → Editor and the indicator of a project's file say so in one line each (D40);
 *   - a file opened from the system opens read only, with one quiet line and «Copy to a scratch» (D42): the scratch is
 *     editable and downloadable, a way out without buying; nothing names the command that sends files here;
 *   - a version from a project's local history is not written into the file in one action (D96): no «Restore…», no
 *     «Undo restore», no «Undo» of discarded changes, and `history.restore` is never called; «Copy text» stands in
 *     their place — the version is copied and pasted in the editor — with one quiet line. The feeds, the comparisons
 *     and the copying work as in Pro;
 *   - no label of a project's history is put, renamed or deleted on the page (D96, supplement): no «Put label…», no
 *     «Rename label…», no «Delete label…», and none of `history.putMark`, `history.renameMark`, `history.deleteMark` is
 *     called; the command «Put label…» says in one quiet line that labels are part of Pro. The labels the companion
 *     keeps (put while Pro, or with `devtab history label`) are shown and read as in Pro;
 *   - a file's history does not go on across the renames the page made (D96, supplement): the feeds are asked and shown
 *     as before — `renames` is never sent, the old name keeps its versions and stands in «Deleted files» —, and the
 *     file's feed has one line where it was renamed: where the earlier versions are, and that one list is part of Pro;
 *   - the terminal's ready-made layouts say in one quiet line that they are part of Pro and leave the panes as they are
 *     (D79); splitting, the dividers and zoom work as in Pro;
 *   - the Terminal section shows the command that allows the terminal (`devtab terminal allow`, `… watch`) with a copy
 *     button and one quiet line, instead of a button (D81); turning it off or to watching is a button as in Pro;
 *   - closing a terminal's pane or tab ends its sessions (after a question while a program runs), whatever `whenClosed`
 *     says — a stored `keep` is left as it is —, and «Detach pane» and «Reopen closed terminal» say in one quiet line
 *     that keeping sessions is part of Pro; a Chrome tab closed still ends nothing;
 *   - «Open» on a page's session that no tab shows says in one quiet line that bringing it back is part of Pro (D81); a
 *     session of `devtab run`, or one open in another tab, opens as in Pro;
 *   - a terminal's program that wants attention or has finished gets step 11's dot and bell and the `• ` in the
 *     title, as before: no count, no notification over the pages, no system notification, no sound, no muting, and no
 *     permission is ever asked for.
 */
import { noEditorProfiles } from '../editorSettings/profilesStore';
import { noProjectEditorSettings } from '../editorSettings/project';
import { noParameterStorage } from '@workspace/tools-host';
import { memoryStore } from '@workspace/tools-shared/history';
import type { Edition } from './edition';

export const free: Edition = {
  id: 'free',
  parameters: noParameterStorage,
  history: () => ({ store: memoryStore(), recording: false }),
  automaticCopying: false,
  // D34: Free or Pro is the owner's decision, not made yet; on in both editions until then.
  scratches: true,
  editorProfiles: () => noEditorProfiles,
  projectEditorSettings: noProjectEditorSettings,
  // D42 (owner's decision): a file opened from the system is read only in the free edition.
  openFiles: 'read',
  // D96 (owner's decision): without Pro a version is copied from the history and pasted in the editor.
  historyRestore: false,
  // D96, supplement (owner's decision): comparing with the previous version is in both editions.
  historyComparePrevious: true,
  // D96, supplement (owner's decision): without Pro the labels kept are shown; none is put, renamed or deleted here.
  historyLabels: false,
  // D96, supplement (owner's decision): without Pro a file's history starts at its rename, as before.
  historyAcrossRenames: false,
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
  // D79 (owner's decision): the terminal's ready-made layouts are Pro; splitting, dividers and zoom stay free.
  terminalLayoutPresets: false,
  // D81 (owner's decision): without Pro the terminal is allowed by a command in a terminal; lowering it stays a button.
  terminalSwitchInPage: false,
  // Owner's decision (step 14): without Pro closing a pane or a tab ends its sessions.
  terminalKeepOnClose: false,
  // D81 (owner's decision): without Pro what a closed tab left is not brought back.
  terminalRestoreAfterClose: false,
  // Owner's decision (step 25): every notification about terminals is Pro; step 11's dot and bell stay free.
  terminalAttention: false,
};
