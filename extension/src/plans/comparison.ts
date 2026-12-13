/**
 * The Pro page's table of Free and Pro (pro-page): what each version has, grouped by part of the product, one row per
 * thing a person notices. The rows that differ are the members of seam `Edition` (src/edition/edition.ts) — the
 * tools' saved parameters (D23), automatic copying (D24), the history and its archive (D25), the editor's profiles and
 * a project's .editorconfig (D39), editing files opened from the system (D42), restoring a version from a project's
 * local history in one action (D96), labels of a project's local history and a file's history across the page's
 * renames (D96, supplement), the terminal's layouts
 * (D79), raising
 * its position from the page (D81), keeping and restoring its sessions, its notifications (step 25); the rows that do
 * not differ say what Free keeps (D21, D40). A test holds every feature of the Pro notices' list (src/proNotice) in the
 * table, so a new gated feature cannot be left out of it.
 *
 * The table is the extension's own words (the catalogue `plans`, `compare`), not the server's: the plan cards' lines
 * come from the server's catalogue (`GET /v1/plans`, the site's config/plans.toml) and are a short summary; this table
 * is the full list. Data only: no React.
 */
import type { ProFeatureId } from '@src/proNotice/features';

/** What a version has: in full, not at all, or a few words of what it has instead. */
export type Cell = true | false | { readonly text: CompareText };

/** The words of the table (keys of `compare.rows` in the catalogue `plans`). */
export type CompareText =
  | 'allTools'
  | 'offline'
  | 'parameters'
  | 'parametersFree'
  | 'automaticCopying'
  | 'history'
  | 'archive'
  | 'compare'
  | 'editorDefaults'
  | 'editorProfiles'
  | 'projectEditorSettings'
  | 'projects'
  | 'projectSwitching'
  | 'scratches'
  | 'openFiles'
  | 'openFilesFree'
  | 'historyRestore'
  | 'historyRestoreFree'
  | 'historyLabels'
  | 'historyLabelsFree'
  | 'historyAcrossRenames'
  | 'historyAcrossRenamesFree'
  | 'terminal'
  | 'terminalSwitchInPage'
  | 'terminalSwitchInPageFree'
  | 'terminalLayoutPresets'
  | 'terminalKeepOnClose'
  | 'terminalRestoreAfterClose'
  | 'terminalAttention'
  | 'terminalAttentionFree';

export interface CompareRow {
  readonly text: CompareText;
  readonly free: Cell;
  readonly pro: Cell;
  /** The Pro notices' feature the row stands for, when it is one (the test above). */
  readonly feature?: ProFeatureId;
}

export type CompareGroupId = 'tools' | 'editor' | 'projects' | 'terminal';

export interface CompareGroup {
  readonly id: CompareGroupId;
  readonly rows: readonly CompareRow[];
}

const both = (text: CompareText): CompareRow => ({ text, free: true, pro: true });
const pro = (text: CompareText, feature?: ProFeatureId, free: Cell = false): CompareRow => ({
  text,
  free,
  pro: true,
  ...(feature && { feature }),
});

export const COMPARISON: readonly CompareGroup[] = [
  {
    id: 'tools',
    rows: [
      both('allTools'),
      both('offline'),
      pro('parameters', undefined, { text: 'parametersFree' }),
      pro('automaticCopying', 'automaticCopying'),
      pro('history', 'history'),
      pro('archive'),
    ],
  },
  {
    id: 'editor',
    rows: [
      both('compare'),
      both('editorDefaults'),
      pro('editorProfiles', 'editorProfiles'),
      pro('projectEditorSettings', 'projectEditorSettings'),
    ],
  },
  {
    id: 'projects',
    rows: [
      both('projects'),
      both('projectSwitching'),
      both('scratches'),
      pro('openFiles', 'openFiles', { text: 'openFilesFree' }),
      pro('historyRestore', 'historyRestore', { text: 'historyRestoreFree' }),
      pro('historyLabels', 'historyLabels', { text: 'historyLabelsFree' }),
      pro('historyAcrossRenames', 'historyAcrossRenames', { text: 'historyAcrossRenamesFree' }),
    ],
  },
  {
    id: 'terminal',
    rows: [
      both('terminal'),
      pro('terminalSwitchInPage', 'terminalSwitchInPage', { text: 'terminalSwitchInPageFree' }),
      pro('terminalLayoutPresets', 'terminalLayoutPresets'),
      pro('terminalKeepOnClose', 'terminalKeepOnClose'),
      pro('terminalRestoreAfterClose', 'terminalRestoreAfterClose'),
      pro('terminalAttention', 'terminalAttention', { text: 'terminalAttentionFree' }),
    ],
  },
];

/** The Pro page's questions, in their order (keys of `faq` in the catalogue `plans`). */
export const FAQ = [
  'freeForever',
  'trial',
  'terms',
  'cancel',
  'afterEnd',
  'browsers',
  'activate',
  'vat',
  'privacy',
] as const;
