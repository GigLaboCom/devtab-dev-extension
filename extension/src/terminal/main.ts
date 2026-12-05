/**
 * The terminal page (the Terminal section's iframe from step 13; opened by its address it works alone): starts the
 * terminal module on its canvas, in the page's theme, and takes the placeholder away once the module has painted its
 * first frame. It follows the theme through chrome.storage itself: a new theme reaches the module as its palette, without
 * a reload. In the section it loads the module only for the workspace (./section.tsx: the section's states, its messages,
 * `terminalLastSeen`); opened by its address it is the same page with no section to speak to. The module's events go
 * to the section and on the window for the page's parts (`moduleEvents.ts`); the words the module draws come in the
 * page's language (`moduleTexts`). Sessions, keys and the clipboard come with later steps.
 */
import './terminal.css';
import { terminalBehaviors } from './behaviors';
import { terminalConnection } from './connection';
import { passOnModuleEvent } from './moduleEvents';
import { FALLBACK_PALETTE, paletteFor } from './palette';
import { startSection } from './section';
import { TERMINAL_TEXT, moduleTexts } from './text';
import { createDebug } from '@extension/logger';
import { loadTerminalModule } from '@extension/terminal-wasm/host';
import { editionSource } from '@src/edition';
import { editionFor } from '@src/edition/inForce';
import { startLanguage } from '@src/i18n/boot';
import { whenTextReady } from '@src/i18n/text';
import { installChromeDiagnostics } from '@src/shared/diagnostics/install';
import { isMac } from '@src/shared/keys';
import { TERMINAL_LAST_SEEN_KEY } from '@src/shared/terminalProtocol';
import { applyTheme, watchTheme } from '@src/shared/theme/store';
import type { TerminalSection } from './section';
import type { ModuleOptions, TerminalModule, TerminalPalette } from '@extension/terminal-wasm';

const debug = createDebug('extension:terminal');

/** The size of the terminal's text until the settings have one (step 17), CSS pixels. */
const FONT_SIZE_DEFAULT = 13;
/** All panes' history together (the overview's HISTORY_BUDGET_BYTES: 16 full histories 199 wide took 670 MB). */
const HISTORY_BUDGET_BYTES = 268_435_456;
/** The minimum contrast of the colours a program chooses, until the settings have one (step 17); 1 is off. */
const MIN_CONTRAST = 3;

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

const options = (palette: TerminalPalette): ModuleOptions => ({
  fontSize: FONT_SIZE_DEFAULT,
  palette,
  texts: moduleTexts(),
  rightButton: 'menu',
  mac: isMac(),
  historyBudgetBytes: HISTORY_BUDGET_BYTES,
  minimumContrast: MIN_CONTRAST,
  boldIsBright: false,
});

/** The section's side of the page, once started (the module's events go to it). */
let section: TerminalSection | null = null;

const main = async (): Promise<TerminalModule> => {
  // The module loads while the theme is read; a theme changed after it started reaches it at once.
  const loading = loadTerminalModule();
  // watchTheme calls back with the theme before it resolves; the fallback only stands until then.
  const live: { palette: TerminalPalette; module?: TerminalModule } = { palette: FALLBACK_PALETTE.light };
  await watchTheme({ area: chrome.storage.local, onChanged: chrome.storage.onChanged, win: window }, ({ theme }) => {
    applyTheme(document.documentElement, theme);
    live.palette = paletteFor(theme);
    live.module?.setOptions({ palette: live.palette });
  });
  const module = await loading;
  module.start(options(live.palette), event => {
    if (event.name === 'ready') placeholder()?.setAttribute('hidden', '');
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
const connection = terminalConnection();
const edition = editionSource({ chrome });
const parent = window.parent === window ? null : window.parent;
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
      startModule: () =>
        main().catch(error => {
          debug.error('start the terminal', error);
          throw error;
        }),
      post: message => parent?.postMessage(message, location.origin),
      keep: seen => void chrome.storage.local.set({ [TERMINAL_LAST_SEEN_KEY]: seen }),
      write: text => navigator.clipboard.writeText(text),
      root: document.getElementById('section')!,
      win: window,
      parent,
      hidePlaceholder: () => placeholder()?.setAttribute('hidden', ''),
      mac: isMac(),
      warn: (what, error) => debug.warn(what, error),
    });
  })
  .catch(error => debug.error('start the terminal section', error));
