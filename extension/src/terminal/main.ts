/**
 * The terminal page (the Terminal section's iframe from step 13; opened by its address it works alone): starts the
 * terminal module on its canvas, in the page's theme, and takes the placeholder away once the module has painted its
 * first frame. It follows the theme through chrome.storage itself: a new theme reaches the module as its palette, without
 * a reload. The module's events go on the window for the page's parts (`moduleEvents.ts`); the words the module draws
 * (the menu) come in the page's language. Sessions, keys, the clipboard and the section come with later steps.
 */
import './terminal.css';
import { passOnModuleEvent } from './moduleEvents';
import { FALLBACK_PALETTE, paletteFor } from './palette';
import { TERMINAL_TEXT } from './text';
import { createDebug } from '@extension/logger';
import { loadTerminalModule } from '@extension/terminal-wasm/host';
import { startLanguage } from '@src/i18n/boot';
import { installChromeDiagnostics } from '@src/shared/diagnostics/install';
import { isMac } from '@src/shared/keys';
import { applyTheme, watchTheme } from '@src/shared/theme/store';
import type { ModuleOptions, ModuleTexts, TerminalModule, TerminalPalette } from '@extension/terminal-wasm';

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

/** The words the module draws, in the page's language (step 13 gives the whole set). */
const moduleTexts = (): Pick<ModuleTexts, 'menuCopy' | 'menuPaste' | 'menuSelectAll' | 'menuClearScrollback'> => ({
  menuCopy: TERMINAL_TEXT.module.menuCopy,
  menuPaste: TERMINAL_TEXT.module.menuPaste,
  menuSelectAll: TERMINAL_TEXT.module.menuSelectAll,
  menuClearScrollback: TERMINAL_TEXT.module.menuClearScrollback,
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

const main = async (): Promise<void> => {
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
    passOnModuleEvent(window, event);
  });
  live.module = module;
  await language;
  // The words in the language the page settled on.
  module.setOptions({ texts: moduleTexts() });
};

main().catch(error => debug.error('start the terminal', error));
