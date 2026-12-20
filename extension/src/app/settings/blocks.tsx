/**
 * What draws each block of the Settings page (./catalog.ts): a record over the block ids, so a block without a renderer
 * does not compile. The existing parts are drawn as they are — the editor's settings and profiles, the shortcuts, the
 * history, the licence and the plans, the tools' setting —, the small blocks that were inline in SettingsPage.tsx are
 * here (with «Code navigation» in «In a project», D64; «Code completion» holds in every editor and stands among the
 * general rows of Editor, ./CodeCompletionRow.tsx, D66), and «Projects & Companion» is a chunk of its own
 * (./companion/CompanionSettings.tsx), loaded when its tab opens — as «Terminal» is (./terminal/TerminalSettings.tsx);
 * its «Tab groups» (./ProjectTabGroupBlock.tsx, project-tab-group), «Project defaults» (./ProjectDefaultsBlock.tsx,
 * project-settings) and «Open tabs» (./ProjectOpenTabBlock.tsx,
 * project-add-open-tab) are drawn here, small and without the companion.
 * What a block says where the edition leaves its feature out is its Pro notice (src/proNotice): a block names its
 * feature and place, never words of its own.
 */
import { AboutBlock } from './AboutBlock';
import { SETTINGS_BLOCKS } from './catalog';
import { EditorSettingsGroup } from './EditorSettingsGroup';
import { FontsBlock } from './FontsBlock';
import { ProjectDefaultsBlock } from './ProjectDefaultsBlock';
import { ProjectOpenTabBlock } from './ProjectOpenTabBlock';
import { ProjectTabGroupBlock } from './ProjectTabGroupBlock';
import { yourDataTexts } from './proTexts';
import { SETTINGS_TEXT } from './settingsText';
import { StartPageBlock, saveStart } from './StartPageBlocks';
import { HistorySettings } from '../history/HistorySettings';
import { ShortcutSettings } from '../sections/ShortcutSettings';
import { ThemePicker } from '../ThemePicker';
import { ToolSettings } from '../tools/ToolSettings';
import { compareActions } from '@src/compare/actions';
import { CODE_NAVIGATION, isCodeNavigation } from '@src/editorSettings/navigation';
import { languageSource } from '@src/i18n';
import { browserLanguages, readChoiceCopy } from '@src/i18n/choice';
import { chooseLanguage, LANGUAGE_CHOICES } from '@src/i18n/choose';
import { IMPLEMENTED_LOCALES } from '@src/i18n/names';
import { RECENTLY_CLOSED_PART } from '@src/projects/projectFromOpenTabs/tabs';
import { chromeProjectSettings } from '@src/projects/projectSettings/store';
import { chromeTabGroupsHere, projectTabGroupPermissionOver } from '@src/projects/projectTabGroup/permission';
import { chromeProjectTabGroupSettings } from '@src/projects/projectTabGroup/settings';
import { ProNotice, useProShows } from '@src/proNotice/ProNotice';
import { isMac } from '@src/shared/keys';
import { switchedOn } from '@src/start/part';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Switch } from '@workspace/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type { Shortcuts } from '../shell/useShortcuts';
import type { PermissionsApi } from '../useStart';
import type { SettingsBlockId, SettingsFeature } from './catalog';
import type { TerminalEdition, TerminalSettingsSeams } from './terminal/link';
import type { TerminalBlockId } from './terminal/TerminalSettings';
import type { ThemePref } from '@extension/theme';
import type { SourceState } from '@src/edition/source';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { CodeNavigation, CodeNavigationSetting } from '@src/editorSettings/navigation';
import type { HistoryHost } from '@src/history/behaviors';
import type { LanguageChoice } from '@src/i18n/choice';
import type { CompanionLink } from '@src/projects/companionLink';
import type { ProjectSettingsStore } from '@src/projects/projectSettings/store';
import type { ProjectTabGroupPermission } from '@src/projects/projectTabGroup/permission';
import type { ProjectTabGroupSettingsStore } from '@src/projects/projectTabGroup/settings';
import type { FontSettingsStore } from '@src/shared/fonts/store';
import type { PaletteChoice, SidebarState } from '@src/shell/settings';
import type { StartPart } from '@src/start/part';
import type { NewTabChoice, StartState } from '@src/start/settings';
import type { StartStoreDeps } from '@src/start/store';
import type { ReactElement, ReactNode } from 'react';

// Its own chunk: the companion's connection comes with it, only when the tab opens.
const CompanionSettings = lazy(() => import('./companion/CompanionSettings'));
// Settings → Terminal, its own chunk too: the companion's terminal and the clipboard's permission come with it.
const TerminalSettings = lazy(() => import('./terminal/TerminalSettings'));

/** The shell's own choices drawn in Settings (the sidebar, the breadcrumb). */
export interface ShellChoices {
  breadcrumb: boolean;
  setBreadcrumb: (on: boolean) => void;
  /** Expanded or collapsed: what the sidebar's button and «Toggle sidebar» change too. */
  sidebar: SidebarState;
  setSidebar: (state: SidebarState) => void;
  /** The tool palette: Escape in an opened tool closes the modal (on) or goes back to the list (off). */
  paletteEscCloses: boolean;
  /** The tool palette: copying a value closes the modal. */
  paletteCopyCloses: boolean;
  setPaletteChoice: (choice: PaletteChoice, on: boolean) => void;
}

/** What the blocks are drawn with: the page's props, and what the edition in force includes. */
export interface BlockContext {
  state: StartState;
  held: ReadonlySet<string>;
  parts: readonly StartPart[];
  store: StartStoreDeps;
  permissions: PermissionsApi;
  theme: { pref: ThemePref; onChange: (pref: ThemePref) => void };
  history: HistoryHost;
  shortcuts?: Shortcuts;
  shell?: ShellChoices;
  editorSettings?: EditorSettingsBehaviors;
  companion?: () => CompanionLink;
  features: Readonly<Record<SettingsFeature, boolean>>;
  /** Whether the edition in force lets a project's tabs be kept in a tab group (project-tab-group): off — on no more. */
  projectTabGroup: boolean;
  /** Whether the edition in force lets saving an open tab be turned on (project-add-open-tab): off — on no more. */
  projectOpenTab: boolean;
  /** Whether the edition in force applies the terminal's ready-made layouts (D79): Settings → Shortcuts says so. */
  terminalLayoutPresets: boolean;
  /** What the edition in force lets Settings → Terminal do. */
  terminalEdition: TerminalEdition;
  /** Settings → Terminal's link to the companion's terminal and the clipboard's permission (tests give fakes). */
  terminal?: TerminalSettingsSeams;
  /** The licence's state, where the build follows one. */
  licence?: SourceState;
  /** Where the font settings are kept (D94); absent: they are not drawn. */
  fonts?: FontSettingsStore;
  /** Where a project's tab group's two settings are kept (tests); absent: chrome.storage.local. */
  projectTabGroupSettings?: ProjectTabGroupSettingsStore;
  /** Chrome's `tabGroups` permission (tests); absent: over `permissions`, and chrome.tabGroups as it is now. */
  projectTabGroupPermission?: ProjectTabGroupPermission;
  /** Where the projects' own settings and the section's defaults are kept (tests); absent: chrome.storage.local. */
  projectSettings?: ProjectSettingsStore;
}

/**
 * The pages' own shortcuts a user's shortcut may not take: «Compare code»'s actions (compare/actions.ts), named in the
 * page's language when the block is drawn.
 */
const fixedShortcuts = () =>
  compareActions.flatMap(a => (a.shortcut ? [{ chord: a.shortcut, title: SETTINGS_TEXT.fixedShortcut(a.title) }] : []));

const NEW_TAB: readonly NewTabChoice[] = ['start', 'last'];

const Group = ({ id, title, children }: { id: string; title: string; children: ReactNode }): ReactElement => (
  <section className="kit-settings-group" aria-labelledby={`settings-${id}`} data-settings={id}>
    <h2 id={`settings-${id}`} className="kit-settings-group-title">
      {title}
    </h2>
    {children}
  </section>
);

/** A language as the list names it: in its own language («Deutsch»), whatever the page's. */
const nameOf = (code: string): string => IMPLEMENTED_LOCALES.find(l => l.code === code)?.name ?? code;

/**
 * The pages' language (D54, src/i18n): `auto` follows the browser, or one of the implemented languages. This page shows
 * the choice at once (its root re-renders); pages open elsewhere keep theirs until reloaded.
 */
const LanguageBlock = ({ store }: BlockContext): ReactElement => {
  const [choice, setChoice] = useState<LanguageChoice>(() => readChoiceCopy(store.win) ?? 'auto');
  const browser = nameOf(languageSource.pick('auto', browserLanguages()));
  return (
    <Group id="language" title={SETTINGS_TEXT.blocks.language}>
      <div className="kit-settings-row" data-setting="language">
        <div className="kit-settings-text">
          <span id="settings-language" className="kit-settings-label">
            {SETTINGS_TEXT.language.label}
          </span>
          <span className="kit-settings-hint">{SETTINGS_TEXT.language.hint}</span>
        </div>
        <Select
          value={choice}
          onValueChange={(value: string) => {
            const next = value as LanguageChoice;
            setChoice(next);
            void chooseLanguage({ area: store.area, win: store.win, root: document.documentElement }, next);
          }}>
          <SelectTrigger aria-labelledby="settings-language" className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LANGUAGE_CHOICES.map(value => (
              <SelectItem key={value} value={value} lang={value === 'auto' ? undefined : value.replace('_', '-')}>
                {value === 'auto' ? SETTINGS_TEXT.language.autoNow(browser) : nameOf(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </Group>
  );
};

const NewTabBlock = ({ state, store }: BlockContext): ReactElement => (
  <Group id="general" title={SETTINGS_TEXT.blocks.newTab}>
    <div className="kit-settings-row" data-setting="new-tab">
      <div className="kit-settings-text">
        <span id="settings-new-tab" className="kit-settings-label">
          {SETTINGS_TEXT.newTab.label}
        </span>
        <span className="kit-settings-hint">{SETTINGS_TEXT.newTab.hint}</span>
      </div>
      <ToggleGroup
        type="single"
        variant="segmented"
        size="sm"
        aria-labelledby="settings-new-tab"
        value={state.settings.newTab}
        onValueChange={(value: string) => {
          // Radix offers '' when the pressed item is pressed again; one is always chosen.
          if (value) saveStart(store, { ...state.settings, newTab: value as NewTabChoice });
        }}>
        {NEW_TAB.map(value => (
          <ToggleGroupItem key={value} value={value} className="flex-auto">
            {SETTINGS_TEXT.newTab[value]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  </Group>
);

const SIDEBAR: readonly SidebarState[] = ['expanded', 'collapsed'];

/** Settings → Appearance → Layout: the sidebar expanded or collapsed to its icons, live on every open page. */
const LayoutBlock = ({ shell }: { shell: ShellChoices }): ReactElement => (
  <Group id="layout" title={SETTINGS_TEXT.blocks.layout}>
    <div className="kit-settings-row" data-setting="sidebar" data-choice={shell.sidebar}>
      <div className="kit-settings-text">
        <span id="settings-sidebar" className="kit-settings-label">
          {SETTINGS_TEXT.sidebar.label}
        </span>
        <span id="settings-sidebar-hint" className="kit-settings-hint">
          {SETTINGS_TEXT.sidebar.hint}
        </span>
      </div>
      <ToggleGroup
        type="single"
        variant="segmented"
        size="sm"
        aria-labelledby="settings-sidebar"
        aria-describedby="settings-sidebar-hint"
        value={shell.sidebar}
        onValueChange={(value: string) => {
          // Radix offers '' when the pressed item is pressed again; one is always chosen.
          if (value === 'expanded' || value === 'collapsed') shell.setSidebar(value);
        }}>
        {SIDEBAR.map(value => (
          <ToggleGroupItem key={value} value={value}>
            {SETTINGS_TEXT.sidebar[value]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  </Group>
);

const ToolbarBlock = ({ shell }: { shell: ShellChoices }): ReactElement => (
  <Group id="toolbar" title={SETTINGS_TEXT.blocks.toolbar}>
    <div className="kit-settings-row" data-setting="breadcrumb">
      <div className="kit-settings-text">
        <Label htmlFor="settings-breadcrumb" className="kit-settings-label">
          {SETTINGS_TEXT.toolbar.breadcrumb}
        </Label>
        <span id="settings-breadcrumb-hint" className="kit-settings-hint">
          {SETTINGS_TEXT.toolbar.breadcrumbHint}
        </span>
      </div>
      <div className="kit-settings-controls">
        <Switch
          id="settings-breadcrumb"
          aria-describedby="settings-breadcrumb-hint"
          checked={shell.breadcrumb}
          onCheckedChange={shell.setBreadcrumb}
        />
      </div>
    </div>
  </Group>
);

/** One switch of the tool palette's block. */
const PaletteSwitch = ({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}): ReactElement => (
  <div className="kit-settings-row" data-setting={id}>
    <div className="kit-settings-text">
      <Label htmlFor={`settings-${id}`} className="kit-settings-label">
        {label}
      </Label>
      <span id={`settings-${id}-hint`} className="kit-settings-hint">
        {hint}
      </span>
    </div>
    <div className="kit-settings-controls">
      <Switch
        id={`settings-${id}`}
        aria-describedby={`settings-${id}-hint`}
        checked={checked}
        onCheckedChange={onChange}
      />
    </div>
  </div>
);

/**
 * Settings → Shortcuts → Tools in a modal: what Escape in an opened tool does and whether copying closes the modal —
 * the shell's settings, read by the modal over the Terminal and Projects sections alike, live on every open page.
 */
const ToolPaletteBlock = ({ shell }: { shell: ShellChoices }): ReactElement => (
  <Group id="tool-palette" title={SETTINGS_TEXT.blocks.toolPalette}>
    <PaletteSwitch
      id="palette-escape"
      label={SETTINGS_TEXT.toolPalette.escape}
      hint={SETTINGS_TEXT.toolPalette.escapeHint}
      checked={shell.paletteEscCloses}
      onChange={on => shell.setPaletteChoice('paletteEscCloses', on)}
    />
    <PaletteSwitch
      id="palette-copy"
      label={SETTINGS_TEXT.toolPalette.copy}
      hint={SETTINGS_TEXT.toolPalette.copyHint}
      checked={shell.paletteCopyCloses}
      onChange={on => shell.setPaletteChoice('paletteCopyCloses', on)}
    />
  </Group>
);

/**
 * «Code navigation» (D64): Off, or By name — the default —, from the store the shell's editor settings name
 * (src/editorSettings/navigation.ts), followed live. Which source each choice makes is seam `NavigationSource`
 * (src/projects/navigation.ts); this row only keeps the choice. A third choice (language servers) is hidden until the
 * owner chooses it: the list of choices is `CODE_NAVIGATION`.
 */
const CodeNavigationRow = ({ setting }: { setting: CodeNavigationSetting }): ReactElement => {
  const T = SETTINGS_TEXT.editorProjects;
  const [choice, setChoice] = useState<CodeNavigation | null>(null);
  useEffect(() => {
    let live = true;
    void setting.get().then(value => live && setChoice(value));
    const stop = setting.subscribe?.(value => live && setChoice(value));
    return () => {
      live = false;
      stop?.();
    };
  }, [setting]);
  const words: Record<CodeNavigation, string> = { off: T.navigationOff, byName: T.navigationByName };
  return (
    <div className="kit-settings-row" data-setting="code-navigation" data-choice={choice ?? undefined}>
      <div className="kit-settings-text">
        <span id="settings-code-navigation" className="kit-settings-label">
          {T.navigation}
        </span>
        <span id="settings-code-navigation-hint" className="kit-settings-hint">
          {T.navigationHint}
        </span>
      </div>
      <ToggleGroup
        type="single"
        variant="segmented"
        size="sm"
        aria-labelledby="settings-code-navigation"
        aria-describedby="settings-code-navigation-hint"
        disabled={choice === null}
        value={choice ?? ''}
        onValueChange={(value: string) => {
          // Radix offers '' when the pressed item is pressed again; one is always chosen.
          if (!isCodeNavigation(value)) return;
          setChoice(value);
          void setting.set(value);
        }}>
        {CODE_NAVIGATION.map(value => (
          <ToggleGroupItem key={value} value={value}>
            {words[value]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
};

const EditorProjectsBlock = ({ features, editorSettings }: BlockContext): ReactElement => {
  const T = SETTINGS_TEXT.editorProjects;
  return (
    <Group id="editor-projects" title={SETTINGS_TEXT.blocks.editorProjects}>
      <div className="kit-settings-row" data-setting="project-profile">
        <div className="kit-settings-text">
          <span className="kit-settings-label">{T.profile}</span>
          <span className="kit-settings-hint">
            {features.editorProfiles ? (
              T.profileHint
            ) : (
              <ProNotice feature="editorProfiles" place="settings-in-project" />
            )}
          </span>
        </div>
      </div>
      <div className="kit-settings-row" data-setting="editorconfig">
        <div className="kit-settings-text">
          <span className="kit-settings-label">{T.editorconfig}</span>
          <span className="kit-settings-hint">
            {features.projectEditorSettings ? (
              T.editorconfigHint
            ) : (
              <ProNotice feature="projectEditorSettings" place="settings-in-project" />
            )}
          </span>
        </div>
      </div>
      {editorSettings?.navigation && <CodeNavigationRow setting={editorSettings.navigation} />}
    </Group>
  );
};

/**
 * «Copy automatically after generating» where the edition has no automatic copying and the build's variant of the Pro
 * notice draws its place (SettingsContext.noticed): the row with its switch off and inactive, and the notice beside
 * it. Nothing is read or written: what is stored stays as it is (D24).
 */
const AutoCopyNotice = (): ReactElement | null => {
  const id = 'settings-tools-auto-copy';
  if (useProShows('automaticCopying', 'settings-general') === 'absent') return null;
  return (
    <Group id="tools" title={SETTINGS_TEXT.blocks.tools}>
      <div className="kit-settings-row" data-setting="autoCopy" data-pro-excluded="">
        <div className="kit-settings-text">
          <Label htmlFor={id} className="kit-settings-label">
            {SETTINGS_TEXT.tools.autoCopy}
          </Label>
        </div>
        <div className="kit-settings-controls">
          <Switch id={id} checked={false} disabled />
          <ProNotice feature="automaticCopying" place="settings-general" />
        </div>
      </div>
    </Group>
  );
};

/** What is stored and what is not; each part that reads the browser adds its own line; a licence says what it sends. */
const YourDataBlock = ({ parts, history, features, licence }: BlockContext): ReactElement => {
  const licenceHost = history.licence?.host;
  // What is sent: as today in a fixed build; with a licence, by its state (§6.7.5).
  const nothingSent =
    licence === undefined
      ? yourDataTexts.nothingSent
      : licence.kind === 'free'
        ? yourDataTexts.nothingSentFree
        : yourDataTexts.nothingSentLicence;
  const privacy = parts.flatMap(p => (p.privacy ? [p.privacy] : []));
  return (
    <Group id="data" title={SETTINGS_TEXT.blocks.yourData}>
      <div className="kit-settings-hint kit-settings-prose" data-setting="your-data">
        <p>
          {SETTINGS_TEXT.yourData.stored}
          {features.history && ` ${SETTINGS_TEXT.yourData.history}`} {SETTINGS_TEXT.yourData.never(nothingSent)}
        </p>
        {licence !== undefined && licenceHost !== undefined && <p>{yourDataTexts.plans(licenceHost)}</p>}
        {licence !== undefined && licence.kind !== 'free' && licenceHost !== undefined && (
          <p>{yourDataTexts.licence(licenceHost)}</p>
        )}
        {privacy.map(line => (
          <p key={line}>{line}</p>
        ))}
        <p>{SETTINGS_TEXT.projectTabGroup.privacy}</p>
        <p>{SETTINGS_TEXT.projectOpenTab.privacy}</p>
        <p>{SETTINGS_TEXT.projectFromOpenTabs.privacy}</p>
      </div>
    </Group>
  );
};

/** Whether the start page's «Recently closed» is switched on — it holds `tabs` then (project-from-open-tabs §4.5). */
const recentlyClosedOn = (state: StartState | undefined, parts: readonly StartPart[] | undefined): boolean => {
  const part = parts?.find(p => p.id === RECENTLY_CLOSED_PART);
  return state
    ? part
      ? switchedOn(part, state.settings)
      : (state.settings.parts[RECENTLY_CLOSED_PART] ?? false)
    : false;
};

/** «Tab groups» of Projects & Companion with its seams: the ones given (tests), else Chrome's. */
const ProjectTabGroups = ({
  permissions,
  projectTabGroup,
  projectTabGroupSettings,
  projectTabGroupPermission,
  projectSettings,
}: BlockContext): ReactElement => {
  const settings = useMemo(() => projectTabGroupSettings ?? chromeProjectTabGroupSettings(), [projectTabGroupSettings]);
  const permission = useMemo(
    () => projectTabGroupPermission ?? projectTabGroupPermissionOver(() => permissions, chromeTabGroupsHere),
    [projectTabGroupPermission, permissions],
  );
  const projects = useMemo(() => projectSettings ?? chromeProjectSettings(), [projectSettings]);
  return (
    <ProjectTabGroupBlock
      settings={settings}
      permission={permission}
      offered={projectTabGroup}
      projectSettings={projects}
    />
  );
};

/** «Project defaults» of Projects & Companion (project-settings) with its store: the one given (tests), else Chrome's. */
const ProjectDefaults = ({ projectSettings }: BlockContext): ReactElement => {
  const store = useMemo(() => projectSettings ?? chromeProjectSettings(), [projectSettings]);
  return <ProjectDefaultsBlock store={store} />;
};

/** The terminal's prefix key, said in Settings → Terminal → Keys (src/shortcuts/bindings.ts). */
const TERMINAL_PREFIX = 'terminal:prefix';

/** A block of Settings → Terminal, drawn by the tab's chunk (./terminal/TerminalSettings.tsx). */
const TerminalBlock = ({ block, context }: { block: TerminalBlockId; context: BlockContext }): ReactElement => (
  <Suspense fallback={null}>
    <TerminalSettings
      block={block}
      storage={context.store}
      edition={context.terminalEdition}
      mac={isMac()}
      prefix={context.shortcuts?.bindings.get(TERMINAL_PREFIX)}
      {...context.terminal}
    />
  </Suspense>
);
const renderTerminal = (block: TerminalBlockId, context: BlockContext): ReactNode => (
  <TerminalBlock block={block} context={context} />
);
// Generated from the catalogue's blocks: a block another step adds to the tab needs no line here.
const TERMINAL_RENDERERS = Object.fromEntries(
  SETTINGS_BLOCKS.flatMap(({ id }) =>
    id.startsWith('terminal-')
      ? [[id, (context: BlockContext) => renderTerminal(id as TerminalBlockId, context)] as const]
      : [],
  ),
) as Record<TerminalBlockId, (context: BlockContext) => ReactNode>;

/** Each block's renderer; null — not drawn here (its settings are still found, with their note). */
export const BLOCK_RENDERERS: Record<SettingsBlockId, (context: BlockContext) => ReactNode> = {
  language: context => <LanguageBlock {...context} />,
  'new-tab': context => <NewTabBlock {...context} />,
  // Where the edition has no automatic copying the block is drawn only when the Pro notice draws its place.
  tools: context => (context.features.automaticCopying ? <ToolSettings host={context.history} /> : <AutoCopyNotice />),
  'start-rows': context => <StartPageBlock kind="rows" {...context} />,
  'start-options': context => <StartPageBlock kind="options" {...context} />,
  theme: ({ theme }) => (
    <section className="kit-settings-group" aria-label={SETTINGS_TEXT.blocks.theme} data-settings="theme">
      <div className="kit-settings-theme">
        <ThemePicker pref={theme.pref} onChange={theme.onChange} />
      </div>
    </section>
  ),
  fonts: ({ fonts }) => (fonts ? <FontsBlock store={fonts} /> : null),
  layout: ({ shell }) => (shell ? <LayoutBlock shell={shell} /> : null),
  toolbar: ({ shell }) => (shell ? <ToolbarBlock shell={shell} /> : null),
  'tool-palette': ({ shell }) => (shell ? <ToolPaletteBlock shell={shell} /> : null),
  editor: ({ editorSettings }) => (editorSettings ? <EditorSettingsGroup behaviors={editorSettings} /> : null),
  'editor-projects': context => <EditorProjectsBlock {...context} />,
  shortcuts: ({ shortcuts, terminalLayoutPresets }) =>
    shortcuts ? (
      <ShortcutSettings
        shortcuts={shortcuts}
        fixed={fixedShortcuts()}
        mac={isMac()}
        layoutPresets={terminalLayoutPresets}
      />
    ) : null,
  companion: ({ companion }) => (
    <Suspense fallback={null}>
      <CompanionSettings {...(companion && { link: companion })} />
    </Suspense>
  ),
  'project-tab-groups': context => <ProjectTabGroups {...context} />,
  'project-open-tabs': ({ permissions, projectOpenTab, state, parts }) => (
    <ProjectOpenTabBlock
      permissions={permissions}
      offered={projectOpenTab}
      recentlyClosedOn={recentlyClosedOn(state, parts)}
    />
  ),
  'project-defaults': context => <ProjectDefaults {...context} />,
  ...TERMINAL_RENDERERS,
  history: ({ history }) => <HistorySettings host={history} />,
  'your-data': context => <YourDataBlock {...context} />,
  about: () => <AboutBlock />,
  // The licence and the plans are the Pro page (app/sections/ProPage.tsx); the block is only found by the search.
  pro: () => null,
};
