/**
 * Seam `Edition` — what differs between the free version and Pro (D21, D24, D25; docs/replaceable-behaviors.md). Every
 * tool works in full in both; Pro is the product's memory and its automatic copying. An edition is the list of what
 * stands behind each of those things in this build, and the host follows what that says about itself — never a
 * question "is this Pro?" asked somewhere else:
 *
 *   parameters        what keeps the tools' saved parameters (seam `ParameterStorage`, D23;
 *                     docs/tools/settings-storage.md): the browser's storage, so a tool opens with what the person chose
 *                     last time (Pro), or nothing, so it opens with its defaults on every visit (free). Whether a tool's
 *                     page offers "Reset settings" follows from that storage (it says whether it keeps anything).
 *   history           what stands behind the tool history (D17): where its records go and whether the tools' work is
 *                     recorded at all (docs/tools/settings-storage.md §9). Pro: the extension's IndexedDB, recording;
 *                     free: nothing is recorded, the database is never opened, and the history's places say so.
 *   automaticCopying  whether "Copy automatically after generating" exists (D24; docs/tools/copying.md). Pro: it does;
 *                     free: Settings has no switch for it and no generator copies by itself — a stored "on" has no
 *                     effect and is kept as it is. The Copy buttons work the same in both.
 *   scratches         whether the Projects section has scratch files (D34: files of no project, made, edited and
 *                     downloaded on the page). Whether they are Pro is the owner's decision and is not made: on in both
 *                     editions, so the answer is one line of ./pro.ts or ./free.ts. Off: the section shows no
 *                     «Scratches» group and opens no scratch; the ones kept are neither read nor deleted.
 *   editorProfiles    where the editor's profiles besides Default are kept (seam `EditorProfilesStore`, D39 stage 2;
 *                     src/editorSettings/profilesStore.ts). Pro: a record of their own in the browser's storage
 *                     (`editorProfiles`); free: none — the record is never opened, every editor uses the Default set
 *                     (which both editions keep), and Settings → Editor says in one line that profiles are part of Pro.
 *                     When Pro ends nothing is deleted: the record is not read, and it is there again with Pro.
 *   projectEditorSettings  what a project of the Projects section says about its files (seam `ProjectEditorSettings`,
 *                     D39 stage 3; src/editorSettings/project.ts). Pro: its `.editorconfig` files, read through the
 *                     backend's read method; free: nothing is read at all, and the indicator of a project's file says
 *                     in one line that a project's .editorconfig is part of Pro.
 *   openFiles         what the Projects section does with a file opened from the system (D42: «Open With»,
 *                     `devtab open <file>`). Pro (`edit`): the file is written as the companion's mode for it says, and the
 *                     section's help names the terminal command. Free (`read`): the file opens read only, with one quiet
 *                     line and «Copy to a scratch» (a way out without buying, D40), and nothing names the command. The
 *                     companion knows nothing of the edition; when Pro ends nothing is deleted — the list stays, the
 *                     files open read only. The one place where the line between Free and Pro is drawn for these files.
 *   historyRestore    whether the page writes a version from a project's local history into its file in one action
 *                     (D96: «Restore…», a deleted file brought back, «Undo restore», «Undo» of discarded changes). Pro: it
 *                     does; free: none is offered, `history.restore` is never called, «Copy text» stands in their place
 *                     and one quiet line says so. Reading, comparing and copying are in both. The companion knows
 *                     nothing of the edition; when Pro ends nothing is deleted.
 *   historyComparePrevious  whether a point of a project's local history is compared with the previous one in one
 *                     action (research local-history §9 item 14: «Compare with previous», «Older», «Newer»). D96,
 *                     supplement (owner's decision): in both editions, so the answer is one line of ./pro.ts or
 *                     ./free.ts. Off: neither the button nor the row's menu entry is offered, so no such comparison
 *                     opens; no line about Pro (nothing paid stands there, D40).
 *   historyLabels     whether the person puts, renames and deletes labels of a project's local history on the page
 *                     (D96, supplement). Pro: «Put label…» and a label's «Rename label…» and «Delete label…»; free: none
 *                     of them, and the command «Put label…» says in one quiet line that labels are part of Pro. The
 *                     labels the companion keeps — put while Pro, or by `devtab history label` — are shown and read in
 *                     both: their rows, «Changes since», a file compared with how it was. The companion knows nothing of
 *                     the edition; when Pro ends nothing is deleted.
 *   historyAcrossRenames  whether a file's history in the Projects section goes on across the renames the page made
 *                     (D96, supplement). Pro: the page asks the companion for the whole chain (`renames: true`); free: it
 *                     asks as before and shows as before — the old name keeps its versions —, with one quiet line where
 *                     the file was renamed. The companion keeps the links in both and knows nothing of the edition: with
 *                     Pro the history is whole from the first rename.
 *   historyGroups     whether the project's history folds the copies of one action into one entry and shows the marks
 *                     of the companion's own git operations (history-groups-git-marks). D96, supplement (owner's
 *                     decision): in both editions, so the answer is one line of ./pro.ts or ./free.ts. Off: `groups` is
 *                     not asked, the copies stand one by one under their group's name, no mark of a git operation is
 *                     shown; no line about Pro (reading is no place for one, D40). The companion writes both either way.
 *   projectMarkChoice  whether the person chooses a project's mark — its colour and letter — on the page
 *                     (src/projects/projectMark.ts). Whether it is Pro is not decided: on in both editions, so the
 *                     answer is one line of ./pro.ts or ./free.ts. Off: the mark's popover is not offered; a mark chosen
 *                     before is still shown, and nothing is deleted. The mark a project gives itself, its tabs' title and
 *                     icon are never the edition's: every project has them in both.
 *   projectLinkList   whether an open project of the Projects section has its «Links» — other sites' pages kept as an
 *                     address with a name (project-links). Whether they are Pro is the owner's decision and is not made:
 *                     on in both editions, so the answer is one line of ./pro.ts or ./free.ts. Off: the project's bar
 *                     has no «Links» and the command is not offered; the lists kept are neither read nor deleted.
 *   projectTabGroup   whether a project's tabs may be kept in a tab group of the browser, named and coloured after the
 *                     project (project-tab-group). Whether it is Pro is the owner's decision and is not made: on in both
 *                     editions, so the answer is one line of ./pro.ts or ./free.ts. Off: Settings does not let the
 *                     setting be turned on (it can still be turned off); the groups already in the browser stay as they
 *                     are, and nothing is deleted. The service worker and the toolbar menu follow the setting, not the
 *                     edition. «Reopen project» is not the edition's: free with switching (D95).
 *   projectOpenTab    whether the toolbar menu may save the tab it was opened on to a project's Links (project-add-open-tab,
 *                     activeTab). Whether it is Pro is the owner's decision and is not made: on in both editions, so the
 *                     answer is one line of ./pro.ts or ./free.ts. Off: Settings does not let saving be turned on (it can
 *                     still be turned off); the links saved stay. The toolbar menu and the line in «Links» follow the
 *                     permission, not the edition.
 *   projectWithoutFolder  whether the Projects section makes a project without a folder — «New project», a project of
 *                     this browser with its links, mark and tab group, no companion needed (project-entity, D99). Free or
 *                     Pro is the owner's decision, not made yet: on in both editions, so the answer is one line of
 *                     ./pro.ts or ./free.ts. Off: «New project» (the list's button, the switcher's row, the command) is
 *                     not offered; the projects without a folder there are open and work, and can be removed — nothing
 *                     is deleted. The registry of projects, the companion's folders as projects, renaming and the
 *                     projects shown without the companion are the section's own, never the edition's.
 *   projectFromOpenTabs  whether the page «New project» starts a project from what is open — the tab the toolbar button
 *                     was pressed on, its tab group, a window's tabs, tabs the person ticks (project-from-open-tabs, D99).
 *                     Free or Pro is the owner's decision, not made yet: on in both editions, so the answer is one line
 *                     of ./pro.ts or ./free.ts. Off: the page asks for the name alone; the toolbar menu's «New project…»
 *                     still opens it (the menu reads no edition), and Settings' «Give it back» of `tabs` stays.
 *   projectOwnSettings  whether a project has settings of its own (project-settings, D99: «конфигурации») — the popover
 *                     «Project settings…» of its menu «⋯» and the command, the line on its parts page, the new project's
 *                     tab-group word. Free or Pro is the owner's decision, not made yet: on in both editions, so the
 *                     answer is one line of ./pro.ts or ./free.ts. Off: the popover opens with its choices inactive and
 *                     «Use the section’s settings» active; what was chosen goes on working (D40), the service worker and
 *                     the opener never read the edition (D80). The section's defaults in Settings are no edition's.
 *   projectParts      whether the person changes a project's parts in the Projects section (project-parts, D99: folders
 *                     many to many) — «Add a folder…», «Remove {folder} from this project», the order of folders, «Make
 *                     a project», «New project with …», «Add to a project…», «Merge another project into this…». Free
 *                     or Pro is the owner's decision, not made yet: on in both editions, so the answer is one line of
 *                     ./pro.ts or ./free.ts. Off: none of these is offered; the folder button only chooses among the
 *                     folders added, «Remove from the companion…» stays, and what was added or merged works. The
 *                     addresses of second names and folders, the keys of a folder's view and the links' limit are the
 *                     section's own, never the edition's.
 *   projectFolderTree whether a project with several folders can show them all in one tree (project-folders-tree, D99:
 *                     «сделай оба варианта») — the view (B), its quick switch and project-settings' «Folders». Free or
 *                     Pro is the owner's decision, not made yet: on in both editions, so the answer is one line of
 *                     ./pro.ts or ./free.ts. Off: no switch, the setting hidden, a project set to the tree shows one
 *                     folder at a time; its setting stays.
 *   terminalLayoutPresets  whether the terminal's ready-made layouts apply (D79; the line is drawn
 *                     by the page, D80). Pro: the terminal's layout actions (after the prefix, the palette) rearrange the
 *                     panes; free: they say in one quiet line that the layouts are part of Pro and change nothing. The
 *                     terminal module and the companion know nothing of the edition; splitting by hand, dragging and
 *                     moving a divider and zooming a pane are free (src/terminal/keys/run.tsx).
 *   terminalSwitchInPage  whether the page raises the terminal's position itself (D81: `off` → `watch` or `allow`,
 *                     `watch` → `allow`, through `terminal.setPosition`). Pro: the Terminal section's «Allow the
 *                     terminal» and «Allow typing»; free: the section shows the `devtab terminal …` command to run, with
 *                     a copy button and one quiet line. Lowering it (turning it off, only watching) is never the
 *                     edition's: both have it. The companion takes the call from any page and knows nothing of the
 *                     edition (src/terminal/standIn.tsx).
 *   terminalKeepOnClose  whether closing a pane or a tab of the terminal may leave its sessions running (owner's
 *                     decision, step 14). Pro: the setting `whenClosed` decides (`keep`: detached and remembered, to
 *                     reopen; `end`: ended, after a question while a program runs); free: closing ends them, a stored
 *                     `keep` is left as it is, and «Detach pane» and «Reopen closed terminal» say in one quiet line that
 *                     they are part of Pro (src/terminal/sessions.ts, seam `ClosePolicy`). A Chrome tab closed never ends
 *                     a session in either.
 *   terminalRestoreAfterClose  whether the page brings back sessions a closed Chrome tab left without a view (D81).
 *                     Pro: «Open» in the list of sessions without a view attaches one; free: for a page's session no tab
 *                     shows it says in one quiet line that this is part of Pro. A session of `devtab run`, or one open
 *                     in another tab, opens in both (src/terminal/sessions.ts).
 *   terminalAttention  whether the terminal tells the person that a program wants attention or has finished (step 25,
 *                     owner's decision: every notification is Pro). Pro: the new marks on the terminal's tabs and panes,
 *                     the count in the Chrome tab's title and on the toolbar button, the notifications over the
 *                     extension's pages, the system notifications, the sound and muting a terminal, each a setting
 *                     (src/terminal/attention/); free: the dot and the bell of step 11 and the `• ` in the title as
 *                     they were, and Settings → Terminal → Notifications in one quiet line. The module reads the
 *                     signals and the companion takes `terminal.notify` in both (D80: the page draws the line).
 *
 * The tools never see any of it: they get their settings, their history and whether to copy from their host either way
 * (D14). Which edition is in force is seam `EditionSource` (./source.ts): the composition root (index.ts) names a
 * source, and the host turns its state into one of these (editionFor, ./inForce.ts). There is no payment or licence
 * check yet: the root names a source fixed at build time, and the free build is that one line changed
 * (docs/defaults.md §2).
 */
import type { EditorProfilesStore } from '../editorSettings/profilesStore';
import type { ProjectEditorSettingsFactory } from '../editorSettings/project';
import type { EditorSettingsArea } from '../editorSettings/storage';
import type { HistoryPlace } from '../history/behaviors';
import type { BrowserStorage } from '../tools/settings';
import type { ParameterStorage } from '@workspace/tools-host';
import type { HistoryStore } from '@workspace/tools-shared/history';

/** What stands behind the tool history in an edition. */
export interface EditionHistory {
  /** Where the tools' records are kept and read from. */
  readonly store: HistoryStore;
  /**
   * Whether the tools' work is recorded at all. `false`: nothing is recorded — every tool is told its history is off —,
   * nothing of the history is read, and the host's own places (the tool page's line, History, Settings → History) say
   * the history is not part of this version instead of offering it.
   */
  readonly recording: boolean;
}

export interface Edition {
  /** For reports and tests. */
  readonly id: 'free' | 'pro';
  /** Seam `ParameterStorage`: what keeps the tools' saved parameters in this edition, given the browser's storage. */
  parameters(browser: BrowserStorage): ParameterStorage;
  /**
   * What stands behind the tool history in this edition, given the place the host offers for it. Called at most once
   * per page for each edition (when the edition in force changes on an open page, the host asks the other one for its
   * history); an edition that does not record leaves the place alone (a database there is neither opened, read nor
   * deleted).
   */
  history(place: HistoryPlace): EditionHistory;
  /** Whether "Copy automatically after generating" exists in this edition (the setting and the copying it does). */
  readonly automaticCopying: boolean;
  /** Whether the Projects section has scratch files in this edition (D34; Free or Pro is not decided yet). */
  readonly scratches: boolean;
  /**
   * Seam `EditorProfilesStore`: where the editor's profiles besides Default are kept, given the browser's storage (an
   * edition without profiles never touches it). Called at most once per page for each edition.
   */
  editorProfiles(browser: EditorSettingsArea): EditorProfilesStore;
  /** Seam `ProjectEditorSettings`: what a project says about its files (an edition without it reads nothing). */
  readonly projectEditorSettings: ProjectEditorSettingsFactory;
  /** Files opened from the system (D42): written as the companion allows (`edit`), or shown read only (`read`). */
  readonly openFiles: OpenFilesEdition;
  /**
   * Whether the page writes a version from a project's local history into the project's file in one action (D96):
   * «Restore…» of a point, a deleted file brought back, «Undo restore», «Undo» of discarded changes. Free: none of
   * them is offered and `history.restore` is never called; «Copy text» stands in their place.
   */
  readonly historyRestore: boolean;
  /**
   * Whether a history point is compared with the previous one in one action (research local-history §9 item 14).
   * D96, supplement (owner's decision): in both editions.
   */
  readonly historyComparePrevious: boolean;
  /**
   * Whether the person puts, renames and deletes labels of a project's history on the page (D96, supplement). Free:
   * none of the three is offered or called; the labels already kept are shown and read as in Pro.
   */
  readonly historyLabels: boolean;
  /**
   * Whether a file's history goes on across the renames and moves the page made (D96, supplement): the versions from
   * before, under the old name, in one list with the file's own. Free: the history starts at the rename as before, the
   * old name keeps its own, and one quiet line stands where the two would join.
   */
  readonly historyAcrossRenames: boolean;
  /**
   * Whether the project's history folds the copies of one action into one entry and shows the marks of the companion's
   * own git operations (D96, supplement: the owner's decision — in both editions).
   */
  readonly historyGroups: boolean;
  /**
   * Whether the person chooses a project's mark — its colour and letter — on the page. Free or Pro is not decided:
   * on in both editions, so the answer is one line of ./pro.ts or ./free.ts. Off: the mark's editor is not offered;
   * a mark chosen before is still shown, and nothing is deleted. The mark derived from the project is never the
   * edition's: every project has one in both.
   */
  readonly projectMarkChoice: boolean;
  /**
   * Whether an open project has its list of links — other sites' pages kept as an address with a name (project-links).
   * Free or Pro is the owner's decision, not made yet: on in both editions, so the answer is one line of ./pro.ts or
   * ./free.ts. Off: the project's bar has no «Links» and the command is not offered; the lists kept are neither read
   * nor deleted.
   */
  readonly projectLinkList: boolean;
  /**
   * Whether a project's tabs may be kept in a tab group of the browser, named and coloured after the project
   * (project-tab-group). Free or Pro is the owner's decision, not made yet: on in both editions, so the answer is one
   * line of ./pro.ts or ./free.ts. Off: Settings does not let the setting be turned on (it can still be turned off);
   * the groups already in the browser stay as they are, and nothing is deleted.
   */
  readonly projectTabGroup: boolean;
  /**
   * Whether the toolbar menu may save the tab it was opened on to a project's Links (project-add-open-tab, activeTab).
   * Free or Pro is the owner's decision, not made yet: on in both editions, so the answer is one line of ./pro.ts or
   * ./free.ts. Off: Settings does not let saving be turned on (it can still be turned off); the links saved stay.
   */
  readonly projectOpenTab: boolean;
  /**
   * Whether the Projects section makes a project without a folder (project-entity, «New project»). Free or Pro is the
   * owner's decision, not made yet: on in both editions, so the answer is one line of ./pro.ts or ./free.ts. Off: «New
   * project» is not offered; the projects without a folder there are open and work, and nothing is deleted.
   */
  readonly projectWithoutFolder: boolean;
  /**
   * Whether the page «New project» starts a project from what is open (project-from-open-tabs). Free or Pro is the
   * owner's decision, not made yet: on in both editions, so the answer is one line of ./pro.ts or ./free.ts. Off: the
   * page asks for the name alone.
   */
  readonly projectFromOpenTabs: boolean;
  /**
   * Whether the person changes a project's parts in the Projects section (project-parts: folders added and taken away,
   * projects made of folders, projects merged). Free or Pro is the owner's decision, not made yet: on in both editions.
   * Off: none of it is offered; what was added or merged works, and nothing is deleted.
   */
  readonly projectParts: boolean;
  /**
   * Whether a project has settings of its own (project-settings: the popover from its menu). Free or Pro is the owner's
   * decision, not made yet: on in both editions. Off: the choices are inactive, the reset is not; what was chosen
   * works.
   */
  readonly projectOwnSettings: boolean;
  /**
   * Whether a project with several folders can show them all in one tree (project-folders-tree, view (B)). Free or Pro
   * is the owner's decision, not made yet: on in both editions. Off: one folder at a time; the setting is kept.
   */
  readonly projectFolderTree: boolean;
  /** Whether the terminal's ready-made layouts apply in this edition (D79). */
  readonly terminalLayoutPresets: boolean;
  /** Whether the page raises the terminal's position itself in this edition (D81); lowering it is in both. */
  readonly terminalSwitchInPage: boolean;
  /** Whether closing a pane or a tab of the terminal may leave its sessions running (the setting `whenClosed`). */
  readonly terminalKeepOnClose: boolean;
  /** Whether the page brings back the sessions a closed Chrome tab left without a view (D81). */
  readonly terminalRestoreAfterClose: boolean;
  /** Whether the terminal tells the person that a program wants attention or has finished (step 25). */
  readonly terminalAttention: boolean;
}

/** What an edition does with a file opened from the system. */
export type OpenFilesEdition = 'edit' | 'read';
