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
 * the label the page already shows for the setting (a test holds them together). Titles and descriptions are words of
 * the catalogue `settings` (`entries`, or the label's own message), read in the page's language at each read; the
 * words an entry is found by stay English (search terms, not shown).
 */
import { SETTINGS_TEXT } from './settingsText';
import { PROJECT_FOLDER_VIEWS } from '../../projects/projectFolderView';
import { proMark } from '../../proNotice/features';
import { START_PARTS } from '../../start/parts/index';
import { ONBOARDING_TEXT } from '../onboarding/text';
import { PROFILES_TEXT } from '../profiles/text';
import type { Destination } from '../../shared/destinations';
import type { StartPart } from '../../start/part';

export type SettingsAreaId = keyof typeof SETTINGS_TEXT.areas;

/**
 * The tabs, in their order (a documented default: what a person changes most often first). `plan` is not one of them
 * (pro-page, the owner: «чтобы он не жил под роутом табов а был отдельной страницей у сеттингов»): the licence and the
 * plans are the Pro page (app/sections/ProPage.tsx). Its block and settings stay listed below, so the search and the
 * finder still find them; their addresses (`#/settings/plan/<id>`) lead to the Pro page (app/route.ts).
 */
export const SETTINGS_AREAS: readonly SettingsAreaId[] = [
  'general',
  'start',
  'appearance',
  'editor',
  'shortcuts',
  'projects',
  'terminal',
  'history',
  'about',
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
  { id: 'language', area: 'general' },
  { id: 'new-tab', area: 'general', needs: 'newTab' },
  { id: 'tools', area: 'general', hiddenWithout: 'automaticCopying' },
  { id: 'start-rows', area: 'start' },
  { id: 'start-options', area: 'start' },
  { id: 'theme', area: 'appearance' },
  { id: 'fonts', area: 'appearance' },
  { id: 'layout', area: 'appearance', needs: 'shell' },
  { id: 'toolbar', area: 'appearance', needs: 'shell' },
  { id: 'editor', area: 'editor', needs: 'editor' },
  { id: 'editor-projects', area: 'editor', needs: 'editor' },
  { id: 'shortcuts', area: 'shortcuts', needs: 'shortcuts' },
  { id: 'tool-palette', area: 'shortcuts', needs: 'shell' },
  { id: 'companion', area: 'projects' },
  // A project's tab group (project-tab-group, D98): after the companion, on every page of Settings.
  { id: 'project-tab-groups', area: 'projects' },
  // Saving the tab the toolbar menu was opened on (project-add-open-tab, D98): after the tab groups.
  { id: 'project-open-tabs', area: 'projects' },
  // What every project does that does not say otherwise (project-settings, D99): after the open tabs.
  { id: 'project-defaults', area: 'projects' },
  // Settings → Terminal (app/settings/terminal/): a block of the tab is a line here and its part in the tab's chunk.
  { id: 'terminal-access', area: 'terminal' },
  { id: 'terminal-mouse', area: 'terminal' },
  { id: 'terminal-links', area: 'terminal' },
  { id: 'terminal-keys', area: 'terminal' },
  { id: 'terminal-display', area: 'terminal' },
  { id: 'terminal-tabs', area: 'terminal' },
  { id: 'terminal-attention', area: 'terminal' },
  { id: 'history', area: 'history' },
  { id: 'your-data', area: 'history' },
  // The product: its version and its links (the site, the source, what is new, a problem, the store) — the last tab.
  { id: 'about', area: 'about' },
  // Not drawn in Settings: the area is no tab, the address leads to the Pro page (the search still finds it).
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

/** A start page's part as an entry: its title and description read from its definition at each read. */
const part = (p: StartPart): SettingEntry =>
  Object.defineProperties(
    {
      id: `start-${p.id.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`,
      block: p.kind === 'row' ? 'start-rows' : 'start-options',
      words: ['start page', p.kind === 'row' ? 'row' : 'field', ...(p.prompt ? ['permission'] : [])],
      anchor: [`[data-part="${p.id}"]`],
    } as Omit<SettingEntry, 'title' | 'description'> as SettingEntry,
    {
      title: { get: () => p.title, enumerable: true },
      description: { get: () => p.description, enumerable: true },
    },
  );

/** An entry as the list writes it: its title and description are words of the catalogue `settings`. */
type EntryDefinition = Omit<SettingEntry, 'title' | 'description'>;

/** The catalogue's words of an entry: its description, and its title unless the page's own words name it. */
const ENTRY_TEXT = SETTINGS_TEXT.entries as unknown as Readonly<
  Record<string, { readonly title?: string; readonly description: string }>
>;

/**
 * Titles that are a label the page already shows from the settings' own words: read from there, so the title and the
 * label cannot drift apart. Every other entry has its title in the catalogue's `entries`.
 */
const SHOWN_TITLES: Readonly<Record<string, () => string>> = {
  language: () => SETTINGS_TEXT.language.label,
  'new-tab': () => SETTINGS_TEXT.newTab.label,
  'auto-copy': () => SETTINGS_TEXT.tools.autoCopy,
  'start-order': () => SETTINGS_TEXT.startPage.resetOrder,
  sidebar: () => SETTINGS_TEXT.sidebar.label,
  breadcrumb: () => SETTINGS_TEXT.toolbar.breadcrumb,
  'code-font': () => SETTINGS_TEXT.fonts.codeFont,
  ligatures: () => SETTINGS_TEXT.fonts.ligatures,
  'interface-text-size': () => SETTINGS_TEXT.fonts.uiScale,
  'palette-escape': () => SETTINGS_TEXT.toolPalette.escape,
  'palette-copy': () => SETTINGS_TEXT.toolPalette.copy,
  'project-profile': () => SETTINGS_TEXT.editorProjects.profile,
  editorconfig: () => SETTINGS_TEXT.editorProjects.editorconfig,
  'code-navigation': () => SETTINGS_TEXT.editorProjects.navigation,
  'code-completion': () => SETTINGS_TEXT.editorCompletion.label,
  shortcuts: () => SETTINGS_TEXT.shortcuts.title,
  'shortcuts-reset': () => SETTINGS_TEXT.shortcuts.resetAll,
  'companion-connection': () => SETTINGS_TEXT.companion.connection,
  'companion-permission': () => SETTINGS_TEXT.companion.permission,
  'companion-profile': () => PROFILES_TEXT.own.name,
  'companion-profiles': () => SETTINGS_TEXT.companion.profileOthers,
  'open-files-in': () => SETTINGS_TEXT.companion.openIn,
  'open-files-forward': () => SETTINGS_TEXT.companion.bringForward,
  'trusted-folders': () => SETTINGS_TEXT.companion.folders,
  'files-that-run': () => SETTINGS_TEXT.companion.executes,
  'companion-deleting': () => SETTINGS_TEXT.companion.deleting,
  'companion-history': () => SETTINGS_TEXT.companion.history,
  'companion-environment': () => SETTINGS_TEXT.companion.environment,
  'companion-limits': () => SETTINGS_TEXT.companion.limits,
  'companion-updates': () => SETTINGS_TEXT.companion.updatesTitle,
  'companion-diagnostics': () => SETTINGS_TEXT.companion.diagnosticsSend,
  'companion-browser-log': () => SETTINGS_TEXT.companion.browserLog,
  'scratches-sync': () => SETTINGS_TEXT.companion.scratchesTitle,
  'project-tab-group': () => SETTINGS_TEXT.projectTabGroup.keep,
  'project-tab-group-fold': () => SETTINGS_TEXT.projectTabGroup.fold,
  'project-open-tab-save': () => SETTINGS_TEXT.projectOpenTab.save,
  'project-reopen': () => SETTINGS_TEXT.projectDefaults.reopen,
  'project-link-place': () => SETTINGS_TEXT.projectDefaults.links,
  'project-own-window': () => SETTINGS_TEXT.projectDefaults.ownWindow,
  'project-folder-view': () => SETTINGS_TEXT.projectDefaults.folders,
  'project-folder-memory': () => SETTINGS_TEXT.projectDefaults.memory,
  'project-ask-at': () => SETTINGS_TEXT.projectDefaults.askAt,
  'project-defaults-reset': () => SETTINGS_TEXT.projectDefaults.reset,
  'terminal-access': () => SETTINGS_TEXT.terminal.blocks.access,
  'terminal-right-button': () => SETTINGS_TEXT.terminal.mouse.rightButton,
  'terminal-clipboard': () => SETTINGS_TEXT.terminal.mouse.clipboard,
  'terminal-address-opens-in': () => SETTINGS_TEXT.terminal.links.addressOpensIn,
  'terminal-path-click': () => SETTINGS_TEXT.terminal.links.pathClick,
  'terminal-links-in-text': () => SETTINGS_TEXT.terminal.links.linksInText,
  'terminal-option-meta': () => SETTINGS_TEXT.terminal.keys.optionKey,
  'terminal-shortcuts': () => SETTINGS_TEXT.terminal.keys.shortcuts,
  'terminal-font-size': () => SETTINGS_TEXT.terminal.display.fontSize,
  'terminal-min-contrast': () => SETTINGS_TEXT.terminal.display.minimumContrast,
  'terminal-bold-bright': () => SETTINGS_TEXT.terminal.display.boldBright,
  'terminal-toolbar': () => SETTINGS_TEXT.terminal.display.showToolbar,
  'terminal-when-closed': () => SETTINGS_TEXT.terminal.tabs.whenClosed,
  'terminal-lost-after': () => SETTINGS_TEXT.terminal.tabs.lostAfter,
  'terminal-confirm-close': () => SETTINGS_TEXT.terminal.tabs.confirmClose,
  'terminal-attention-when': () => SETTINGS_TEXT.terminal.attention.when,
  'terminal-attention-marks': () => SETTINGS_TEXT.terminal.attention.marks,
  'terminal-attention-title': () => SETTINGS_TEXT.terminal.attention.tabTitle,
  'terminal-attention-badge': () => SETTINGS_TEXT.terminal.attention.badge,
  'terminal-attention-toast': () => SETTINGS_TEXT.terminal.attention.toast,
  'terminal-attention-chrome': () => SETTINGS_TEXT.terminal.attention.chrome,
  'terminal-attention-companion': () => SETTINGS_TEXT.terminal.attention.companion,
  'terminal-attention-text': () => SETTINGS_TEXT.terminal.attention.text,
  'terminal-attention-sound': () => SETTINGS_TEXT.terminal.attention.sound,
  'terminal-shell-marks': () => SETTINGS_TEXT.terminal.shellMarks.title,
  'history-on': () => SETTINGS_TEXT.history.on,
  'history-retention': () => SETTINGS_TEXT.history.retention,
  'history-budget': () => SETTINGS_TEXT.history.budget,
  'history-tools': () => SETTINGS_TEXT.history.toolsTitle,
  'your-data': () => SETTINGS_TEXT.blocks.yourData,
  'about-version': () => SETTINGS_TEXT.about.version,
  'about-links': () => SETTINGS_TEXT.blocks.about,
  'about-introductions': () => ONBOARDING_TEXT.introductions,
};

/** An entry whose title and description are read in the page's language at each read (never copied once). */
const said = (definition: EntryDefinition): SettingEntry =>
  Object.defineProperties({ ...definition } as SettingEntry, {
    title: { get: SHOWN_TITLES[definition.id] ?? (() => ENTRY_TEXT[definition.id]!.title!), enumerable: true },
    description: { get: () => ENTRY_TEXT[definition.id]!.description, enumerable: true },
  });

const BEFORE_PARTS: readonly SettingEntry[] = (
  [
    {
      id: 'language',
      block: 'language',
      words: ['language', 'locale', 'translation', 'english', 'browser'],
      anchor: ['[data-setting="language"]'],
    },
    {
      id: 'new-tab',
      block: 'new-tab',
      words: ['new tab', 'open', 'start page', 'last opened', 'home'],
      anchor: ['[data-setting="new-tab"]'],
    },
    {
      id: 'auto-copy',
      block: 'tools',
      words: ['copy', 'clipboard', 'generate', 'automatic', 'tools'],
      anchor: ['[data-settings="tools"]'],
      feature: 'automaticCopying',
    },
  ] satisfies readonly EntryDefinition[]
).map(said);

const AFTER_PARTS: readonly SettingEntry[] = (
  [
    {
      id: 'start-order',
      block: 'start-rows',
      words: ['order', 'rows', 'move', 'start page'],
      anchor: ['[data-setting="start-order"]'],
    },
    {
      id: 'theme-mode',
      block: 'theme',
      words: ['theme', 'dark', 'light', 'system', 'colours', 'colors', 'mode'],
      anchor: ['[data-setting="theme-mode"]'],
    },
    {
      id: 'light-theme',
      block: 'theme',
      words: ['theme', 'light', 'colours', 'colors'],
      anchor: ['#theme-light'],
    },
    {
      id: 'dark-theme',
      block: 'theme',
      words: ['theme', 'dark', 'colours', 'colors', 'night'],
      anchor: ['#theme-dark'],
    },
    {
      id: 'code-font',
      block: 'fonts',
      words: ['font', 'typeface', 'family', 'monospace', 'code', 'editor', 'terminal', 'jetbrains', 'fira', 'cascadia'],
      anchor: ['[data-setting="code-font"]'],
    },
    {
      id: 'ligatures',
      block: 'fonts',
      words: ['ligatures', 'font', 'arrows', 'code'],
      anchor: ['[data-setting="ligatures"]'],
    },
    {
      id: 'interface-text-size',
      block: 'fonts',
      words: ['text size', 'font size', 'zoom', 'scale', 'bigger', 'smaller', 'interface', 'accessibility'],
      anchor: ['[data-setting="interface-text-size"]'],
    },
    {
      id: 'sidebar',
      block: 'layout',
      words: ['sidebar', 'side bar', 'collapse', 'expand', 'navigation', 'sections', 'panel', 'icons'],
      anchor: ['[data-setting="sidebar"]'],
    },
    {
      id: 'breadcrumb',
      block: 'toolbar',
      words: ['breadcrumb', 'toolbar', 'path', 'title'],
      anchor: ['[data-setting="breadcrumb"]'],
    },
    {
      id: 'code-completion',
      block: 'editor',
      words: [
        'completion',
        'autocomplete',
        'suggestions',
        'intellisense',
        'keywords',
        'words',
        'names',
        'paths',
        'editor',
      ],
      anchor: ['[data-setting="code-completion"]'],
    },
    {
      id: 'editor-profiles',
      block: 'editor',
      words: ['profile', 'profiles', 'import', 'export', 'editor'],
      anchor: ['[data-editor-profiles]'],
      feature: 'editorProfiles',
    },
    {
      id: 'indent-style',
      block: 'editor',
      words: ['indent', 'indentation', 'tabs', 'spaces', 'editor'],
      anchor: ['[data-setting="indentStyle"]'],
    },
    {
      id: 'indent-size',
      block: 'editor',
      words: ['indent', 'tab width', 'tab size', 'editor'],
      anchor: ['[data-setting="indentSize"]'],
    },
    {
      id: 'font-size',
      block: 'editor',
      words: ['font', 'size', 'text size', 'zoom', 'editor'],
      anchor: ['[data-setting="fontSize"]'],
    },
    {
      id: 'detect-indent',
      block: 'editor',
      words: ['indent', 'detect', 'auto', 'editor'],
      anchor: ['[data-setting="detectIndent"]'],
    },
    {
      id: 'soft-wrap',
      block: 'editor',
      words: ['wrap', 'soft wrap', 'word wrap', 'long lines', 'editor'],
      anchor: ['[data-setting="softWrap"]'],
    },
    {
      id: 'whitespace',
      block: 'editor',
      words: ['whitespace', 'invisible', 'spaces', 'tabs', 'editor'],
      anchor: ['[data-setting="whitespace"]'],
    },
    {
      id: 'indent-guides',
      block: 'editor',
      words: ['indent', 'guides', 'lines', 'editor'],
      anchor: ['[data-setting="indentGuides"]'],
    },
    {
      id: 'line-numbers',
      block: 'editor',
      words: ['line numbers', 'gutter', 'editor'],
      anchor: ['[data-setting="lineNumbers"]'],
    },
    {
      id: 'editor-languages',
      block: 'editor',
      words: ['language', 'per language', 'override', 'python', 'go', 'editor'],
      anchor: ['#editor-languages', '[role="list"][aria-labelledby="editor-languages"]'],
    },
    {
      id: 'editor-add-language',
      block: 'editor',
      words: ['language', 'add', 'editor'],
      anchor: ['#editor-add-language'],
    },
    {
      id: 'editor-reset',
      block: 'editor',
      words: ['reset', 'defaults', 'editor'],
      anchor: ['[data-settings="editor"] > .kit-settings-actions'],
    },
    {
      id: 'project-profile',
      block: 'editor-projects',
      words: ['project', 'profile', 'indent indicator', 'editor'],
      anchor: ['[data-setting="project-profile"]'],
      feature: 'editorProfiles',
    },
    {
      id: 'editorconfig',
      block: 'editor-projects',
      words: ['editorconfig', 'project', 'indent', 'editor'],
      anchor: ['[data-setting="editorconfig"]'],
      feature: 'projectEditorSettings',
    },
    {
      id: 'code-navigation',
      block: 'editor-projects',
      words: ['navigation', 'go to declaration', 'definition', 'jump', 'symbols', 'index', 'cmd click', 'editor'],
      anchor: ['[data-setting="code-navigation"]'],
    },
    {
      id: 'shortcuts',
      block: 'shortcuts',
      words: ['shortcut', 'shortcuts', 'keys', 'keyboard', 'hotkey', 'keybinding'],
      anchor: ['[data-settings="shortcuts"] > h2', '[data-shortcut]'],
    },
    {
      id: 'find-shortcut',
      block: 'shortcuts',
      words: ['palette', 'search', 'find', 'command', 'keys'],
      anchor: ['[data-shortcut="find"]'],
    },
    {
      id: 'shortcuts-reset',
      block: 'shortcuts',
      words: ['reset', 'defaults', 'shortcuts', 'keys'],
      anchor: ['[data-settings="shortcuts"] > .kit-settings-actions'],
    },
    {
      id: 'palette-escape',
      block: 'tool-palette',
      words: ['tools in a modal', 'escape', 'esc', 'close', 'back', 'double shift', 'palette'],
      anchor: ['[data-setting="palette-escape"]'],
    },
    {
      id: 'palette-copy',
      block: 'tool-palette',
      words: ['tools in a modal', 'copy', 'close', 'clipboard', 'double shift', 'palette'],
      anchor: ['[data-setting="palette-copy"]'],
    },
    {
      id: 'companion-connection',
      block: 'companion',
      words: ['companion', 'connect', 'devtab', 'native', 'version', 'projects'],
      anchor: ['[data-setting="companion-connection"]'],
    },
    {
      id: 'companion-permission',
      block: 'companion',
      words: ['permission', 'native messaging', 'companion', 'revoke', 'allow'],
      anchor: ['[data-setting="companion-permission"]'],
    },
    {
      id: 'companion-profile',
      block: 'companion',
      words: ['profile', 'browser profile', 'browser', 'name', 'rename', 'companion', 'devtab profile'],
      anchor: ['[data-setting="companion-profile"]'],
    },
    {
      // Drawn once a companion that keeps projects by profile is connected; its place in the tab until then.
      id: 'companion-profiles',
      block: 'companion',
      words: ['profiles', 'other profiles', 'other browsers', 'browser profile', 'companion', 'devtab profile list'],
      anchor: ['[data-setting="companion-profiles"]', '[data-setting="companion-profile"]'],
    },
    {
      id: 'open-files-in',
      block: 'companion',
      words: ['open file', 'open with', 'scratch', 'tab', 'new tab', 'last active', 'companion', 'when a file arrives'],
      anchor: ['[data-setting="open-files-in"]'],
    },
    {
      id: 'open-files-forward',
      block: 'companion',
      words: ['open file', 'window', 'focus', 'front', 'when a file arrives'],
      anchor: ['[data-setting="open-files-forward"]'],
    },
    {
      id: 'companion-diagnostics',
      block: 'companion',
      words: ['diagnostics', 'log', 'logs', 'errors', 'debug', 'send', 'companion'],
      anchor: ['[data-setting="companion-diagnostics"]'],
    },
    {
      id: 'scratches-sync',
      block: 'companion',
      words: ['scratch', 'scratches', 'storage', 'disk', 'sync', 'chrome sync', 'keep', 'where'],
      anchor: ['[data-setting="scratches-sync"]'],
    },
    {
      id: 'trusted-folders',
      block: 'companion',
      words: ['trusted', 'folders', 'trust', 'writable', 'companion', 'devtab trust'],
      anchor: ['[data-companion-line="folders"]', '[data-setting="companion-decides"]'],
    },
    {
      id: 'files-that-run',
      block: 'companion',
      words: ['executes', 'zshrc', 'dotfiles', 'read only', 'policy', 'companion'],
      anchor: ['[data-companion-line="executes"]', '[data-setting="companion-decides"]'],
    },
    {
      id: 'companion-deleting',
      block: 'companion',
      words: ['delete', 'trash', 'remove', 'companion'],
      anchor: ['[data-companion-line="deleting"]', '[data-setting="companion-decides"]'],
    },
    {
      id: 'companion-history',
      block: 'companion',
      words: ['history', 'local history', 'keep', 'days', 'retention', 'size', 'companion', 'devtab history'],
      anchor: ['[data-companion-line="history"]', '[data-setting="companion-decides"]'],
    },
    {
      id: 'companion-environment',
      block: 'companion',
      words: ['environment', 'path', 'hooks', 'git', 'commit', 'companion'],
      anchor: ['[data-companion-line="environment"]', '[data-setting="companion-decides"]'],
    },
    {
      id: 'companion-browser-log',
      block: 'companion',
      words: ['diagnostics', 'log', 'logs', 'browser', 'devtab log', 'companion'],
      anchor: ['[data-companion-line="browserLog"]', '[data-setting="companion-decides"]'],
    },
    {
      id: 'companion-limits',
      block: 'companion',
      words: ['limits', 'size', 'large file', 'companion'],
      anchor: ['[data-companion-line="limits"]', '[data-setting="companion-decides"]'],
    },
    {
      id: 'companion-updates',
      block: 'companion',
      words: ['update', 'updates', 'upgrade', 'new version', 'restart', 'channel', 'beta', 'companion'],
      // The state and its buttons, and the three lines of how it updates; not connected, the connection stands in.
      anchor: [
        '[data-setting="companion-updates"]',
        '[data-settings="updates"] [data-companion-line]',
        '[data-setting="companion-connection"]',
      ],
    },
    // ---- Projects & Companion → Tab groups (project-tab-group) -----------------------------------------------------
    {
      id: 'project-tab-group',
      block: 'project-tab-groups',
      words: [
        'tab group',
        'tab groups',
        'group',
        'groups',
        'chrome',
        'colour',
        'color',
        'project',
        'tabs',
        'permission',
      ],
      anchor: ['[data-setting="project-tab-group"]'],
    },
    {
      id: 'project-tab-group-fold',
      block: 'project-tab-groups',
      words: ['fold', 'collapse', 'tab group', 'focus', 'project', 'switch'],
      anchor: ['[data-setting="project-tab-group-fold"]'],
    },
    // ---- Projects & Companion → Open tabs (project-add-open-tab) ---------------------------------------------------
    {
      id: 'project-open-tab-save',
      block: 'project-open-tabs',
      words: [
        'save',
        'tab',
        'tabs',
        'open tab',
        'link',
        'links',
        'toolbar',
        'menu',
        'project',
        'permission',
        'activetab',
      ],
      anchor: ['[data-setting="project-open-tab-save"]'],
    },
    // ---- Projects & Companion → Project defaults (project-settings) ----------------------------------------------
    {
      id: 'project-reopen',
      block: 'project-defaults',
      words: ['reopen', 'project', 'links', 'tabs', 'restore', 'default'],
      anchor: ['[data-setting="project-reopen"]'],
    },
    {
      id: 'project-link-place',
      block: 'project-defaults',
      words: ['links', 'link', 'tab', 'end', 'tab strip', 'next to', 'project', 'default'],
      anchor: ['[data-setting="project-link-place"]'],
    },
    {
      id: 'project-own-window',
      block: 'project-defaults',
      words: ['window', 'own window', 'project', 'switch', 'default'],
      anchor: ['[data-setting="project-own-window"]'],
    },
    {
      // In the catalogue always; drawn and found once two views of a project's folders are built
      // (project-folders-tree).
      id: 'project-folder-view',
      block: 'project-defaults',
      words: ['folders', 'tree', 'one folder', 'view', 'project', 'default'],
      anchor: ['[data-setting="project-folder-view"]'],
    },
    {
      id: 'project-folder-memory',
      block: 'project-defaults',
      words: ['memory', 'shared', 'own', 'folder', 'open file', 'terminal', 'project', 'default'],
      anchor: ['[data-setting="project-folder-memory"]'],
    },
    {
      id: 'project-ask-at',
      block: 'project-defaults',
      words: ['ask', 'tabs at once', 'open all', 'reopen', 'many tabs', 'threshold', 'project'],
      anchor: ['[data-setting="project-ask-at"]'],
    },
    {
      id: 'project-defaults-reset',
      block: 'project-defaults',
      words: ['reset', 'defaults', 'project', 'built in'],
      anchor: ['[data-project-defaults-footer]'],
    },
    // ---- Settings → Terminal --------------------------------------------------------------------------------------
    {
      id: 'terminal-access',
      block: 'terminal-access',
      words: ['terminal', 'allow', 'watch', 'off', 'security', 'shell', 'devtab terminal'],
      anchor: ['[data-setting="terminal-access"]'],
    },
    {
      id: 'terminal-right-button',
      block: 'terminal-mouse',
      words: ['right click', 'right button', 'context menu', 'copy', 'paste', 'mouse'],
      anchor: ['[data-setting="terminal-right-button"]'],
    },
    {
      id: 'terminal-clipboard',
      block: 'terminal-mouse',
      words: ['clipboard', 'paste', 'permission', 'blocked', 'allow'],
      anchor: ['[data-setting="terminal-clipboard"]'],
    },
    {
      id: 'terminal-after-copy',
      block: 'terminal-mouse',
      words: ['copy', 'selection', 'clear', 'keep', 'cmd c'],
      anchor: ['[data-setting="terminal-after-copy"]'],
    },
    // Step 21: links in the output.
    {
      id: 'terminal-address-opens-in',
      block: 'terminal-links',
      words: ['link', 'url', 'address', 'web', 'browser', 'default browser', 'chrome', 'tab', 'open'],
      anchor: ['[data-setting="terminal-address-opens-in"]'],
    },
    {
      id: 'terminal-path-click',
      block: 'terminal-links',
      words: [
        'link',
        'path',
        'file',
        'click',
        'cmd click',
        'ctrl click',
        'finder',
        'file explorer',
        'file manager',
        'editor',
        'default app',
        'system program',
        'open with',
      ],
      anchor: ['[data-setting="terminal-path-click"]'],
    },
    {
      id: 'terminal-links-in-text',
      block: 'terminal-links',
      words: ['links', 'urls', 'addresses', 'hyperlinks', 'detect'],
      anchor: ['[data-setting="terminal-links-in-text"]'],
    },
    {
      id: 'terminal-option-meta',
      block: 'terminal-keys',
      words: ['option', 'alt', 'meta', 'keyboard', 'mac'],
      anchor: ['[data-setting="terminal-option-meta"]'],
    },
    {
      id: 'terminal-shortcuts',
      block: 'terminal-keys',
      words: ['shortcuts', 'prefix', 'keys', 'tabs', 'split'],
      anchor: ['[data-setting="terminal-shortcuts"]'],
    },
    {
      id: 'terminal-font-size',
      block: 'terminal-display',
      words: ['font', 'size', 'zoom', 'text'],
      anchor: ['[data-setting="terminal-font-size"]'],
    },
    {
      id: 'terminal-min-contrast',
      block: 'terminal-display',
      words: ['contrast', 'colors', 'colours', 'readable', 'accessibility', 'theme'],
      anchor: ['[data-setting="terminal-min-contrast"]'],
    },
    {
      id: 'terminal-bold-bright',
      block: 'terminal-display',
      words: ['bold', 'bright', 'colors', 'colours'],
      anchor: ['[data-setting="terminal-bold-bright"]'],
    },
    // The terminal's help: its toolbar at the right of the tab strip.
    {
      id: 'terminal-toolbar',
      block: 'terminal-display',
      words: ['toolbar', 'buttons', 'help', 'menu', 'actions', 'hide', 'show', 'strip'],
      anchor: ['[data-setting="terminal-toolbar"]'],
    },
    {
      id: 'terminal-when-closed',
      block: 'terminal-tabs',
      words: ['close', 'closed', 'keep', 'end', 'session', 'tmux', 'detach', 'reopen', 'restore'],
      anchor: ['[data-setting="terminal-when-closed"]'],
    },
    // Step 23: the companion's time limit for sessions without a view.
    {
      id: 'terminal-lost-after',
      block: 'terminal-tabs',
      words: ['session', 'without', 'view', 'lost', 'end', 'after', 'hours', 'time', 'limit', 'never', 'sessions'],
      anchor: ['[data-setting="terminal-lost-after"]'],
    },
    {
      id: 'terminal-confirm-close',
      block: 'terminal-tabs',
      words: ['close', 'end', 'ask', 'running', 'quit', 'tab'],
      anchor: ['[data-setting="terminal-confirm-close"]'],
    },
    {
      id: 'terminal-attention-when',
      block: 'terminal-attention',
      words: ['notifications', 'notify', 'attention', 'finished', 'long command', 'waiting', 'agent'],
      anchor: ['[data-setting="terminal-attention-when"]'],
    },
    {
      id: 'terminal-attention-marks',
      block: 'terminal-attention',
      words: ['notifications', 'mark', 'dot', 'tab', 'pane', 'attention'],
      anchor: ['[data-setting="terminal-attention-marks"]'],
    },
    {
      id: 'terminal-attention-title',
      block: 'terminal-attention',
      words: ['notifications', 'count', 'title', 'browser tab', 'unread'],
      anchor: ['[data-setting="terminal-attention-title"]'],
    },
    {
      id: 'terminal-attention-badge',
      block: 'terminal-attention',
      words: ['notifications', 'count', 'badge', 'toolbar', 'button', 'icon'],
      anchor: ['[data-setting="terminal-attention-badge"]'],
    },
    {
      id: 'terminal-attention-toast',
      block: 'terminal-attention',
      words: ['notifications', 'toast', 'popup', 'pages', 'corner'],
      anchor: ['[data-setting="terminal-attention-toast"]'],
    },
    {
      id: 'terminal-attention-chrome',
      block: 'terminal-attention',
      words: ['notifications', 'system', 'chrome', 'permission', 'desktop', 'allow', 'blocked'],
      anchor: ['[data-setting="terminal-attention-chrome"]'],
    },
    {
      id: 'terminal-attention-companion',
      block: 'terminal-attention',
      words: ['notifications', 'system', 'companion', 'menu bar', 'desktop'],
      anchor: ['[data-setting="terminal-attention-companion"]'],
    },
    {
      id: 'terminal-attention-text',
      block: 'terminal-attention',
      words: ['notifications', 'message', 'privacy', 'text', 'system'],
      anchor: ['[data-setting="terminal-attention-text"]'],
    },
    {
      id: 'terminal-attention-sound',
      block: 'terminal-attention',
      words: ['notifications', 'sound', 'beep', 'bell', 'audio'],
      anchor: ['[data-setting="terminal-attention-sound"]'],
    },
    {
      id: 'terminal-shell-marks',
      block: 'terminal-attention',
      words: ['shell integration', 'osc 133', 'prompt', 'command finished', 'zsh', 'bash', 'fish', 'powershell'],
      anchor: ['[data-setting="terminal-shell-marks"]'],
    },
    // ---- end of Settings → Terminal -------------------------------------------------------------------------------
    {
      id: 'history-on',
      block: 'history',
      words: ['history', 'keep', 'record', 'tools'],
      anchor: ['#settings-history-on', '[data-settings="history"]'],
      feature: 'history',
    },
    {
      id: 'history-retention',
      block: 'history',
      words: ['history', 'retention', 'days', 'delete old'],
      anchor: ['#settings-history-retention', '[data-settings="history"]'],
      feature: 'history',
    },
    {
      id: 'history-budget',
      block: 'history',
      words: ['history', 'size', 'space', 'storage', 'budget'],
      anchor: ['#settings-history-budget', '[data-settings="history"]'],
      feature: 'history',
    },
    {
      id: 'history-tools',
      block: 'history',
      words: ['history', 'tool', 'per tool'],
      anchor: ['[data-history-owner]', '[data-settings="history"]'],
      feature: 'history',
    },
    {
      id: 'master-password',
      block: 'history',
      words: ['password', 'encrypt', 'lock', 'secrets', 'history'],
      anchor: ['.kit-history-vault', '[data-settings="history"]'],
      feature: 'history',
    },
    {
      id: 'history-delete',
      block: 'history',
      words: ['delete', 'clear', 'wipe', 'history'],
      anchor: ['[data-settings="history"] > .kit-settings-actions', '[data-settings="history"]'],
      feature: 'history',
    },
    {
      id: 'your-data',
      block: 'your-data',
      words: ['privacy', 'data', 'stored', 'storage', 'sent', 'tracking'],
      anchor: ['[data-setting="your-data"]'],
    },
    {
      id: 'about-version',
      block: 'about',
      words: ['about', 'version', 'release', 'update'],
      anchor: ['[data-setting="about-version"]'],
    },
    {
      // The links of the build (src/shared/productLinks.ts); a build without any draws the version alone.
      id: 'about-links',
      block: 'about',
      words: [
        'about',
        'website',
        'site',
        'github',
        'source',
        'what is new',
        'changelog',
        'release notes',
        'report a problem',
        'bug',
        'feedback',
        'support',
        'rate',
        'review',
        'chrome web store',
        'edge add-ons',
      ],
      anchor: ['[data-setting="about-links"]', '[data-settings="about"]'],
    },
    {
      // The onboardings to show again (../onboarding/Introductions.tsx).
      id: 'about-introductions',
      block: 'about',
      words: ['introduction', 'onboarding', 'tour', 'welcome', 'getting started', 'show again', 'help'],
      anchor: ['[data-setting="about-introductions"]'],
    },
    {
      id: 'licence',
      block: 'pro',
      words: ['licence', 'license', 'key', 'pro', 'activate', 'subscription'],
      anchor: ['[data-setting="licence-key"]', '[data-setting="licence-state"]', '[data-setting="licence-deactivate"]'],
    },
    {
      id: 'plans',
      block: 'pro',
      words: [
        'plans',
        'price',
        'pro',
        'get pro',
        'buy',
        'purchase',
        'upgrade',
        'subscription',
        'licence',
        'license',
        'trial',
      ],
      anchor: ['[data-plans]', '.kit-plans', '[data-settings="pro"]'],
    },
  ] satisfies readonly EntryDefinition[]
).map(said);

/**
 * The entries that are drawn now: «Folders» of the project defaults only once a project's folders have two views
 * (project-settings §4.3; project-folders-tree adds the second).
 */
const shownNow = (entry: SettingEntry): boolean =>
  entry.id !== 'project-folder-view' || PROJECT_FOLDER_VIEWS.length > 1;

/** Every setting, in the order of the tabs and their blocks: the start page's parts from the parts given. */
export const settingEntries = (parts: readonly StartPart[] = START_PARTS): readonly SettingEntry[] => {
  const all = [...BEFORE_PARTS, ...parts.map(part), ...AFTER_PARTS].filter(shownNow);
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
    ...(excludedHere(entry, context) && { note: proMark() }),
  }));
