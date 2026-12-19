/**
 * Every route but the start page: the side navigation over the parts (each tool nested under Tools) with Pro (in a
 * build that follows a licence: ./shell/ProEntry.tsx, the page ./sections/ProPage.tsx) and Settings at its foot — the theme is chosen there, in Settings → Appearance — and a button at its top that collapses it to a strip
 * of icons (./shell/SidebarToggle.tsx, the command «Toggle sidebar», kept in the shell's settings), a toolbar with the
 * palette's button, and the current part; the palette (⌘K / Ctrl+K) over all of it. A chunk of its own (App.tsx loads
 * it lazily), with a stylesheet of its own (shell.css), so a new tab's start page does not wait for the parts, Radix,
 * the tools or their rules. `Bare` is the current part alone, for an address that asks for no frame (`?bare`: the
 * options page in Chrome's dialog, where the sidebar's links would open the product inside the dialog). The Terminal
 * section is listed as its root's seam `TerminalStandIn` says (always, or not while the terminal was last seen off or
 * without a companion: ./terminal/shown.ts); its address opens it either way. Step 25: once opened in this Chrome tab,
 * the section stays mounted and hidden under the other sections while its root's seam `TerminalKeepAlive` says so
 * (./terminal/keptAlive.ts), so it goes on telling about its programs. The companion's onboarding opens over any
 * section (./onboarding/OnboardingHost.tsx, a chunk of its own when it first opens).
 */
import './shell.css';
import { iconOf } from './destinationIcons';
import { HistoryPage } from './history/HistoryPage';
import { OnboardingHost } from './onboarding/OnboardingHost';
import { go, routeHash } from './route';
import { ComparePage } from './sections/ComparePage';
import { ProPage } from './sections/ProPage';
import { SettingsPage } from './sections/SettingsPage';
import { ToolsPage } from './sections/ToolsPage';
import { useSettingPlaces } from './settings/useSettingPlaces';
import { Palette } from './shell/Palette';
import { ProBadge } from './shell/ProBadge';
import { ProEntry } from './shell/ProEntry';
import { hintOf, useOffer } from './shell/sectionKeys';
import { productLinkHandlers, SidebarLinks } from './shell/SidebarLinks';
import { SidebarNav } from './shell/SidebarNav';
import { SidebarToggle } from './shell/SidebarToggle';
import { Toolbar } from './shell/Toolbar';
import { useFind } from './shell/useFind';
import { useProjectPlaces } from './shell/useProjectPlaces';
import { useShellSettings } from './shell/useShellSettings';
import { useShortcuts } from './shell/useShortcuts';
import { useTabProject } from './shell/useTabProject';
import { useTerminalKeptAlive } from './terminal/keptAlive';
import { useTerminalShown } from './terminal/shown';
import { useHostEdition } from './useHostEdition';
import product from '../../product.json';
import { compareBehaviors } from '@src/compare/behaviors';
import { editorSettingsBehaviors, withEdition } from '@src/editorSettings/behaviors';
import { stepFontSize } from '@src/editorSettings/fontSize';
import { whenTextReady } from '@src/i18n/text';
import { ProNoticeProvider, proNoticeEnvironment } from '@src/proNotice/ProNotice';
import { DESTINATIONS, SECTION_DESTINATIONS, SETTINGS_DESTINATION } from '@src/shared/destinations';
import { fontSettingsStore } from '@src/shared/fonts/behaviors';
import { isMac } from '@src/shared/keys';
import { PRODUCT_LINKS } from '@src/shared/productLinks';
import { TERMINAL_PAGE } from '@src/shared/terminalProtocol';
import { shellBehaviors } from '@src/shell/behaviors';
import { paletteChoiceOf, sidebarOf } from '@src/shell/settings';
import { trailOf } from '@src/shell/trail';
import { ask } from '@src/shortcuts/intent';
import { START_TEXT } from '@src/start/text';
import { terminalBehaviors } from '@src/terminal/behaviors';
import { lazy, Suspense, use, useEffect, useMemo, useRef, useState } from 'react';
import type { Route } from './route';
import type { SettingsProps, ShellChoices } from './sections/SettingsPage';
import type { SectionKeys } from './shell/sectionKeys';
import type { Shortcuts } from './shell/useShortcuts';
import type { ThemePref } from '@extension/theme';
import type { HistoryHost } from '@src/history/behaviors';
import type { FrameKeys } from '@src/shared/keys';
import type { ToTerminal } from '@src/shared/terminalProtocol';
import type { ReactElement } from 'react';

export interface ShellProps {
  route: Route;
  /** The tool history; the same promise on every call. */
  history: () => Promise<HistoryHost>;
  theme: { pref: ThemePref; onChange: (pref: ThemePref) => void };
  settings: Omit<SettingsProps, 'theme' | 'history'>;
}

// «Projects»: a chunk of its own, loaded when the section opens — the shell's chunk does not carry it.
const ProjectsSection = lazy(() =>
  import('./sections/ProjectsPage').then(async m => {
    await whenTextReady();
    return m;
  }),
);

// «Terminal»: a chunk of its own too, loaded when the section opens (the terminal page is its iframe).
const TerminalSection = lazy(() =>
  import('./sections/TerminalPage').then(async m => {
    await whenTextReady();
    return m;
  }),
);

// The tool palette (./toolPalette/ToolPalette.tsx): a chunk of its own, loaded the first time it opens.
const ToolPalette = lazy(() => import('./toolPalette/ToolPalette'));

/** The command that opens it: double Shift unless the person chose otherwise (src/shortcuts/actions.ts). */
const TOOL_PALETTE = 'tools:palette';

/** The place of the Terminal section (shared/destinations.ts). */
const TERMINAL_PLACE = 'terminal';

/** The command "New scratch file" (src/shortcuts/actions.ts). */
const NEW_SCRATCH = 'scratch:new';
/** The command "New project…" (src/shortcuts/actions.ts, project-entity). */
const NEW_PROJECT = 'projects:new';

/** The command «Toggle sidebar» (src/shortcuts/actions.ts). */
const TOGGLE_SIDEBAR = 'sidebar:toggle';

/** The editor font size's commands (D94, src/editorSettings/fontSize.ts). */
const EDITOR_FONT_BIGGER = 'editor:font-bigger';
const EDITOR_FONT_SMALLER = 'editor:font-smaller';
const EDITOR_FONT_RESET = 'editor:font-reset';

/** The sidebar's id: what its button collapses (`aria-controls`). */
const SIDEBAR_ID = 'shell-sidebar';

const Shell = ({ route, history, theme, settings }: ShellProps): ReactElement => {
  const SettingsIcon = iconOf(SETTINGS_DESTINATION.id);
  const hash = routeHash(route);
  // The shell's composition root (src/shell/behaviors.ts): in this lazy chunk, so a new tab never loads it.
  const behaviors = useMemo(() => shellBehaviors(), []);
  const groups = useShellSettings(settings.store);
  const main = useRef<HTMLElement>(null);
  const findButton = useRef<HTMLButtonElement>(null);
  const find = useFind(main, findButton);
  const keyDeps = useMemo(
    () => ({ area: settings.store.area, onChanged: settings.store.onChanged, win: window }),
    [settings.store],
  );
  const shortcuts = useShortcuts(keyDeps, behaviors.shortcuts, { go, find: find.toggle });
  const findKey = shortcuts.bindings.get('find');
  // Settings opens the tab chosen last (`#/settings`); the shell keeps it with its other choices.
  const { setSettingsArea } = groups;
  const memory = useMemo(
    () => ({ area: groups.settings.settingsArea, remember: setSettingsArea }),
    [groups.settings.settingsArea, setSettingsArea],
  );
  const recent = settings.state.recent.used;
  const { commands, targets, bindings } = shortcuts;
  // Every setting, found by the palette as a place (app/settings/catalog.ts).
  const settingPlaces = useSettingPlaces(history, settings.newTab);
  // The projects opened last, found by the palette by name.
  const projectPlaces = useProjectPlaces();
  // The Terminal section in the sidebar and the palette, as its root's stand-in says.
  const terminalShown = useTerminalShown(terminalBehaviors.standIn, settings.store);
  const hidden = useMemo(() => (terminalShown ? [] : [TERMINAL_PLACE]), [terminalShown]);
  const sections = useMemo(() => SECTION_DESTINATIONS.filter(d => !hidden.includes(d.id)), [hidden]);
  const places = useMemo(() => DESTINATIONS.filter(d => !hidden.includes(d.id)), [hidden]);
  const context = useMemo(
    () => ({ recent, commands, settings: settingPlaces, hidden, projects: projectPlaces }),
    [recent, commands, settingPlaces, hidden, projectPlaces],
  );
  // What a section gets of the shortcuts: it offers its commands and shows their keys (app/shell/sectionKeys.ts).
  const sectionKeys = useMemo<SectionKeys>(
    () => ({ offer: targets.offer, keyOf: id => bindings.get(id), mac: find.mac }),
    [targets, bindings, find.mac],
  );
  // The sidebar expanded or collapsed: from the localStorage copy in the first render, so a collapsed one is never
  // drawn expanded first; its button, the command and Settings → Appearance change it on every open page.
  const sidebar = sidebarOf(groups.settings);
  const { setSidebar, toggleSidebar } = groups;
  useOffer(sectionKeys, { [TOGGLE_SIDEBAR]: toggleSidebar });
  // The product's commands (src/shortcuts/actions.ts): each opens its link of the build in a new tab, offered only
  // while the build has it.
  useOffer(sectionKeys, productLinkHandlers(PRODUCT_LINKS));
  return (
    <div
      className="kit-shell"
      data-breadcrumb={groups.settings.breadcrumb ? 'on' : undefined}
      data-sidebar={sidebar === 'collapsed' ? 'collapsed' : undefined}>
      <aside id={SIDEBAR_ID} className="kit-sidebar">
        <div className="kit-sidebar-head">
          <a className="kit-sidebar-brand" href={routeHash({ section: 'start' })} title={START_TEXT.places.start}>
            {product.name}
            <Suspense fallback={null}>
              <HostProBadge history={history} />
            </Suspense>
          </a>
          <Suspense fallback={null}>
            <HostProBadge history={history} className="kit-sidebar-badge" decorative />
          </Suspense>
          <SidebarToggle
            collapsed={sidebar === 'collapsed'}
            onToggle={toggleSidebar}
            controls={SIDEBAR_ID}
            chord={bindings.get(TOGGLE_SIDEBAR)}
            mac={find.mac}
          />
        </div>
        <SidebarNav
          hash={hash}
          sections={sections}
          places={places}
          settings={groups.settings}
          onGroup={groups.setGroup}
          keyOf={id => shortcuts.bindings.get(`open:${id}`)}
          mac={find.mac}
        />
        <div className="kit-sidebar-foot">
          <Suspense fallback={null}>
            <HostProEntry
              history={history}
              className="kit-nav-item"
              labelClass="kit-nav-label"
              current={route.section === 'pro'}
            />
          </Suspense>
          <div className="kit-sidebar-foot-row">
            <a
              className="kit-nav-item"
              href={SETTINGS_DESTINATION.hash}
              aria-current={route.section === 'settings' ? 'page' : undefined}
              {...hintOf(sectionKeys, `open:${SETTINGS_DESTINATION.id}`, SETTINGS_DESTINATION.title)}>
              <SettingsIcon aria-hidden="true" />
              <span className="kit-nav-label">{SETTINGS_DESTINATION.title}</span>
            </a>
            {/* The site and the source on GitHub, links of the build (app/shell/SidebarLinks.tsx). */}
            <SidebarLinks />
          </div>
        </div>
      </aside>
      <div className="kit-shell-content">
        <Toolbar
          onFind={find.show}
          mac={find.mac}
          findRef={findButton}
          shortcut={findKey}
          trail={groups.settings.breadcrumb ? trailOf(hash, DESTINATIONS) : undefined}
          pro={
            <Suspense fallback={null}>
              <HostProEntry history={history} className="kit-toolbar-pro" />
            </Suspense>
          }
        />
        <main ref={main} className="kit-main" tabIndex={-1}>
          <Part
            route={route}
            history={history}
            theme={theme}
            settings={settings}
            frameKeys={shortcuts.frameKeys}
            shortcuts={shortcuts}
            sectionKeys={sectionKeys}
            shell={{
              breadcrumb: groups.settings.breadcrumb,
              setBreadcrumb: groups.setBreadcrumb,
              sidebar,
              setSidebar,
              paletteEscCloses: paletteChoiceOf(groups.settings, 'paletteEscCloses'),
              paletteCopyCloses: paletteChoiceOf(groups.settings, 'paletteCopyCloses'),
              setPaletteChoice: groups.setPaletteChoice,
            }}
            memory={memory}
          />
        </main>
      </div>
      <Palette
        open={find.open}
        onOpenChange={find.setOpen}
        source={behaviors.palette}
        context={context}
        recogniser={behaviors.recogniser}
        go={go}
        onClosed={find.closed}
        keyOf={id => shortcuts.bindings.get(id)}
        mac={find.mac}
        onCommand={id => targets.run(id)}
      />
      <OnboardingHost />
    </div>
  );
};

/** The «Pro» badge once the host is here (./shell/ProBadge.tsx): after the name; the collapsed sidebar's copy. */
const HostProBadge = ({
  history,
  className,
  decorative,
}: {
  history: () => Promise<HistoryHost>;
  className?: string;
  decorative?: boolean;
}): ReactElement | null => (
  <ProBadge host={use(history())} {...(className && { className })} {...(decorative && { decorative })} />
);

/** The «Pro» entry once the host is here (./shell/ProEntry.tsx): the sidebar's item above Settings, the toolbar's. */
const HostProEntry = ({
  history,
  className,
  labelClass,
  current,
}: {
  history: () => Promise<HistoryHost>;
  className: string;
  labelClass?: string;
  current?: boolean;
}): ReactElement | null => (
  <ProEntry
    host={use(history())}
    className={className}
    {...(labelClass && { labelClass })}
    {...(current !== undefined && { current })}
  />
);

const Part = ({
  route,
  history,
  theme,
  settings,
  frameKeys,
  shortcuts,
  sectionKeys,
  shell,
  memory,
}: ShellProps & {
  frameKeys?: FrameKeys;
  shortcuts?: Shortcuts;
  sectionKeys?: SectionKeys;
  shell?: ShellChoices;
  memory?: SettingsProps['memory'];
}): ReactElement => {
  const host = use(history());
  // The tab's title and icon say the project its address names (./shell/useTabProject.ts).
  useTabProject(route);
  // Whether the edition in force has scratch files (D34), the editor's profiles and a project's settings (D39),
  // restoring from a project's local history (D96), comparing a point with the previous one, putting labels in it,
  // following a file across the page's renames and folding the copies of one action (D96, supplement), choosing a
  // project's mark, and an open project's links (project-links), followed while the page is open.
  const {
    scratches,
    editorProfiles,
    projectEditorSettings,
    openFiles,
    historyRestore,
    historyComparePrevious,
    historyLabels,
    historyAcrossRenames,
    historyGroups,
    projectMarkChoice,
    projectLinkList,
    projectWithoutFolder,
    projectFromOpenTabs,
    projectParts,
    projectOwnSettings,
    projectTabGroup,
    projectFolderTree,
    terminalAttention,
  } = useHostEdition(host);
  // Step 25: the Terminal section once opened here stays, hidden, while its notifications need it (its last address).
  const onTerminal = route.section === 'terminal';
  const keepTerminal = useTerminalKeptAlive(terminalBehaviors.keepAlive, terminalAttention, settings.store);
  const [lastTerminal, setLastTerminal] = useState<Route | null>(null);
  useEffect(() => {
    if (onTerminal) setLastTerminal(route);
    else if (!keepTerminal) setLastTerminal(null);
  }, [onTerminal, keepTerminal, route]);
  const terminalRoute = onTerminal ? route : keepTerminal ? lastTerminal : null;
  // "New scratch file" from any section (D38): the Projects section opens its language popup — at once when it is
  // the section shown, on arrival otherwise; the intent goes in the page's memory, not in the address (F6).
  const onProjects = route.section === 'projects';
  useOffer(sectionKeys, {
    [NEW_SCRATCH]:
      scratches &&
      (() => {
        ask(NEW_SCRATCH);
        if (!onProjects) go(routeHash({ section: 'projects' }));
      }),
  });
  // "New project…" from any section (project-entity): its page, where the edition makes projects without a folder.
  useOffer(sectionKeys, {
    [NEW_PROJECT]: projectWithoutFolder && (() => go(routeHash({ section: 'projects', newProject: true }))),
  });
  // The tool palette over the Terminal and Projects sections (scratch files included): offered there only; focus goes
  // back where it was when it closes (the terminal's or the editor's frame).
  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolsLoaded, setToolsLoaded] = useState(false);
  const beforeTools = useRef<HTMLElement | null>(null);
  useOffer(sectionKeys, {
    [TOOL_PALETTE]:
      (onProjects || onTerminal) &&
      (() => {
        if (toolsOpen) return;
        const active = document.activeElement;
        beforeTools.current = active instanceof HTMLElement && active !== document.body ? active : null;
        setToolsLoaded(true);
        setToolsOpen(true);
      }),
  });
  const toolsClosed = (went: boolean): void => {
    const back = beforeTools.current;
    beforeTools.current = null;
    if (went || !back?.isConnected) return;
    back.focus({ preventScroll: true });
    if (!(back instanceof HTMLIFrameElement)) return;
    back.contentWindow?.focus();
    // The terminal page gives its pane the keyboard when told (shared/terminalProtocol.ts).
    if (back.src.includes(`/${TERMINAL_PAGE}`))
      back.contentWindow?.postMessage({ type: 'terminal/focus' } satisfies ToTerminal, location.origin);
  };
  // «Compare code»'s composition root (compare/behaviors.ts): in this lazy chunk, so a new tab never loads it.
  const compare = useMemo(() => compareBehaviors(window), []);
  // The editor's settings (editorSettings/behaviors.ts, D39): one for the page, every editor and Settings → Editor —
  // with what the edition in force names for the profiles and a project's settings.
  const editorBase = useMemo(() => editorSettingsBehaviors(), []);
  // The font settings (D94): Settings → Appearance → Fonts keeps them; main.tsx paints them on the page.
  const fonts = useMemo(() => fontSettingsStore(), []);
  const editorSettings = useMemo(
    () => withEdition(editorBase, { profiles: editorProfiles, projectSettings: projectEditorSettings }),
    [editorBase, editorProfiles, projectEditorSettings],
  );
  // «Increase / Decrease / Reset editor font size» (D94): the Default set's «Code font size», from any section.
  useOffer(sectionKeys, {
    [EDITOR_FONT_BIGGER]: () => void stepFontSize(editorBase.store, 'bigger').catch(() => undefined),
    [EDITOR_FONT_SMALLER]: () => void stepFontSize(editorBase.store, 'smaller').catch(() => undefined),
    [EDITOR_FONT_RESET]: () => void stepFontSize(editorBase.store, 'reset').catch(() => undefined),
  });
  // The Pro notices of every part (seam `ProNotice`) and where their action leads (seam `Purchase`), as the build's
  // roots name them.
  const notices = useMemo(() => proNoticeEnvironment({ source: { id: host.editionSource }, navigate: go }), [host]);
  return (
    <ProNoticeProvider value={notices}>
      {route.section === 'compare' && (
        <ComparePage behaviors={compare} frameKeys={frameKeys} editorSettings={editorSettings} keys={sectionKeys} />
      )}
      {route.section === 'tools' && <ToolsPage toolId={route.tool} history={host} />}
      {route.section === 'projects' && (
        <Suspense fallback={null}>
          <ProjectsSection
            route={route}
            frameKeys={frameKeys}
            scratches={scratches}
            openFiles={openFiles}
            historyRestore={historyRestore}
            comparePrevious={historyComparePrevious}
            historyLabels={historyLabels}
            historyAcrossRenames={historyAcrossRenames}
            historyGroups={historyGroups}
            projectMarkChoice={projectMarkChoice}
            projectLinkList={projectLinkList}
            projectWithoutFolder={projectWithoutFolder}
            projectFromOpenTabs={projectFromOpenTabs}
            projectParts={projectParts}
            projectOwnSettings={projectOwnSettings}
            projectTabGroup={projectTabGroup}
            projectFolderTree={projectFolderTree}
            keys={sectionKeys}
            editorSettings={editorSettings}
          />
        </Suspense>
      )}
      {terminalRoute && (
        <Suspense fallback={null}>
          <TerminalSection route={terminalRoute} frameKeys={frameKeys} keys={sectionKeys} shown={onTerminal} />
        </Suspense>
      )}
      {route.section === 'settings' && (
        <SettingsPage
          {...settings}
          theme={theme}
          history={host}
          shortcuts={shortcuts}
          shell={shell}
          editorSettings={editorSettings}
          fonts={fonts}
          {...(route.area && { area: route.area })}
          {...(route.setting && { setting: route.setting })}
          {...(memory && { memory })}
        />
      )}
      {route.section === 'history' && <HistoryPage host={host} />}
      {route.section === 'pro' && (
        <ProPage host={host} {...(settings.plans && { plans: settings.plans })} wanted={route.plans === true} />
      )}
      {toolsLoaded && (
        <Suspense fallback={null}>
          <ToolPalette
            open={toolsOpen && (onProjects || onTerminal)}
            onOpenChange={setToolsOpen}
            history={host}
            go={go}
            onClosed={toolsClosed}
            mac={sectionKeys?.mac ?? isMac()}
            escCloses={shell?.paletteEscCloses ?? true}
            copyCloses={shell?.paletteCopyCloses ?? true}
          />
        </Suspense>
      )}
    </ProNoticeProvider>
  );
};

/** The part without the shell; Settings still opens the tab chosen last (the shell's settings, read here). */
export const Bare = (props: ShellProps): ReactElement => {
  const { settings, setSettingsArea } = useShellSettings(props.settings.store);
  const memory = useMemo(
    () => ({ area: settings.settingsArea, remember: setSettingsArea }),
    [settings.settingsArea, setSettingsArea],
  );
  return (
    <main className="kit-bare">
      <Part {...props} memory={memory} />
      <OnboardingHost />
    </main>
  );
};

export default Shell;
