/**
 * The one list of what the edition in force can leave out of a page, and of every place that speaks about it (D24, D25,
 * D39, D40, D42, D79, D81, D96 and its supplement, keeping the terminal's sessions after closing, and notifications about
 * terminals). A place
 * never writes its own words about Pro: it names its feature and its place here and draws what seam `ProNotice`
 * (./notice.ts) makes of them, through the one component (./ProNotice.tsx). A test fails when a page says "part of Pro"
 * anywhere else (./features.test.ts).
 *
 *   feature   what the edition leaves out — the members of `Edition` a page reacts to (src/edition/edition.ts)
 *   place     where a page says so: its quiet sentence (`line`, today's words; a function of the setting's title for
 *             the settings search) and `whenExcluded` — what the place shows in each variant of the seam:
 *               quietLine  `line` — the sentence and a «Pro» link to the plans (./ProLink.tsx); `absent` — nothing
 *               popover    `notice` — the sentence and a small «Pro» button that opens a popover; `line` — the sentence
 *                          alone (a reason in a tooltip or after a refused write, where a button has no room);
 *                          `absent` — nothing
 *             Moving a place between them is that one field.
 *
 * Data only: no React. The words the popover alone shows are not here (./popoverText.ts), so a build of the default
 * variant carries none of them. Working texts, as they were before this list: the owner approves them. The sentences
 * are the catalogue `pro` (src/i18n/locales/<code>/pro.json), read when a place says them.
 */
import en from '../i18n/locales/en/pro.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';

/** What the edition in force can leave out, as a page reacts to it. */
export type ProFeatureId =
  | 'history'
  | 'automaticCopying'
  | 'editorProfiles'
  | 'projectEditorSettings'
  | 'openFiles'
  | 'historyRestore'
  | 'historyLabels'
  | 'historyAcrossRenames'
  | 'terminalLayoutPresets'
  | 'terminalSwitchInPage'
  | 'terminalKeepOnClose'
  | 'terminalRestoreAfterClose'
  | 'terminalAttention';

/** What a place shows where the edition leaves its feature out, in each variant of seam `ProNotice`. */
export interface WhenExcluded {
  readonly quietLine: 'line' | 'absent';
  readonly popover: 'notice' | 'line' | 'absent';
}

/** A variant of seam `ProNotice`, by name (the composition root ./index.ts names one). */
export type ProNoticeVariantId = keyof WhenExcluded;

/** What a place shows in one variant. */
export type ProShows = WhenExcluded[ProNoticeVariantId];

export interface ProPlace {
  /**
   * The place's quiet sentence, read in the current language when it is said (of the setting's title where the place
   * names it); null: none.
   */
  readonly line: ((title: string) => string) | null;
  readonly whenExcluded: WhenExcluded;
}

export interface ProFeature {
  readonly places: Readonly<Record<string, ProPlace>>;
}

// ---- Working texts: the sentences of the places (the catalogue `pro`; unchanged words, the owner approves them) ------
const area = defineArea('pro', en, code => import(`../i18n/locales/${code}/pro.json`));

const PRO_TEXT = textOf(area, {
  search: (m: Message, title: string) => m({ title }),
});

const HISTORY_LINE = (): string => PRO_TEXT.historyLine;
const HISTORY_SECTION = (): string => PRO_TEXT.historySection;
const PROFILES = (): string => PRO_TEXT.profiles;
const PROFILES_REFUSAL = (): string => PRO_TEXT.profilesRefusal;
const EDITORCONFIG_INDICATOR = (): string => PRO_TEXT.editorconfigIndicator;
const EDITORCONFIG_SETTINGS = (): string => PRO_TEXT.editorconfigSettings;
const OPEN_FILES = (): string => PRO_TEXT.openFiles;
const HISTORY_RESTORE = (): string => PRO_TEXT.historyRestore;
const HISTORY_RESTORE_DISCARD = (): string => PRO_TEXT.historyRestoreDiscard;
const HISTORY_LABELS = (): string => PRO_TEXT.historyLabels;
const HISTORY_ACROSS_RENAMES = (): string => PRO_TEXT.historyAcrossRenames;
const TERMINAL_LAYOUTS = (): string => PRO_TEXT.terminalLayouts;
const TERMINAL_SWITCH = (): string => PRO_TEXT.terminalSwitch;
const TERMINAL_KEEP = (): string => PRO_TEXT.terminalKeep;
const TERMINAL_RESTORE = (): string => PRO_TEXT.terminalRestore;
const TERMINAL_SWITCH_SETTINGS = (): string => PRO_TEXT.terminalSwitchSettings;
const TERMINAL_ATTENTION = (): string => PRO_TEXT.terminalAttention;
const TERMINAL_HELP = (): string => PRO_TEXT.terminalHelp;
const SEARCH = (title: string): string => PRO_TEXT.search(title);
/** The quiet mark of a setting the edition leaves out, in the settings search and in the finder. */
export const proMark = (): string => PRO_TEXT.mark;
/** The name of a notice's «Pro» link to the plans (./ProLink.tsx), for a screen reader. */
export const proPlansLink = (): string => PRO_TEXT.plansLink;
// ---- end of working texts -------------------------------------------------------------------------------------------

/** The sentence and a «Pro» button in the popover variant. */
const NOTICE: WhenExcluded = { quietLine: 'line', popover: 'notice' };
/** The sentence alone in both variants: a reason in a tooltip, or after a write was refused. */
const LINE: WhenExcluded = { quietLine: 'line', popover: 'line' };
/** After a jump from the settings search to a setting the edition leaves out. */
const SETTINGS_SEARCH: ProPlace = { line: SEARCH, whenExcluded: NOTICE };

export const PRO_FEATURES = {
  /** The tool history (D25): nothing is recorded. */
  history: {
    places: {
      /** The line under a tool's title (app/history/ToolHistoryPanel.tsx). */
      'tool-page': { line: HISTORY_LINE, whenExcluded: NOTICE },
      /** The History section, in place of its content (app/history/HistoryPage.tsx). */
      'history-section': { line: HISTORY_SECTION, whenExcluded: NOTICE },
      /** Settings → History & data, in place of the block's content (app/history/HistorySettings.tsx). */
      'settings-history': { line: HISTORY_SECTION, whenExcluded: NOTICE },
      'settings-search': SETTINGS_SEARCH,
    },
  },
  /** «Copy automatically after generating» (D24): no switch, no generator copies by itself. */
  automaticCopying: {
    places: {
      /**
       * Settings → General, block Tools (app/settings/blocks.tsx). The row stands with its switch off and inactive and
       * the «Pro» link to the plans beside it in both variants (pro-entry, the owner: «чтобы везде были переходы»;
       * before, absent in the quiet variant, D24 — `absent` here takes it away again).
       */
      'settings-general': { line: null, whenExcluded: NOTICE },
      'settings-search': SETTINGS_SEARCH,
    },
  },
  /** The editor's profiles besides Default (D39 stage 2). */
  editorProfiles: {
    places: {
      /** Settings → Editor, where the profiles would be (app/settings/EditorSettingsGroup.tsx). */
      'settings-editor': { line: PROFILES, whenExcluded: NOTICE },
      /** Settings → Editor → In a project: a project's own profile (app/settings/blocks.tsx). */
      'settings-in-project': { line: PROFILES, whenExcluded: NOTICE },
      /** Why a write of the profiles was refused — after "Not saved: " (app/settings/EditorSettingsGroup.tsx). */
      'profile-refusal': { line: PROFILES_REFUSAL, whenExcluded: LINE },
      'settings-search': SETTINGS_SEARCH,
    },
  },
  /** What a project's `.editorconfig` says about its files (D39 stage 3). */
  projectEditorSettings: {
    places: {
      /** The popup of the indent indicator at a project's file (app/editor/IndentIndicator.tsx). */
      'indent-indicator': { line: EDITORCONFIG_INDICATOR, whenExcluded: NOTICE },
      /** Settings → Editor → In a project: a project's .editorconfig (app/settings/blocks.tsx). */
      'settings-in-project': { line: EDITORCONFIG_SETTINGS, whenExcluded: NOTICE },
      'settings-search': SETTINGS_SEARCH,
    },
  },
  /** Editing a file opened from the system (D42): it opens read only. */
  openFiles: {
    places: {
      /** The note under the bar of an opened file (app/projects/OpenedFileView.tsx). */
      'opened-file': { line: OPEN_FILES, whenExcluded: NOTICE },
      /** Why Save and Restore are inactive (their titles) and the quiet line of the file's history. */
      'opened-file-reason': { line: OPEN_FILES, whenExcluded: LINE },
    },
  },
  /** Restoring from a project's local history (D96): copying stands in its place and `history.restore` is never called. */
  historyRestore: {
    places: {
      /** The History panel's bar, where the rows would offer «Restore…» (app/projects/HistoryPanel.tsx). */
      'history-panel': { line: HISTORY_RESTORE, whenExcluded: NOTICE },
      /** The Commit view's strip after «Discard changes», where «Undo» would stand (app/projects/CommitPanel.tsx). */
      'discard-undo': { line: HISTORY_RESTORE_DISCARD, whenExcluded: NOTICE },
    },
  },
  /** Labels of a project's local history (D96, supplement): the ones kept are shown; none is put, renamed or deleted. */
  historyLabels: {
    places: {
      /** The History panel's bar after the command «Put label…» (app/projects/HistoryPanel.tsx). */
      'history-panel': { line: HISTORY_LABELS, whenExcluded: NOTICE },
    },
  },
  /** A file's history across the renames the page made (D96, supplement): it starts at the rename, as before. */
  historyAcrossRenames: {
    places: {
      /** The end of a renamed file's feed, where the old name's versions would go on (app/projects/HistoryPanel.tsx). */
      'history-junction': { line: HISTORY_ACROSS_RENAMES, whenExcluded: NOTICE },
    },
  },
  /** The terminal's ready-made layouts (D79): the panes stay as they are. */
  terminalLayoutPresets: {
    places: {
      /** The line over the terminal's workspace after a layout action (terminal/keys/run.tsx). */
      terminal: { line: TERMINAL_LAYOUTS, whenExcluded: NOTICE },
      /** Settings → Shortcuts, under the rows of the layout actions (app/sections/ShortcutSettings.tsx). */
      'settings-shortcuts': { line: TERMINAL_LAYOUTS, whenExcluded: NOTICE },
      /**
       * The terminal's help, under its cheat sheet and its menus (terminal/help/): one sentence for all the terminal's
       * Pro items — the layouts first, as the feature whose edition gates the line.
       */
      'terminal-help': { line: TERMINAL_HELP, whenExcluded: NOTICE },
    },
  },
  /** Raising the terminal's position from the page (D81): the section shows the command instead. */
  terminalSwitchInPage: {
    places: {
      /**
       * The Terminal section while the terminal is off (terminal/standIn.tsx), in the terminal page: the sentence alone
       * in both variants — the page takes the section only to Projects and Settings' terminal and projects tabs, so a
       * popover's way towards Pro would lead nowhere from there.
       */
      terminal: { line: TERMINAL_SWITCH, whenExcluded: LINE },
      /** Settings → Terminal → Access, under the commands that raise it (app/settings/terminal/). */
      'settings-terminal': { line: TERMINAL_SWITCH_SETTINGS, whenExcluded: NOTICE },
    },
  },
  /** Keeping a terminal's sessions after closing their pane or tab: closing ends them; detach and reopen do nothing. */
  terminalKeepOnClose: {
    places: {
      /** The line over the terminal's workspace after «Detach pane» or «Reopen closed terminal» (terminal/section.tsx). */
      terminal: { line: TERMINAL_KEEP, whenExcluded: NOTICE },
      /** Settings → Terminal → Tabs, under «Keep the session», inactive (app/settings/terminal/). */
      'settings-terminal': { line: TERMINAL_KEEP, whenExcluded: NOTICE },
    },
  },
  /** Bringing back sessions a closed Chrome tab left without a view (D81): they stay listed, «End» works. */
  terminalRestoreAfterClose: {
    places: {
      /** The line over the terminal's workspace after «Open» on such a session (terminal/section.tsx). */
      terminal: { line: TERMINAL_RESTORE, whenExcluded: NOTICE },
      /** Settings → Terminal → Tabs, after what a closed tab's sessions do in this edition (app/settings/terminal/). */
      'settings-terminal': { line: TERMINAL_RESTORE, whenExcluded: NOTICE },
    },
  },
  /** Notifications about terminals (step 25): step 11's dot and bell and the `• ` in the title stay. */
  terminalAttention: {
    places: {
      /** The line over the terminal's workspace after «Mute notifications» (terminal/section.tsx). */
      terminal: { line: TERMINAL_ATTENTION, whenExcluded: NOTICE },
      /** Settings → Terminal → Notifications, under its inactive entries (app/settings/terminal/). */
      'settings-terminal': { line: TERMINAL_ATTENTION, whenExcluded: NOTICE },
    },
  },
} as const satisfies Readonly<Record<ProFeatureId, ProFeature>>;

/** The places of a feature (of every feature in a union: the places they share). */
export type ProPlaceId<F extends ProFeatureId> = keyof (typeof PRO_FEATURES)[F]['places'] & string;

const placeOf = (feature: ProFeatureId, place: string): ProPlace => {
  const found = (PRO_FEATURES[feature].places as Readonly<Record<string, ProPlace>>)[place];
  if (!found) throw new Error(`proNotice: no place "${place}" of "${feature}"`);
  return found;
};

/** What the place shows in the variant. */
export const proShows = <F extends ProFeatureId>(
  variant: ProNoticeVariantId,
  feature: F,
  place: ProPlaceId<F>,
): ProShows => placeOf(feature, place).whenExcluded[variant];

/** The place's quiet sentence as plain text (a tooltip, a refusal's reason); '' for a place without one. */
export const proLine = <F extends ProFeatureId>(feature: F, place: ProPlaceId<F>, title = ''): string => {
  const { line } = placeOf(feature, place);
  return line === null ? '' : line(title);
};
