/**
 * What draws each block of the Settings page (./catalog.ts): a record over the block ids, so a block without a renderer
 * does not compile. The existing parts are drawn as they are — the editor's settings and profiles, the shortcuts, the
 * history, the licence and the plans, the tools' setting —, the small blocks that were inline in SettingsPage.tsx are
 * here, and «Projects & Companion» is a chunk of its own (./companion/CompanionSettings.tsx), loaded when its tab opens.
 */
import { EditorSettingsGroup } from './EditorSettingsGroup';
import { ProSettings } from './ProSettings';
import { yourDataTexts } from './proTexts';
import { SETTINGS_TEXT } from './settingsText';
import { StartPageBlock, saveStart } from './StartPageBlocks';
import { HistorySettings } from '../history/HistorySettings';
import { ShortcutSettings } from '../sections/ShortcutSettings';
import { ThemePicker } from '../ThemePicker';
import { ToolSettings } from '../tools/ToolSettings';
import { compareActions } from '@src/compare/actions';
import { isMac } from '@src/shared/keys';
import { Label } from '@workspace/ui/label';
import { Switch } from '@workspace/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { lazy, Suspense } from 'react';
import type { Shortcuts } from '../shell/useShortcuts';
import type { PermissionsApi } from '../useStart';
import type { SettingsBlockId, SettingsFeature } from './catalog';
import type { PlansChoice } from './PlansPart';
import type { ThemePref } from '@extension/theme';
import type { SourceState } from '@src/edition/source';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { HistoryHost } from '@src/history/behaviors';
import type { CompanionLink } from '@src/projects/companionLink';
import type { StartPart } from '@src/start/part';
import type { NewTabChoice, StartState } from '@src/start/settings';
import type { StartStoreDeps } from '@src/start/store';
import type { ReactElement, ReactNode } from 'react';

// Its own chunk: the companion's connection comes with it, only when the tab opens.
const CompanionSettings = lazy(() => import('./companion/CompanionSettings'));

/** The shell's own choices drawn in Settings (the breadcrumb). */
export interface ShellChoices {
  breadcrumb: boolean;
  setBreadcrumb: (on: boolean) => void;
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
  plans?: () => Promise<PlansChoice>;
  shortcuts?: Shortcuts;
  shell?: ShellChoices;
  editorSettings?: EditorSettingsBehaviors;
  companion?: () => CompanionLink;
  features: Readonly<Record<SettingsFeature, boolean>>;
  /** The licence's state, where the build follows one. */
  licence?: SourceState;
}

/** The pages' own shortcuts a user's shortcut may not take: «Compare code»'s actions (compare/actions.ts). */
const FIXED = compareActions.flatMap(a =>
  a.shortcut ? [{ chord: a.shortcut, title: `Compare code: ${a.title}` }] : [],
);

const NEW_TAB: Array<{ value: NewTabChoice; label: string }> = [
  { value: 'start', label: 'Start page' },
  { value: 'last', label: 'Last opened tool' },
];

const Group = ({ id, title, children }: { id: string; title: string; children: ReactNode }): ReactElement => (
  <section className="kit-settings-group" aria-labelledby={`settings-${id}`} data-settings={id}>
    <h2 id={`settings-${id}`} className="kit-settings-group-title">
      {title}
    </h2>
    {children}
  </section>
);

const NewTabBlock = ({ state, store }: BlockContext): ReactElement => (
  <Group id="general" title={SETTINGS_TEXT.blocks.newTab}>
    <div className="kit-settings-row" data-setting="new-tab">
      <div className="kit-settings-text">
        <span id="settings-new-tab" className="kit-settings-label">
          A new tab opens
        </span>
        <span className="kit-settings-hint">The start page, or the tool or section you opened last.</span>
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
        {NEW_TAB.map(({ value, label }) => (
          <ToggleGroupItem key={value} value={value} className="flex-auto">
            {label}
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
          Breadcrumb
        </Label>
        <span id="settings-breadcrumb-hint" className="kit-settings-hint">
          Where you are, in the toolbar: “Tools / Base64”. While it shows, it is the page’s title.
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

const EditorProjectsBlock = ({ features }: BlockContext): ReactElement => {
  const T = SETTINGS_TEXT.editorProjects;
  return (
    <Group id="editor-projects" title={SETTINGS_TEXT.blocks.editorProjects}>
      <div className="kit-settings-row" data-setting="project-profile">
        <div className="kit-settings-text">
          <span className="kit-settings-label">{T.profile}</span>
          <span className="kit-settings-hint">{features.editorProfiles ? T.profileHint : T.profilesExcluded}</span>
        </div>
      </div>
      <div className="kit-settings-row" data-setting="editorconfig">
        <div className="kit-settings-text">
          <span className="kit-settings-label">{T.editorconfig}</span>
          <span className="kit-settings-hint">
            {features.projectEditorSettings ? T.editorconfigHint : T.editorconfigExcluded}
          </span>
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
          Stored in this browser’s extension storage: these settings (the editor’s among them), your start page
          shortcuts, your keyboard shortcuts, which sidebar groups you opened or closed, and which tools and sections
          you opened last (for the Tools tiles, “Last opened tool” and the search’s recent places).
          {features.history &&
            ' While History is on, the tools keep what you type, paste or open in them, with their results, in this browser’s storage — not in incognito windows, never secrets without a master password — until it is deleted (see History above).'}{' '}
          Never stored: what you type or paste into the start page’s field or the search. {nothingSent}, which goes to
          your browser’s search engine; an export goes only into the file you save.
        </p>
        {licence !== undefined && licenceHost !== undefined && <p>{yourDataTexts.plans(licenceHost)}</p>}
        {licence !== undefined && licence.kind !== 'free' && licenceHost !== undefined && (
          <p>{yourDataTexts.licence(licenceHost)}</p>
        )}
        {privacy.map(line => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </Group>
  );
};

/** Each block's renderer; null — not drawn here (its settings are still found, with their note). */
export const BLOCK_RENDERERS: Record<SettingsBlockId, (context: BlockContext) => ReactNode> = {
  'new-tab': context => <NewTabBlock {...context} />,
  tools: context => (context.features.automaticCopying ? <ToolSettings host={context.history} /> : null),
  'start-rows': context => <StartPageBlock kind="rows" {...context} />,
  'start-options': context => <StartPageBlock kind="options" {...context} />,
  theme: ({ theme }) => (
    <section className="kit-settings-group" aria-label="Theme" data-settings="theme">
      <div className="kit-settings-theme">
        <ThemePicker pref={theme.pref} onChange={theme.onChange} />
      </div>
    </section>
  ),
  toolbar: ({ shell }) => (shell ? <ToolbarBlock shell={shell} /> : null),
  editor: ({ editorSettings }) => (editorSettings ? <EditorSettingsGroup behaviors={editorSettings} /> : null),
  'editor-projects': context => <EditorProjectsBlock {...context} />,
  shortcuts: ({ shortcuts }) =>
    shortcuts ? <ShortcutSettings shortcuts={shortcuts} fixed={FIXED} mac={isMac()} /> : null,
  companion: ({ companion }) => (
    <Suspense fallback={null}>
      <CompanionSettings {...(companion && { link: companion })} />
    </Suspense>
  ),
  history: ({ history }) => <HistorySettings host={history} />,
  'your-data': context => <YourDataBlock {...context} />,
  pro: ({ history, plans }) => <ProSettings host={history} {...(plans && { plans })} />,
};
