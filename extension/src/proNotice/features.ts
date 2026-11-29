/**
 * The one list of what the edition in force can leave out of a page, and of every place that speaks about it (D24,
 * D25, D39, D40, D42). A place never writes its own words about Pro: it names its feature and its place here and draws
 * what seam `ProNotice` (./notice.ts) makes of them, through the one component (./ProNotice.tsx). A test fails when a
 * page says "part of Pro" anywhere else (./features.test.ts).
 *
 *   feature   what the edition leaves out — the members of `Edition` a page reacts to (src/edition/edition.ts)
 *   place     where a page says so: its quiet sentence (`line`, today's words; a function of the setting's title for
 *             the settings search) and `whenExcluded` — what the place shows in each variant of the seam:
 *               quietLine  `line` — the sentence; `absent` — nothing at all (automatic copying, D24)
 *               popover    `notice` — the sentence and a small «Pro» button that opens a popover; `line` — the sentence
 *                          alone (a reason in a tooltip or after a refused write, where a button has no room);
 *                          `absent` — nothing
 *             Moving a place between them is that one field.
 *
 * Data only: no React. The words the popover alone shows are not here (./popoverText.ts), so a build of the default
 * variant carries none of them. Working texts, as they were before this list: the owner approves them.
 */

/** What the edition in force can leave out, as a page reacts to it. */
export type ProFeatureId = 'history' | 'automaticCopying' | 'editorProfiles' | 'projectEditorSettings' | 'openFiles';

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
  /** The place's quiet sentence; a function of the setting's title where the place names it; null: none. */
  readonly line: string | ((title: string) => string) | null;
  readonly whenExcluded: WhenExcluded;
}

export interface ProFeature {
  readonly places: Readonly<Record<string, ProPlace>>;
}

// ---- Working texts: the sentences of the places (unchanged words; the owner approves them) ----------------------------
const HISTORY_LINE = 'History is part of Pro: nothing is kept.';
const HISTORY_SECTION = 'History is part of Pro. Nothing you do in the tools is kept in this version.';
const PROFILES = 'Profiles are part of Pro.';
const PROFILES_REFUSAL = 'profiles are part of Pro.';
const EDITORCONFIG_INDICATOR = 'Settings from a project’s .editorconfig are part of Pro.';
const EDITORCONFIG_SETTINGS = 'A project’s own settings are part of Pro.';
const OPEN_FILES = 'Editing files opened from your computer is part of Pro.';
const SEARCH = (title: string): string => `${title} is part of Pro.`;
/** The quiet mark of a setting the edition leaves out, in the settings search and in the finder. */
export const PRO_MARK = 'Part of Pro';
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
       * Settings → General, block Tools (app/settings/blocks.tsx). Absent in the quiet variant (D24: nothing in its
       * place); in the popover variant the row stands with its switch off and inactive and the «Pro» button beside it
       * (a documented default — `absent` here takes it away again).
       */
      'settings-general': { line: null, whenExcluded: { quietLine: 'absent', popover: 'notice' } },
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
  return line === null ? '' : typeof line === 'function' ? line(title) : line;
};
