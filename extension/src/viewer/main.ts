/**
 * The editor page (in the main page's iframe) of the extension: what it does with the main page's messages — the texts,
 * the commands, the keys and drops that go up — is ./run.ts, shared with the product site's Text Diff page; this page
 * adds what is the extension's: the theme followed through chrome.storage (D9) and its gpui-kit file, the highlighter's
 * build of the module (src/highlighter), the page's language for its placeholder, its diagnostics, a browser without
 * graphics for the editor said at once (src/shared/graphics.ts), and a start that fails only because the page is going away left
 * unreported. Only messages from the extension's own parent page are taken.
 */
import './viewer.css';
import { reportUnlessLeaving, watchPageLife } from './pageLife';
import { runViewer } from './run';
import { VIEWER_TEXT } from './text';
import { createDebug } from '@extension/logger';
import { loadThemeSource } from '@extension/theme/sources';
import { highlighter } from '@src/highlighter';
import { startLanguage } from '@src/i18n/boot';
import { installChromeDiagnostics } from '@src/shared/diagnostics/install';
import { fontSettingsStore } from '@src/shared/fonts/behaviors';
import { applyFonts } from '@src/shared/fonts/store';
import { NoGraphicsError, requireGraphics, watchModuleStart } from '@src/shared/graphics';
import { applyTheme, watchTheme } from '@src/shared/theme/store';
import { codeFontLoader } from '@workspace/dna/code-font-files';
import { codeFont } from '@workspace/dna/code-fonts';
import type { ThemeArgs } from '@extension/review-wasm';
import type { ResolvedTheme } from '@extension/theme';
import type { FromViewer } from '@src/shared/viewerProtocol';

const debug = createDebug('extension:viewer');

// The editor page's records, and what nobody caught here, wait in the session area for the companion (src/shared/
// diagnostics): this page is a frame of its own, apart from the Projects page that holds the connection.
installChromeDiagnostics('viewer', window, window);

const toParent = (message: FromViewer): void => {
  if (window.parent !== window) window.parent.postMessage(message, location.origin);
};

// gpui-kit's built-in defaults need no theme file; any other theme goes to the editor with its gpui-kit file (D9: the
// same JSON the React pages' variables were generated from), loaded on first use.
const themeArgs = async (theme: ResolvedTheme): Promise<ThemeArgs> => ({
  dark: theme.dark,
  name: theme.builtIn ? undefined : theme.name,
  json: await loadThemeSource(theme),
});

// The page's language (the person's choice, else the browser's): the placeholder says it in that language once known.
let failed = false;
const language = startLanguage({ area: chrome.storage.local, win: window, root: document.documentElement })
  .catch(error => debug.warn('pick the language', error))
  .then(() => {
    const placeholder = document.getElementById('placeholder');
    if (placeholder && !placeholder.hidden && !failed) placeholder.textContent = VIEWER_TEXT.loading;
  });

// The code font's file, fetched from the extension once per font (D94).
const fontFile = codeFontLoader();

// Whether the page is going away: a load it interrupts is not the editor's failure (pageLife.ts).
const life = watchPageLife(window);

/**
 * The editor did not start: said in its place, and to the main page. Without graphics it is the browser that lacks
 * something, and the words say what the person can do. A start that fails because the page is going away (a reload or a
 * close while the module is still arriving aborts its load) is not reported: it is not the editor's failure, and Chrome
 * would record it as the extension's error.
 */
const fail = (error: unknown): void =>
  reportUnlessLeaving(error, life, () => {
    if (failed) return;
    failed = true;
    const noGraphics = error instanceof NoGraphicsError;
    if (noGraphics) debug.warn('start', error);
    else debug.error('start', error);
    void language.then(() => {
      const placeholder = document.getElementById('placeholder');
      if (placeholder) placeholder.textContent = noGraphics ? VIEWER_TEXT.noGraphics : VIEWER_TEXT.failed;
      toParent({ type: 'viewer/error', message: noGraphics ? VIEWER_TEXT.noGraphics : String(error) });
    });
  });

const main = async (): Promise<void> => {
  await runViewer({
    win: window,
    origin: location.origin,
    toParent,
    keepsLayout: true,
    // Followed through chrome.storage (D9): the page wears the theme, the module gets its file.
    watchTheme: async onTheme => {
      await watchTheme(
        { area: chrome.storage.local, onChanged: chrome.storage.onChanged, win: window },
        ({ theme }) => {
          applyTheme(document.documentElement, theme);
          onTheme(
            themeArgs(theme).catch((error: unknown) => {
              throw new Error(`theme ${theme.name}: ${String(error)}`);
            }),
          );
        },
      );
    },
    // Followed through chrome.storage (D94): the page wears the font settings (its rem follows the interface text size),
    // the module gets the code font's file. A file that does not come leaves the module's own font.
    watchCodeFont: async onFont => {
      await fontSettingsStore().watch(prefs => {
        applyFonts(document.documentElement, prefs);
        onFont(
          fontFile(prefs.codeFamily)
            .catch((error: unknown) => {
              debug.warn('load the code font', error);
              return { family: codeFont(undefined).family };
            })
            .then(font => ({ ...font, ligatures: prefs.ligatures })),
        );
      });
    },
    // Which build of the module, and what it needs on this page: the highlighter's composition root (src/highlighter).
    start: async (options, hooks) => {
      await requireGraphics(window);
      const started = watchModuleStart(window, fail);
      return highlighter.start(options, {
        ...hooks,
        onEvent: event => {
          if (event.name === 'first-frame') started();
          hooks.onEvent?.(event);
        },
        life,
        // A grammar file of the mixed highlighter build: the main page notes it; the text stays plain without it.
        onGrammar: event => toParent({ type: 'viewer/grammar', ...event }),
      });
    },
  });
};

main().catch(fail);
