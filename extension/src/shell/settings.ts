/**
 * What the shell keeps: which groups of the sidebar the user opened or closed (Tools, and any place that comes to have
 * places under it, shared/destinations.ts `parent`), whether the sidebar is collapsed to a strip of icons, whether the
 * toolbar shows the breadcrumb, and which tab of Settings was chosen last (`#/settings` opens it again). Settings,
 * stored in chrome.storage.local like the start page's (store.ts); a group the user never touched is closed, unless the
 * page shows one of its places; the sidebar is expanded and the breadcrumb on until the user changes them (the fields
 * are absent until then: settings stored before they existed read the same, without a new version); no tab chosen yet
 * — the first.
 */

/** The sidebar: its sections with their names, or a narrow strip of their icons. */
export type SidebarState = 'expanded' | 'collapsed';

export interface ShellSettings {
  version: 1;
  /** The user's choice per group, by the id of the place the group stands under (`tools`). */
  open: Record<string, boolean>;
  /** The breadcrumb in the toolbar (Settings → Appearance). */
  breadcrumb: boolean;
  /**
   * Collapsed by the sidebar's button, «Toggle sidebar» or Settings → Appearance; absent: expanded, the default (so a
   * stored value never has to say it).
   */
  sidebar?: 'collapsed';
  /** The tab of Settings chosen last (app/settings/catalog.ts); absent: none yet. */
  settingsArea?: string;
  /**
   * The tool palette (app/toolPalette/ToolPalette.tsx, Settings → Shortcuts → Tools in a modal): `false` — Escape in an
   * opened tool goes back to the list; absent: Escape closes the modal, the default.
   */
  paletteEscCloses?: false;
  /** `false` — the modal stays open after a value is copied; absent: copying closes it, the default. */
  paletteCopyCloses?: false;
}

/** chrome.storage.local key (the source of truth). */
export const SHELL_KEY = 'shellSettings';
/**
 * localStorage key of the copy the shell reads in its first render, so a group does not open a frame late, nor a
 * collapsed sidebar show expanded first.
 */
export const SHELL_CACHE_KEY = 'shell-cache';

export const DEFAULT_SHELL: ShellSettings = { version: 1, open: {}, breadcrumb: true };

const GROUP_ID = /^[a-z][a-z0-9-]*$/;

export const normalizeShell = (raw: unknown): ShellSettings => {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const open = source.open && typeof source.open === 'object' ? (source.open as Record<string, unknown>) : {};
  return {
    version: 1,
    open: Object.fromEntries(
      Object.entries(open).filter((e): e is [string, boolean] => GROUP_ID.test(e[0]) && typeof e[1] === 'boolean'),
    ),
    breadcrumb: source.breadcrumb !== false,
    ...(source.sidebar === 'collapsed' && { sidebar: 'collapsed' as const }),
    ...(typeof source.settingsArea === 'string' &&
      GROUP_ID.test(source.settingsArea) && { settingsArea: source.settingsArea }),
    ...(source.paletteEscCloses === false && { paletteEscCloses: false as const }),
    ...(source.paletteCopyCloses === false && { paletteCopyCloses: false as const }),
  };
};

/** The settings with the user's choice for one group. */
export const withGroup = (settings: ShellSettings, id: string, open: boolean): ShellSettings => ({
  ...settings,
  open: { ...settings.open, [id]: open },
});

export const withBreadcrumb = (settings: ShellSettings, breadcrumb: boolean): ShellSettings => ({
  ...settings,
  breadcrumb,
});

/** How the sidebar is drawn now. */
export const sidebarOf = (settings: ShellSettings): SidebarState => settings.sidebar ?? 'expanded';

/** The settings with the sidebar expanded (the field gone: the default) or collapsed. */
export const withSidebar = (settings: ShellSettings, state: SidebarState): ShellSettings => {
  const next: ShellSettings = { ...settings, sidebar: 'collapsed' };
  if (state === 'expanded') delete next.sidebar;
  return next;
};

export const withSettingsArea = (settings: ShellSettings, settingsArea: string): ShellSettings => ({
  ...settings,
  settingsArea,
});

/** The tool palette's two choices: what Escape in an opened tool does, and whether copying closes the modal. */
export type PaletteChoice = 'paletteEscCloses' | 'paletteCopyCloses';

/** Whether the choice is on (absent: on, the default). */
export const paletteChoiceOf = (settings: ShellSettings, choice: PaletteChoice): boolean => settings[choice] !== false;

/** The settings with the choice on (the field gone: the default) or off. */
export const withPaletteChoice = (settings: ShellSettings, choice: PaletteChoice, on: boolean): ShellSettings => {
  const next: ShellSettings = { ...settings, [choice]: false };
  if (on) delete next[choice];
  return next;
};
