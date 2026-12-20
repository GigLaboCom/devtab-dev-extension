/**
 * Settings — also the extension's options page (the manifest's `options_ui` opens `?options#/settings`, in a tab or in
 * Chrome's dialog without the app's frame: src/options). It needs nothing of the frame around it.
 *
 * One list of definitions (app/settings/catalog.ts) makes the page: tabs by area, each of small titled blocks; the
 * search at the top finds a setting in any tab; the finder ("Find a tool or section…") finds the same settings. The
 * areas, in order — a tab is shown when one of its blocks is drawn here:
 *
 *   General               what a new tab opens (only when the build is the New Tab page, src/newTab); "Copy
 *                         automatically after generating" (app/tools/ToolSettings.tsx — only while the edition has
 *                         automatic copying, D24; without it, only in a build whose Pro notice draws its row,
 *                         src/proNotice)
 *   Start page            generated from the parts (seam `StartPart`): the rows in the user's order, then the options
 *                         (app/settings/StartPageBlocks.tsx; this page names no part)
 *   Appearance            the theme (the only place it is chosen); the sidebar expanded or collapsed and the
 *                         breadcrumb (where the shell draws the page)
 *   Editor                how the editors indent and show code, generally and by language, the profiles (Pro) —
 *                         app/settings/EditorSettingsGroup.tsx, D39; and what a project decides (its own profile, its
 *                         `.editorconfig`), said where it is chosen; «Code navigation» in a project's files (Off / By
 *                         name, D64 — src/editorSettings/navigation.ts); «Code completion» among the general rows, in
 *                         every editor (Off / Words, D66 — src/editorSettings/completion.ts)
 *   Shortcuts             the user's keyboard shortcuts for every action (ShortcutSettings.tsx)
 *   Projects & Companion  the connection, the page's own settings for a file that arrives, and what the companion
 *                         decides — shown with the command that changes it, never set from here
 *                         (app/settings/companion/, a chunk of its own)
 *   Terminal              the terminal's position (in Pro chosen here, D81; otherwise the commands, and lowering it),
 *                         the mouse and the clipboard's permission, the keys, the display, what closing a terminal does
 *                         (app/settings/terminal/, a chunk of its own; the settings are src/terminal/settings.ts)
 *   History & data        the tool history (D17, app/history/HistorySettings.tsx; one sentence where the edition has
 *                         none, D25) and "Your data": what is stored and what is not
 *   About                 the version, and the product's links of the build (app/settings/AboutBlock.tsx)
 *
 * The licence and the Pro plans are not a tab: they are the Pro page (app/sections/ProPage.tsx, `#/pro`); the search
 * still finds them and leads there.
 *
 * Addresses: `#/settings/<area>` is a tab; `#/settings` opens the tab chosen last (the shell's settings), or the first;
 * `#/settings/<area>/<setting>` opens the tab, scrolls to the setting, marks it for a moment and takes the setting off
 * the address. A tab is chosen in place (the address is replaced, not added to the tab's history).
 *
 * Everything here is a setting, kept in chrome.storage.local; nothing the user types into the start page — or into
 * this page's search — is. What the tools keep is the tool history, in this browser's IndexedDB (D17) — in a build
 * that has it.
 */
import { replaceRoute } from '../route';
import { BLOCK_RENDERERS } from '../settings/blocks';
import {
  FOUND_MS,
  SETTINGS_BLOCKS,
  areaOf,
  areaTitle,
  areasShown,
  blockDrawn,
  entryHash,
  excludedHere,
  settingEntries,
  settingsHash,
} from '../settings/catalog';
import { searchSettings } from '../settings/search';
import { SettingsSearch } from '../settings/SettingsSearch';
import { SETTINGS_TEXT } from '../settings/settingsText';
import { useHostEdition, useLicenceState } from '../useHostEdition';
import { isNewTabPage } from '@src/newTab/override';
import { ProNotice, useProShows } from '@src/proNotice/ProNotice';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@workspace/ui/tabs';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BlockContext, ShellChoices } from '../settings/blocks';
import type { SettingEntry, SettingsAreaId, SettingsContext, SettingsFeature } from '../settings/catalog';
import type { PlansChoice } from '../settings/PlansPart';
import type { SettingMatch } from '../settings/search';
import type { TerminalSettingsSeams } from '../settings/terminal/link';
import type { Shortcuts } from '../shell/useShortcuts';
import type { PermissionsApi } from '../useStart';
import type { ThemePref } from '@extension/theme';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { HistoryHost } from '@src/history/behaviors';
import type { NewTabOverride } from '@src/newTab/override';
import type { CompanionLink } from '@src/projects/companionLink';
import type { FontSettingsStore } from '@src/shared/fonts/store';
import type { StartPart } from '@src/start/part';
import type { StartState } from '@src/start/settings';
import type { StartStoreDeps } from '@src/start/store';
import type { ReactElement } from 'react';

export type { ShellChoices } from '../settings/blocks';

export interface SettingsProps {
  state: StartState;
  /** The optional permissions Chrome holds now. */
  held: ReadonlySet<string>;
  parts: readonly StartPart[];
  store: StartStoreDeps;
  permissions: PermissionsApi;
  theme: { pref: ThemePref; onChange: (pref: ThemePref) => void };
  /** The build's New Tab override: whether a new tab is ours, so "A new tab opens" means something. */
  newTab: NewTabOverride;
  history: HistoryHost;
  /** The Pro plans (src/plans), loaded when the Pro page draws them (passed through to it); the same promise on every call. */
  plans?: () => Promise<PlansChoice>;
  /** The user's shortcuts (the shell's); absent where the page is drawn without them. */
  shortcuts?: Shortcuts;
  /** The shell's own choices (the sidebar, the breadcrumb); absent where the page is drawn without the shell. */
  shell?: ShellChoices;
  /** The editor's settings (the shell's composition root); absent: no Editor block. */
  editorSettings?: EditorSettingsBehaviors;
  /** The tab and the setting the address names (`#/settings/<area>/<setting>`). */
  area?: string;
  setting?: string;
  /** Which tab was chosen last, and how to remember the next (the shell's settings); absent: none is remembered. */
  memory?: { area?: string; remember: (area: string) => void };
  /** Makes the link to the companion (tests give a fake); default: Chrome's (src/projects/companionLink.ts). */
  companion?: () => CompanionLink;
  /** Settings → Terminal's link to the companion's terminal and the clipboard's permission; default: Chrome's. */
  terminal?: TerminalSettingsSeams;
  /** Where the font settings are kept (D94, src/shared/fonts); absent: Appearance → Fonts is not drawn. */
  fonts?: FontSettingsStore;
}

/** How long the page looks for a setting whose block is still on its way (a chunk, a promise). */
const LOOK_MS = 3_000;

/** Where a block draws the setting: the first of its selectors found, lifted to the row it stands in. */
export const locate = (panel: ParentNode, entry: SettingEntry): HTMLElement | null => {
  for (const selector of entry.anchor) {
    const found = panel.querySelector<HTMLElement>(selector);
    if (found) return found.closest<HTMLElement>('.kit-settings-row, .theme-field') ?? found;
  }
  return null;
};

/** Scrolls to the setting, marks it for a moment and puts the focus on it (Tab goes on into its controls). */
const reveal = (element: HTMLElement): (() => void) => {
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  element.scrollIntoView?.({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex', '-1');
  element.focus({ preventScroll: true });
  element.setAttribute('data-found', '');
  const timer = setTimeout(() => element.removeAttribute('data-found'), FOUND_MS);
  return () => clearTimeout(timer);
};

export const SettingsPage = (props: SettingsProps): ReactElement => {
  const { newTab, history, parts, shell, shortcuts, editorSettings, memory } = props;
  // What the edition in force offers, followed while the page is open.
  const {
    included,
    automaticCopying,
    editorProfiles,
    projectEditorSettings,
    projectTabGroup,
    projectOpenTab,
    terminalLayoutPresets,
    terminalSwitchInPage,
    terminalKeepOnClose,
    terminalRestoreAfterClose,
    terminalAttention,
  } = useHostEdition(history);
  const licence = useLicenceState(history);
  const features = useMemo(
    () => ({
      history: included,
      automaticCopying,
      editorProfiles: editorProfiles.included,
      projectEditorSettings: projectEditorSettings.included,
    }),
    [included, automaticCopying, editorProfiles, projectEditorSettings],
  );
  const newTabOurs = isNewTabPage(newTab);
  // Where the edition has no automatic copying, its block is drawn only when the build's Pro notice draws its place.
  const autoCopyNoticed = useProShows('automaticCopying', 'settings-general') === 'notice';
  const context = useMemo<SettingsContext>(
    () => ({
      has: {
        newTab: newTabOurs,
        shell: !!shell,
        editor: !!editorSettings,
        shortcuts: !!shortcuts,
        licence: licence !== undefined,
      },
      features,
      noticed: { automaticCopying: autoCopyNoticed },
    }),
    [newTabOurs, shell, editorSettings, shortcuts, licence, features, autoCopyNoticed],
  );
  const entries = useMemo(() => settingEntries(parts), [parts]);
  const shown = useMemo(() => areasShown(context), [context]);

  // The tab: the address's, else the one chosen last, else the first.
  const asked = shown.find(a => a === props.area);
  const area: SettingsAreaId = asked ?? shown.find(a => a === memory?.area) ?? shown[0]!;
  const remember = memory?.remember;
  useEffect(() => {
    if (asked) remember?.(asked);
  }, [asked, remember]);

  const [query, setQuery] = useState('');
  // A setting found that the edition in force leaves out: its Pro notice (place `settings-search`) over the tabs.
  const [status, setStatus] = useState<{ feature: SettingsFeature; title: string } | null>(null);
  const matches = useMemo(() => searchSettings(query, context, parts), [query, context, parts]);

  // A setting in the address: open its tab, take the setting off the address, then find it on the page.
  const [jump, setJump] = useState<{ entry: SettingEntry; at: number } | null>(null);
  useEffect(() => {
    if (!props.setting) return;
    const entry = entries.find(e => e.id === props.setting);
    replaceRoute(settingsHash(entry ? areaOf(entry) : props.area));
    if (entry) setJump({ entry, at: Date.now() });
  }, [props.setting, props.area, entries]);

  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!jump) return;
    const { entry } = jump;
    setStatus(excludedHere(entry, context) && entry.feature ? { feature: entry.feature, title: entry.title } : null);
    let undo: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();
    const look = (): void => {
      const element = panel.current && locate(panel.current, entry);
      if (element) undo = reveal(element);
      else if (Date.now() - started < LOOK_MS) timer = setTimeout(look, 50);
    };
    look();
    return () => {
      clearTimeout(timer);
      undo?.();
    };
    // The context may change while the page looks (the edition read late): the search is not started again for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump]);

  const choose = (match: SettingMatch): void => {
    setQuery('');
    replaceRoute(entryHash(match.entry));
  };

  // At a narrow width the tabs scroll: the chosen one is kept in view — when it is chosen, and when the window narrows.
  const list = useRef<HTMLDivElement>(null);
  const keepInView = useCallback(() => {
    const box = list.current;
    const tab = box?.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
    if (!box || !tab) return;
    if (tab.offsetLeft < box.scrollLeft) box.scrollLeft = tab.offsetLeft;
    else if (tab.offsetLeft + tab.offsetWidth > box.scrollLeft + box.clientWidth)
      box.scrollLeft = tab.offsetLeft + tab.offsetWidth - box.clientWidth;
  }, []);
  const searching = query.trim() !== '';
  useLayoutEffect(keepInView, [area, searching, keepInView]);
  useEffect(() => {
    const box = list.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(keepInView);
    observer.observe(box);
    return () => observer.disconnect();
  }, [searching, keepInView]);

  const terminalEdition = useMemo(
    () => ({
      switchInPage: terminalSwitchInPage,
      keepOnClose: terminalKeepOnClose,
      restoreAfterClose: terminalRestoreAfterClose,
      attention: terminalAttention,
    }),
    [terminalSwitchInPage, terminalKeepOnClose, terminalRestoreAfterClose, terminalAttention],
  );

  const blockContext: BlockContext = {
    ...props,
    features,
    projectTabGroup,
    projectOpenTab,
    terminalLayoutPresets,
    terminalEdition,
    ...(licence !== undefined && { licence }),
  };

  return (
    <section className="kit-section" aria-labelledby="settings-title" data-page="settings" data-area={area}>
      <header className="kit-section-head">
        <div>
          <h1 id="settings-title" className="kit-section-title">
            {SETTINGS_TEXT.title}
          </h1>
          <p className="kit-section-hint">{SETTINGS_TEXT.hint}</p>
        </div>
      </header>
      <SettingsSearch
        query={query}
        onQuery={text => {
          setQuery(text);
          setStatus(null);
        }}
        matches={matches}
        onChoose={choose}
      />
      {status && (
        <p className="kit-settings-hint kit-settings-search-none" role="status" data-settings-status="">
          <ProNotice feature={status.feature} place="settings-search" title={status.title} />
        </p>
      )}
      {!searching && (
        <Tabs
          value={area}
          onValueChange={next => {
            setStatus(null);
            replaceRoute(settingsHash(next));
          }}
          className="kit-settings-tabbed">
          <TabsList ref={list} variant="line" aria-label={SETTINGS_TEXT.areasLabel} className="kit-settings-tabs">
            {shown.map(a => (
              <TabsTrigger key={a} value={a} data-area={a}>
                {areaTitle(a)}
              </TabsTrigger>
            ))}
          </TabsList>
          {shown.map(a => (
            <TabsContent key={a} value={a} ref={a === area ? panel : undefined} className="kit-settings">
              {a === area &&
                SETTINGS_BLOCKS.filter(b => b.area === a && blockDrawn(b, context)).map(b => (
                  <Fragment key={b.id}>{BLOCK_RENDERERS[b.id](blockContext)}</Fragment>
                ))}
            </TabsContent>
          ))}
        </Tabs>
      )}
      <p className="kit-settings-hint" data-settings-credit="">
        {SETTINGS_TEXT.credit.by}{' '}
        <a href="https://giglabo.com" target="_blank" rel="noopener noreferrer">
          GigLabo
        </a>
      </p>
    </section>
  );
};
