/**
 * The terminal page (the Terminal section's iframe from step 13; opened by its address it works alone): starts the
 * terminal module on its canvas, in the page's theme, and takes the placeholder away once the module has painted its
 * first frame; a browser without graphics for it, and a module that fails before that frame, are told to the section,
 * which says so in the workspace's place (src/shared/graphics.ts). It follows the theme through chrome.storage itself:
 * a new theme reaches the module as its palette, without a reload. In the section it loads the module only for the
 * workspace (./section.tsx: the section's states, its messages, `terminalLastSeen`, the panes' sessions and the
 * keyboard); opened by its address it is the same page with no section to speak to. The module's events go to the
 * section and on the window for the page's parts (`moduleEvents.ts`); the words the module draws come in the page's
 * language (`moduleTexts`). The terminal settings (./settings.ts) and the shortcuts' registry are followed here and
 * handed to the section, with the layout between visits (the composition root's store, holders and restore policy),
 * whether the line about the sessions' lifetime was closed, and the clipboard's seams from the composition root
 * (./behaviors.ts: `ClipboardReader`, `ClipboardPermission`), and what the terminal's attention takes of the browser
 * (step 25: Web Notifications, Web Audio, the BroadcastChannel, the port to the service worker, the page's Chrome tab;
 * the seams `AttentionView` and `AttentionPolicy`).
 */
import './terminal.css';
import { noticesSeenKeeper } from './attention/seen';
import { terminalBehaviors } from './behaviors';
import { terminalConnection } from './connection';
import { holdFocusUntilGiven } from './frameFocus';
import { toldHelp } from './help/told';
import { toldLifetime } from './layout/told';
import { passOnModuleEvent } from './moduleEvents';
import { FALLBACK_PALETTE, paletteFor } from './palette';
import { projectHash, projectStart, projectStorage } from './projectPanel';
import { closedStack } from './reopen';
import { startSection } from './section';
import { DEFAULT_TERMINAL_SETTINGS, saveTerminalSettings, watchTerminalSettings } from './settings';
import { TERMINAL_TEXT, fileManagerName, moduleTexts } from './text';
import { createDebug } from '@extension/logger';
import { loadTerminalModule } from '@extension/terminal-wasm/host';
import { editionSource } from '@src/edition';
import { editionFor } from '@src/edition/inForce';
import { startLanguage } from '@src/i18n/boot';
import { whenTextReady } from '@src/i18n/text';
import { createToasts } from '@src/shared/attentionToasts';
import { ATTENTION_CHANNEL } from '@src/shared/attentionWire';
import { DESTINATIONS } from '@src/shared/destinations';
import { installChromeDiagnostics } from '@src/shared/diagnostics/install';
import { fontSettingsStore } from '@src/shared/fonts/behaviors';
import { applyFonts } from '@src/shared/fonts/store';
import { NoGraphicsError, requireGraphics, watchModuleStart } from '@src/shared/graphics';
import { isMac } from '@src/shared/keys';
import { APP_PAGE } from '@src/shared/pages';
import {
  TERMINAL_LAST_SEEN_KEY,
  homeOfTerminalPage,
  memoryOfTerminalPage,
  projectNameOfTerminalPage,
  projectOfTerminalPage,
} from '@src/shared/terminalProtocol';
import { applyTheme, watchTheme } from '@src/shared/theme/store';
import { shortcutActions, suggestedKeys } from '@src/shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings } from '@src/shortcuts/bindings';
import { watchShortcuts } from '@src/shortcuts/store';
import { TOOL_CATALOGUE } from '@src/tools/catalogue';
import { codeFontLoader } from '@workspace/dna/code-font-files';
import { codeFont } from '@workspace/dna/code-fonts';
import { followLayout } from '@workspace/ui/keys';
import type { KeysSource, SettingsSource, TerminalSection } from './section';
import type { TerminalSettings } from './settings';
import type { ModuleOptions, TerminalModule, TerminalPalette } from '@extension/terminal-wasm';
import type { KeyChord } from '@src/shared/keys';
import type { ShortcutSettings } from '@src/shortcuts/bindings';

const debug = createDebug('extension:terminal');

/** All panes' history together (the overview's HISTORY_BUDGET_BYTES: 16 full histories 199 wide took 670 MB). */
const HISTORY_BUDGET_BYTES = 268_435_456;

// The page's records, and what nobody caught here, wait in the session area for the companion (src/shared/
// diagnostics). The contract has no context of its own for this page yet, so they go as the editor page's.
installChromeDiagnostics('viewer', window, window);

const placeholder = (): HTMLElement | null => document.getElementById('placeholder');

const language = startLanguage({ area: chrome.storage.local, win: window, root: document.documentElement })
  .catch(error => debug.warn('pick the language', error))
  .then(() => {
    const element = placeholder();
    if (element && !element.hidden) element.textContent = TERMINAL_TEXT.loading;
  });

// ---- The terminal settings, followed from the first read on ---------------------------------------------------------
const settingsListeners = new Set<() => void>();
let settingsNow: TerminalSettings = DEFAULT_TERMINAL_SETTINGS;
const settingsRead = watchTerminalSettings(
  { area: chrome.storage.local, onChanged: chrome.storage.onChanged },
  next => {
    settingsNow = next;
    for (const listener of [...settingsListeners]) listener();
  },
).catch(error => debug.warn('read the terminal settings', error));
const settings: SettingsSource = {
  current: () => settingsNow,
  subscribe: listener => {
    settingsListeners.add(listener);
    return () => settingsListeners.delete(listener);
  },
  save: change => saveTerminalSettings(chrome.storage.local, change),
};

// ---- The terminal actions' keys: the shortcuts' registry, as every page of ours resolves it
// --------------------------
const mac = isMac();
followLayout(window, mac, true);
const ACTIONS = shortcutActions(DESTINATIONS, suggestedKeys(TOOL_CATALOGUE));
const terminalOnly = (map: ReadonlyMap<string, KeyChord>): ReadonlyMap<string, KeyChord> =>
  new Map([...map].filter(([id]) => id.startsWith('terminal:')));
const keysOf = (stored: ShortcutSettings): ReturnType<KeysSource['current']> => {
  const resolved = resolveBindings(ACTIONS, stored, mac);
  return { direct: terminalOnly(resolved.bindings), after: terminalOnly(resolved.after) };
};
let keysNow = keysOf(DEFAULT_SHORTCUTS);
const keysListeners = new Set<() => void>();
void watchShortcuts({ area: chrome.storage.local, onChanged: chrome.storage.onChanged }, stored => {
  keysNow = keysOf(stored);
  for (const listener of [...keysListeners]) listener();
}).catch(error => debug.warn('read the shortcuts', error));
const keys: KeysSource = {
  current: () => keysNow,
  subscribe: listener => {
    keysListeners.add(listener);
    return () => keysListeners.delete(listener);
  },
};

const options = (palette: TerminalPalette): ModuleOptions => ({
  fontSize: settingsNow.fontSize,
  palette,
  texts: moduleTexts(),
  rightButton: settingsNow.rightButton,
  mac,
  historyBudgetBytes: HISTORY_BUDGET_BYTES,
  minimumContrast: settingsNow.minimumContrast,
  boldIsBright: settingsNow.boldIsBright,
});

/** The section's side of the page, once started (the module's events go to it). */
let section: TerminalSection | null = null;

/** `stopped`: the module started, and failed before its first frame. */
const main = async (stopped: (error: unknown) => void): Promise<TerminalModule> => {
  await requireGraphics(window);
  // The module loads while the theme and the settings are read; a theme changed after it started reaches it at once.
  const loading = loadTerminalModule();
  // watchTheme calls back with the theme before it resolves; the fallback only stands until then.
  const live: { palette: TerminalPalette; module?: TerminalModule } = { palette: FALLBACK_PALETTE.light };
  await watchTheme({ area: chrome.storage.local, onChanged: chrome.storage.onChanged, win: window }, ({ theme }) => {
    applyTheme(document.documentElement, theme);
    live.palette = paletteFor(theme);
    live.module?.setOptions({ palette: live.palette });
  });
  await settingsRead;
  const module = await loading;
  // The code font (D94), the editor's family: given before `start` it is drawn from the first frame; a change later
  // measures the cells again and resizes the panes. Only the latest choice reaches the module.
  const fontFile = codeFontLoader();
  let fontTicket = 0;
  const useCodeFont = (id: string): Promise<void> => {
    const ticket = ++fontTicket;
    return fontFile(id)
      .catch((error: unknown) => {
        debug.warn('load the code font', error);
        return { family: codeFont(undefined).family, bytes: undefined };
      })
      .then(font => {
        if (ticket === fontTicket) module.setCodeFont(font.family, font.bytes);
      })
      .catch((error: unknown) => debug.warn('use the code font', error));
  };
  let first: Promise<void> | undefined;
  await fontSettingsStore()
    .watch(prefs => {
      applyFonts(document.documentElement, prefs);
      const using = useCodeFont(prefs.codeFamily);
      first ??= using;
    })
    .catch(error => debug.warn('follow the font settings', error));
  await first;
  const started = watchModuleStart(window, stopped);
  module.start(options(live.palette), event => {
    if (event.name === 'ready') {
      started();
      placeholder()?.setAttribute('hidden', '');
    }
    section?.onModuleEvent(event);
    passOnModuleEvent(window, event);
  });
  live.module = module;
  await language;
  // The words in the page's language, once it is known.
  module.setOptions({ texts: moduleTexts() });
  return module;
};

// ---- The Terminal section (step 13) -----------------------------------------------------------------------------
// The page follows the companion's terminal over its own connection and shows the section's state; the module (main
// above) starts the first time the workspace is shown. The stand-in states follow the theme too, without the module.
void watchTheme({ area: chrome.storage.local, onChanged: chrome.storage.onChanged, win: window }, ({ theme }) =>
  applyTheme(document.documentElement, theme),
).catch(error => debug.warn('follow the theme', error));
// The page's font settings the same way (D94): its code font and its interface text size.
void fontSettingsStore()
  .watch(prefs => applyFonts(document.documentElement, prefs))
  .catch(error => debug.warn('follow the font settings', error));
const connection = terminalConnection();
/** A project's terminal panel (the Projects section, `?project=<id>`; ./projectPanel.ts), or the Terminal section's page. */
const project = projectOfTerminalPage(location.search);
/** The key its layouts are kept under: the folder's (shared), or the project's own copy (`&memory=`, project-settings). */
const memory = project ? memoryOfTerminalPage(location.search, project) : null;
/** The Chrome tab's sessionStorage as this page keeps its own in it: the project's keys apart. */
const tabStorage = project ? projectStorage(sessionStorage, project) : sessionStorage;
const edition = editionSource({ chrome });
const parent = window.parent === window ? null : window.parent;
// In a frame the page takes the keyboard only when it is given it — before the module, whose window focuses itself.
if (parent) holdFocusUntilGiven({ win: window });
/** Step 21: a link's tab — a new Chrome tab in front, with no opener; `chrome.tabs.create` needs no permission for it. */
const openTab = (url: string): void =>
  void chrome.tabs.create({ url, active: true }).catch((error: unknown) => debug.warn('open a tab', error));
void language
  .then(() => whenTextReady())
  .then(() => {
    section = startSection({
      backend: terminalBehaviors.backend(connection),
      start: () => connection.start(),
      switchInPage: {
        current: () => editionFor(edition.current()).terminalSwitchInPage,
        subscribe: listener => edition.subscribe(() => listener()),
      },
      edition: { current: () => editionFor(edition.current()) },
      editionSource: edition.id,
      startModule: stopped =>
        main(stopped).catch(error => {
          // What the browser lacks is not the extension's error: the section notes it.
          if (!(error instanceof NoGraphicsError)) debug.error('start the terminal', error);
          throw error;
        }),
      post: message => parent?.postMessage(message, location.origin),
      keep: seen => void chrome.storage.local.set({ [TERMINAL_LAST_SEEN_KEY]: seen }),
      write: text => navigator.clipboard.writeText(text),
      root: document.getElementById('section')!,
      win: window,
      parent,
      hidePlaceholder: () => placeholder()?.setAttribute('hidden', ''),
      mac,
      settings,
      keys,
      closed: closedStack(tabStorage),
      tabStorage,
      ...(project && {
        shellStart: projectStart(project),
        // «Go to terminal»: the project the panel is shown on, and the folder (project-parts §4.11).
        homeHash: projectHash(project, homeOfTerminalPage(location.search)),
      }),
      // One session, many views: what this page shows is told to the others, and where it is.
      views: terminalBehaviors.views,
      place: project
        ? { kind: 'project', project, name: projectNameOfTerminalPage(location.search) ?? project }
        : { kind: 'terminal' },
      shellExit: terminalBehaviors.shellExit,
      closePolicy: terminalBehaviors.closePolicy,
      layout: {
        store: memory ? terminalBehaviors.projectLayouts(memory) : terminalBehaviors.layouts,
        holders: terminalBehaviors.holders,
        policy: terminalBehaviors.restore,
        ...(project && terminalBehaviors.projectShape && { shape: terminalBehaviors.projectShape }),
        ...(project && { others: true }),
      },
      toldLifetime: toldLifetime({
        area: chrome.storage.local,
        onChanged: chrome.storage.onChanged,
        warn: (what, error) => debug.warn(what, error),
      }),
      // The terminal's help: its first line, until closed.
      toldHelp: toldHelp({
        area: chrome.storage.local,
        onChanged: chrome.storage.onChanged,
        warn: (what, error) => debug.warn(what, error),
      }),
      warn: (what, error) => debug.warn(what, error),
      clipboardReader: terminalBehaviors.clipboardReader,
      clipboardPermission: terminalBehaviors.clipboardPermission,
      logCopy: record => debug.log('copy with the keys', record),
      // Step 21: links in the output.
      links: {
        gesture: terminalBehaviors.linkGesture(mac),
        addressOpener: terminalBehaviors.addressOpener,
        placement: terminalBehaviors.pathOpenPlacement({ openTab, appUrl: chrome.runtime.getURL(APP_PAGE) }),
        imagePlacement: terminalBehaviors.imagePlacement({ openTab, appUrl: chrome.runtime.getURL(APP_PAGE) }),
        // D102: «Show in Projects» — a project's panel shows it on its own page, else a new tab of Projects.
        projectPlacement: terminalBehaviors.projectPlacement({
          openTab,
          appUrl: chrome.runtime.getURL(APP_PAGE),
          panel: project ? { folder: project, home: homeOfTerminalPage(location.search) } : null,
          post: message => parent?.postMessage(message, location.origin),
          now: () => performance.now(),
        }),
        openTab,
        fileManager: () => fileManagerName(),
      },
      // Opened on the sessions' place (the section's address `#/terminal/sessions`, step 23).
      ...(location.hash === '#sessions' && { initialPlace: 'sessions' as const }),
      // Step 25: a program's call for attention.
      attention: {
        view: terminalBehaviors.attentionView,
        policy: terminalBehaviors.attentionPolicy,
        ...(typeof Notification !== 'undefined' && { notifications: Notification }),
        ...(typeof AudioContext !== 'undefined' && { audio: AudioContext }),
        broadcast: () => new BroadcastChannel(ATTENTION_CHANNEL),
        runtime: chrome.runtime,
        currentTab: async () => {
          const tab = await chrome.tabs.getCurrent();
          return tab?.id === undefined ? null : { tabId: tab.id, windowId: tab.windowId };
        },
        front: async (tabId, windowId) => {
          await chrome.tabs.update(tabId, { active: true });
          await chrome.windows.update(windowId, { focused: true });
        },
        keepSeen: noticesSeenKeeper(chrome.storage.local, (what, error) => debug.warn(what, error)),
        toasts: go =>
          createToasts({
            doc: document,
            go,
            words: () => ({
              go: TERMINAL_TEXT.attention.go,
              close: TERMINAL_TEXT.attention.close,
              more: TERMINAL_TEXT.attention.more,
            }),
          }),
      },
    });
  })
  .catch(error => debug.error('start the terminal section', error));
