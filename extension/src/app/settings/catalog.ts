/**
 * The Settings page as one list of definitions — what the tabs, the page's own search and the finder ("Find a tool or
 * section…", the start page's field) all read, so they cannot drift apart:
 *
 *   area   a tab (`#/settings/<area>`), in the order of `SETTINGS_AREAS`; shown when one of its blocks is
 *   block  a small titled part of a tab, drawn by its renderer (./blocks.tsx — a record over the block ids, so a block
 *          without one does not compile); `needs` — what the page must have for it to exist at all (the New Tab
 *          override, the shell's frame, the editor's settings, the shortcuts, a licence); `hiddenWithout` — an edition's
 *          feature without which it is not drawn (and its settings are found with a quiet note) — unless the build's
 *          Pro notice draws it with a notice (`SettingsContext.noticed`, src/proNotice)
 *   entry  one setting, or a small group that only makes sense together: a stable id, its block (so its area), title,
 *          a one-line description, the words it is found by, the edition's feature it belongs to if any, and `anchor` —
 *          where its block draws it (a selector inside the block's panel; the search scrolls there and marks it)
 *
 * The start page's parts are entries too, one per part, from their own definitions (seam `StartPart`): this list names
 * none of them. Data only — no React, no component: the start page loads it after its first paint for its field, the
 * shell's palette reads it, ./blocks.tsx draws it.
 *
 * Titles, descriptions and words below are working placeholders the owner approves (with ./settingsText.ts). A title is
 * the label the page already shows for the setting (a test holds them together).
 */
import { SETTINGS_TEXT } from './settingsText';
import { PRO_MARK } from '../../proNotice/features';
import { START_PARTS } from '../../start/parts/index';
import type { Destination } from '../../shared/destinations';
import type { StartPart } from '../../start/part';

export type SettingsAreaId = keyof typeof SETTINGS_TEXT.areas;

/** The tabs, in their order (a documented default: what a person changes most often first, the plan last). */
export const SETTINGS_AREAS: readonly SettingsAreaId[] = [
  'general',
  'start',
  'appearance',
  'editor',
  'shortcuts',
  'projects',
  'history',
  'plan',
];

/** How long a setting the search (or an address) opened stays marked on the page. */
export const FOUND_MS = 2_000;

/** What the page must have for a block to exist: the build's New Tab override, the shell's frame, … */
export type SettingsNeed = 'newTab' | 'shell' | 'editor' | 'shortcuts' | 'licence';

/** A feature of the edition in force (D40): without it a setting is found with a quiet note, never locked. */
export type SettingsFeature = 'history' | 'automaticCopying' | 'editorProfiles' | 'projectEditorSettings';

export interface SettingsBlockDefinition {
  id: string;
  area: SettingsAreaId;
  needs?: SettingsNeed;
  hiddenWithout?: SettingsFeature;
}

/** The blocks in the order they stand in their tabs. */
export const SETTINGS_BLOCKS = [
  { id: 'new-tab', area: 'general', needs: 'newTab' },
  { id: 'tools', area: 'general', hiddenWithout: 'automaticCopying' },
  { id: 'start-rows', area: 'start' },
  { id: 'start-options', area: 'start' },
  { id: 'theme', area: 'appearance' },
  { id: 'toolbar', area: 'appearance', needs: 'shell' },
  { id: 'editor', area: 'editor', needs: 'editor' },
  { id: 'editor-projects', area: 'editor', needs: 'editor' },
  { id: 'shortcuts', area: 'shortcuts', needs: 'shortcuts' },
  { id: 'companion', area: 'projects' },
  { id: 'history', area: 'history' },
  { id: 'your-data', area: 'history' },
  { id: 'pro', area: 'plan', needs: 'licence' },
] as const satisfies readonly SettingsBlockDefinition[];

export type SettingsBlockId = (typeof SETTINGS_BLOCKS)[number]['id'];

export interface SettingEntry {
  /** Stable: the address `#/settings/<area>/<id>` and the finder's place `settings/<id>` carry it. */
  id: string;
  block: SettingsBlockId;
  title: string;
  description: string;
  /** What else it is found by (lower case; the matcher forgives case and small typos). */
  words: readonly string[];
  /**
   * Where its block draws it: selectors inside the panel, tried in order (a later one stands in when the edition draws
   * the block without the setting); the first element found is scrolled to and marked — or the row it stands in. Every
   * element any of them finds is part of the setting (a test holds every control of the page inside one).
   */
  anchor: readonly string[];
  /** The edition's feature it belongs to (Pro); found in every edition, noted where the edition lacks it. */
  feature?: SettingsFeature;
}

const part = (p: StartPart): SettingEntry => ({
  id: `start-${p.id.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`,
  block: p.kind === 'row' ? 'start-rows' : 'start-options',
  title: p.title,
  description: p.description,
  words: ['start page', p.kind === 'row' ? 'row' : 'field', ...(p.prompt ? ['permission'] : [])],
  anchor: [`[data-part="${p.id}"]`],
});

const BEFORE_PARTS: readonly SettingEntry[] = [
  {
    id: 'new-tab',
    block: 'new-tab',
    title: 'A new tab opens',
    description: 'The start page, or the tool or section you opened last.',
    words: ['new tab', 'open', 'start page', 'last opened', 'home'],
    anchor: ['[data-setting="new-tab"]'],
  },
  {
    id: 'auto-copy',
    block: 'tools',
    title: 'Copy automatically after generating',
    description: 'Generators copy what they make to the clipboard at once.',
    words: ['copy', 'clipboard', 'generate', 'automatic', 'tools'],
    anchor: ['[data-settings="tools"]'],
    feature: 'automaticCopying',
  },
];

const AFTER_PARTS: readonly SettingEntry[] = [
  {
    id: 'start-order',
    block: 'start-rows',
    title: 'Reset order',
    description: 'Puts the rows of the start page back in their first order.',
    words: ['order', 'rows', 'move', 'start page'],
    anchor: ['[data-setting="start-order"]'],
  },
  {
    id: 'theme-mode',
    block: 'theme',
    title: 'Theme mode',
    description: 'System, light or dark. System follows your computer, also when it changes.',
    words: ['theme', 'dark', 'light', 'system', 'colours', 'colors', 'mode'],
    anchor: ['[aria-label="Theme mode"]'],
  },
  {
    id: 'light-theme',
    block: 'theme',
    title: 'Light theme',
    description: 'The theme used while the mode is light.',
    words: ['theme', 'light', 'colours', 'colors'],
    anchor: ['#theme-light'],
  },
  {
    id: 'dark-theme',
    block: 'theme',
    title: 'Dark theme',
    description: 'The theme used while the mode is dark.',
    words: ['theme', 'dark', 'colours', 'colors', 'night'],
    anchor: ['#theme-dark'],
  },
  {
    id: 'breadcrumb',
    block: 'toolbar',
    title: 'Breadcrumb',
    description: 'Where you are, in the toolbar: “Tools / Base64”.',
    words: ['breadcrumb', 'toolbar', 'path', 'title'],
    anchor: ['[data-setting="breadcrumb"]'],
  },
  {
    id: 'editor-profiles',
    block: 'editor',
    title: 'Profiles',
    description: 'Named sets of the editor’s settings; one is active.',
    words: ['profile', 'profiles', 'import', 'export', 'editor'],
    anchor: ['[data-editor-profiles]'],
    feature: 'editorProfiles',
  },
  {
    id: 'indent-style',
    block: 'editor',
    title: 'Indent with',
    description: 'Spaces or tabs: what Tab inserts and what one indent level is.',
    words: ['indent', 'indentation', 'tabs', 'spaces', 'editor'],
    anchor: ['[data-setting="indentStyle"]'],
  },
  {
    id: 'indent-size',
    block: 'editor',
    title: 'Indent size',
    description: 'Spaces per level, and how wide a tab is drawn.',
    words: ['indent', 'tab width', 'tab size', 'editor'],
    anchor: ['[data-setting="indentSize"]'],
  },
  {
    id: 'font-size',
    block: 'editor',
    title: 'Code font size',
    description: 'The size of the code in every editor.',
    words: ['font', 'size', 'text size', 'zoom', 'editor'],
    anchor: ['[data-setting="fontSize"]'],
  },
  {
    id: 'detect-indent',
    block: 'editor',
    title: 'Detect indentation from the file',
    description: 'A file keeps the indentation it already uses.',
    words: ['indent', 'detect', 'auto', 'editor'],
    anchor: ['[data-setting="detectIndent"]'],
  },
  {
    id: 'soft-wrap',
    block: 'editor',
    title: 'Wrap long lines',
    description: 'Long lines wrap in a single file.',
    words: ['wrap', 'soft wrap', 'word wrap', 'long lines', 'editor'],
    anchor: ['[data-setting="softWrap"]'],
  },
  {
    id: 'whitespace',
    block: 'editor',
    title: 'Show spaces and tabs',
    description: 'Spaces as dots, tabs as arrows.',
    words: ['whitespace', 'invisible', 'spaces', 'tabs', 'editor'],
    anchor: ['[data-setting="whitespace"]'],
  },
  {
    id: 'indent-guides',
    block: 'editor',
    title: 'Indent guides',
    description: 'A thin line at each indent level.',
    words: ['indent', 'guides', 'lines', 'editor'],
    anchor: ['[data-setting="indentGuides"]'],
  },
  {
    id: 'line-numbers',
    block: 'editor',
    title: 'Line numbers',
    description: 'Numbers beside the lines.',
    words: ['line numbers', 'gutter', 'editor'],
    anchor: ['[data-setting="lineNumbers"]'],
  },
  {
    id: 'editor-languages',
    block: 'editor',
    title: 'Languages',
    description: 'Indentation and wrapping of one language, apart from the general values.',
    words: ['language', 'per language', 'override', 'python', 'go', 'editor'],
    anchor: ['#editor-languages', '[role="list"][aria-labelledby="editor-languages"]'],
  },
  {
    id: 'editor-add-language',
    block: 'editor',
    title: 'Add a language',
    description: 'A row of its own for one more language.',
    words: ['language', 'add', 'editor'],
    anchor: ['#editor-add-language'],
  },
  {
    id: 'editor-reset',
    block: 'editor',
    title: 'Reset editor settings',
    description: 'Every value of the editor back to its built-in one.',
    words: ['reset', 'defaults', 'editor'],
    anchor: ['[data-settings="editor"] > .kit-settings-actions'],
  },
  {
    id: 'project-profile',
    block: 'editor-projects',
    title: SETTINGS_TEXT.editorProjects.profile,
    description: 'Chosen in the indent indicator at a file of the project.',
    words: ['project', 'profile', 'indent indicator', 'editor'],
    anchor: ['[data-setting="project-profile"]'],
    feature: 'editorProfiles',
  },
  {
    id: 'editorconfig',
    block: 'editor-projects',
    title: SETTINGS_TEXT.editorProjects.editorconfig,
    description: 'A project’s own file decides how its files are indented.',
    words: ['editorconfig', 'project', 'indent', 'editor'],
    anchor: ['[data-setting="editorconfig"]'],
    feature: 'projectEditorSettings',
  },
  {
    id: 'shortcuts',
    block: 'shortcuts',
    title: 'Shortcuts',
    description: 'A key for every section, tool and command on this extension’s pages.',
    words: ['shortcut', 'shortcuts', 'keys', 'keyboard', 'hotkey', 'keybinding'],
    anchor: ['[data-settings="shortcuts"] > h2', '[data-shortcut]'],
  },
  {
    id: 'find-shortcut',
    block: 'shortcuts',
    title: 'Find a tool or section',
    description: 'The key that opens this search everywhere: ⌘K or Ctrl+K at first.',
    words: ['palette', 'search', 'find', 'command', 'keys'],
    anchor: ['[data-shortcut="find"]'],
  },
  {
    id: 'shortcuts-reset',
    block: 'shortcuts',
    title: 'Reset all shortcuts',
    description: 'Every key back to its default.',
    words: ['reset', 'defaults', 'shortcuts', 'keys'],
    anchor: ['[data-settings="shortcuts"] > .kit-settings-actions'],
  },
  {
    id: 'companion-connection',
    block: 'companion',
    title: SETTINGS_TEXT.companion.connection,
    description: 'Whether the companion on this computer is connected, and its version.',
    words: ['companion', 'connect', 'devtab', 'native', 'version', 'projects'],
    anchor: ['[data-setting="companion-connection"]'],
  },
  {
    id: 'companion-permission',
    block: 'companion',
    title: SETTINGS_TEXT.companion.permission,
    description: 'Whether Chrome lets this extension talk to the companion, and how to take it back.',
    words: ['permission', 'native messaging', 'companion', 'revoke', 'allow'],
    anchor: ['[data-setting="companion-permission"]'],
  },
  {
    id: 'open-files-tab',
    block: 'companion',
    title: SETTINGS_TEXT.companion.reuseTab,
    description: 'A file the companion sends opens in this tab, or in a new one.',
    words: ['open file', 'open with', 'tab', 'companion', 'when a file arrives'],
    anchor: ['[data-setting="open-files-tab"]'],
  },
  {
    id: 'open-files-forward',
    block: 'companion',
    title: SETTINGS_TEXT.companion.bringForward,
    description: 'The window comes to the front when a file arrives.',
    words: ['open file', 'window', 'focus', 'front', 'when a file arrives'],
    anchor: ['[data-setting="open-files-forward"]'],
  },
  {
    id: 'trusted-folders',
    block: 'companion',
    title: SETTINGS_TEXT.companion.folders,
    description: 'Folders whose projects are writable when added. Set in Terminal.',
    words: ['trusted', 'folders', 'trust', 'writable', 'companion', 'devtab trust'],
    anchor: ['[data-companion-line="folders"]', '[data-setting="companion-decides"]'],
  },
  {
    id: 'files-that-run',
    block: 'companion',
    title: SETTINGS_TEXT.companion.executes,
    description: 'Whether files such as ~/.zshrc open writable or read only. Set in Terminal.',
    words: ['executes', 'zshrc', 'dotfiles', 'read only', 'policy', 'companion'],
    anchor: ['[data-companion-line="executes"]', '[data-setting="companion-decides"]'],
  },
  {
    id: 'companion-deleting',
    block: 'companion',
    title: SETTINGS_TEXT.companion.deleting,
    description: 'What deleting a file from this page does.',
    words: ['delete', 'trash', 'remove', 'companion'],
    anchor: ['[data-companion-line="deleting"]', '[data-setting="companion-decides"]'],
  },
  {
    id: 'companion-environment',
    block: 'companion',
    title: SETTINGS_TEXT.companion.environment,
    description: 'The PATH git and its hooks run with when this page commits. Set in Terminal.',
    words: ['environment', 'path', 'hooks', 'git', 'commit', 'companion'],
    anchor: ['[data-companion-line="environment"]', '[data-setting="companion-decides"]'],
  },
  {
    id: 'companion-limits',
    block: 'companion',
    title: SETTINGS_TEXT.companion.limits,
    description: 'How large a file the companion opens, and how many files it keeps open.',
    words: ['limits', 'size', 'large file', 'companion'],
    anchor: ['[data-companion-line="limits"]', '[data-setting="companion-decides"]'],
  },
  {
    id: 'history-on',
    block: 'history',
    title: 'Keep a history of my tools',
    description: 'Tools keep what you did in them, so you can open it again.',
    words: ['history', 'keep', 'record', 'tools'],
    anchor: ['#settings-history-on', '[data-settings="history"]'],
    feature: 'history',
  },
  {
    id: 'history-retention',
    block: 'history',
    title: 'Keep entries for',
    description: 'Older entries are deleted by themselves.',
    words: ['history', 'retention', 'days', 'delete old'],
    anchor: ['#settings-history-retention', '[data-settings="history"]'],
    feature: 'history',
  },
  {
    id: 'history-budget',
    block: 'history',
    title: 'Use at most',
    description: 'How much space the history may take.',
    words: ['history', 'size', 'space', 'storage', 'budget'],
    anchor: ['#settings-history-budget', '[data-settings="history"]'],
    feature: 'history',
  },
  {
    id: 'history-tools',
    block: 'history',
    title: 'What each tool keeps',
    description: 'A switch for each tool’s history.',
    words: ['history', 'tool', 'per tool'],
    anchor: ['[data-history-owner]', '[data-settings="history"]'],
    feature: 'history',
  },
  {
    id: 'master-password',
    block: 'history',
    title: 'Master password',
    description: 'Lets tools that handle secrets keep them, encrypted on this device.',
    words: ['password', 'encrypt', 'lock', 'secrets', 'history'],
    anchor: ['.kit-history-vault', '[data-settings="history"]'],
    feature: 'history',
  },
  {
    id: 'history-delete',
    block: 'history',
    title: 'Delete everything',
    description: 'The whole history, at once, after asking.',
    words: ['delete', 'clear', 'wipe', 'history'],
    anchor: ['[data-settings="history"] > .kit-settings-actions', '[data-settings="history"]'],
    feature: 'history',
  },
  {
    id: 'your-data',
    block: 'your-data',
    title: SETTINGS_TEXT.blocks.yourData,
    description: 'What is stored in this browser, and what is never stored or sent.',
    words: ['privacy', 'data', 'stored', 'storage', 'sent', 'tracking'],
    anchor: ['[data-setting="your-data"]'],
  },
  {
    id: 'licence',
    block: 'pro',
    title: 'Licence key',
    description: 'The licence in this browser: activate, check, deactivate.',
    words: ['licence', 'license', 'key', 'pro', 'activate', 'subscription'],
    anchor: ['[data-setting="licence-key"]', '[data-setting="licence-state"]', '[data-setting="licence-deactivate"]'],
  },
  {
    id: 'plans',
    block: 'pro',
    title: 'Pro plans',
    description: 'The plans and their prices.',
    words: ['plans', 'price', 'pro', 'buy', 'upgrade', 'subscription'],
    anchor: ['[data-plans]', '.kit-plans', '[data-settings="pro"]'],
  },
];

/** Every setting, in the order of the tabs and their blocks: the start page's parts from the parts given. */
export const settingEntries = (parts: readonly StartPart[] = START_PARTS): readonly SettingEntry[] => {
  const all = [...BEFORE_PARTS, ...parts.map(part), ...AFTER_PARTS];
  const order = new Map<string, number>(SETTINGS_BLOCKS.map((b, i) => [b.id, i]));
  return all
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => order.get(a.entry.block)! - order.get(b.entry.block)! || a.index - b.index)
    .map(({ entry }) => entry);
};

export const blockOf = (id: SettingsBlockId): SettingsBlockDefinition => SETTINGS_BLOCKS.find(b => b.id === id)!;

export const areaOf = (entry: SettingEntry): SettingsAreaId => blockOf(entry.block).area;

export const areaTitle = (area: SettingsAreaId): string => SETTINGS_TEXT.areas[area];

/** What the page has, and what the edition in force includes (absent where it is not known: the start page). */
export interface SettingsContext {
  has: Readonly<Record<SettingsNeed, boolean>>;
  features?: Readonly<Record<SettingsFeature, boolean>>;
  /**
   * The features whose block is drawn, with its Pro notice, where the edition lacks them (a block's `hiddenWithout`
   * notwithstanding): what the build's variant of seam `ProNotice` says for the block's place (src/proNotice).
   */
  noticed?: Readonly<Partial<Record<SettingsFeature, boolean>>>;
}

/** Whether the block exists here at all (its settings are found) — `needs`. */
export const blockExists = (block: SettingsBlockDefinition, context: SettingsContext): boolean =>
  block.needs === undefined || context.has[block.needs];

/** Whether the block is drawn: it exists and the edition has what it is not drawn without. */
export const blockDrawn = (block: SettingsBlockDefinition, context: SettingsContext): boolean =>
  blockExists(block, context) &&
  (block.hiddenWithout === undefined ||
    context.features?.[block.hiddenWithout] !== false ||
    context.noticed?.[block.hiddenWithout] === true);

/** The tabs this page shows, in order: those with a block drawn. */
export const areasShown = (context: SettingsContext): SettingsAreaId[] =>
  SETTINGS_AREAS.filter(area => SETTINGS_BLOCKS.some(b => b.area === area && blockDrawn(b, context)));

/** The settings that exist here (found by the search and the finder): their blocks exist. */
export const entriesHere = (context: SettingsContext, parts?: readonly StartPart[]): SettingEntry[] =>
  settingEntries(parts).filter(e => blockExists(blockOf(e.block), context));

/** Whether the edition in force lacks the setting's feature (then it is found with the quiet note). */
export const excludedHere = (entry: SettingEntry, context: SettingsContext): boolean =>
  entry.feature !== undefined && context.features?.[entry.feature] === false;

const PART = /^[a-z][a-z0-9-]*$/;

/** Whether a word of an address can be an area or a setting's id. */
export const isSettingsWord = (word: string | undefined): word is string => !!word && PART.test(word);

/** A tab's address, or a setting's: the page opens its tab, scrolls to it and marks it. */
export const settingsHash = (area?: string, setting?: string): string =>
  area ? `#/settings/${area}${setting ? `/${setting}` : ''}` : '#/settings';

export const entryHash = (entry: SettingEntry): string => settingsHash(areaOf(entry), entry.id);

/** The prefix of a setting's place among the finder's places (`settings/<id>`). */
export const SETTING_PLACE = 'settings/';

/**
 * The settings as places of the finder (seam `PlaceMatcher` ranks them with the sections and tools): found by title
 * and words — and, for the page's own search (`describe`), by their description too. A setting the edition lacks
 * carries the quiet note.
 */
export const settingPlaces = (
  context: SettingsContext,
  options: { describe?: boolean; parts?: readonly StartPart[] } = {},
): Destination[] =>
  entriesHere(context, options.parts).map(entry => ({
    id: `${SETTING_PLACE}${entry.id}`,
    kind: 'setting',
    title: entry.title,
    keywords: options.describe ? [...entry.words, entry.description] : entry.words,
    hash: entryHash(entry),
    area: areaTitle(areaOf(entry)),
    ...(excludedHere(entry, context) && { note: PRO_MARK }),
  }));
