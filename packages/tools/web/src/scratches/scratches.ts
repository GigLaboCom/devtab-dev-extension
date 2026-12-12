/**
 * The scratches on a web page: the third entry of the bundle scripts/tool-web.mjs builds for the product site, for its
 * scratches page. The extension's Scratches — the group that lists them (new, open, delete), a scratch open in the
 * review editor (rename, language, download, delete; it saves itself) — come onto the page as they are
 * (scratchesPage.tsx): the extension's components, its copy of the scratches (extension/src/projects/scratch/storage.ts)
 * over this browser's IndexedDB for the page's origin (webStorage.ts there), and its editor page's work in a frame of its
 * own, as Text Diff's comparison has it (../compare/compareFrame.ts). Nothing goes to a server: no provider of sync is
 * made here (stage 1); the copy is the extension's, so a provider can be added later with no change to it.
 *
 * This module is small and loads nothing heavy by itself: `mountScratches` imports the page side when the site asks for
 * it; the editor's module (the wasm, the same file as Text Diff's) loads only when a scratch is opened. Its editor's
 * `<iframe>` gets a document (`srcdoc`) that is one stylesheet and this very module again: loaded in that frame, the
 * module starts the editor there and dresses it in the page's light or dark mode, read from the frame's `.dt-live`
 * (`data-mode`). The frame is of the page's origin and under the page's policy: the page must allow
 * `'wasm-unsafe-eval'` (SCRATCHES_NEEDS).
 *
 *   <element>                                      the page's slot
 *     <div class="dt-live" data-tool="scratches" data-theme="default-light" data-mode="light">
 *       <div class="dt-live-app">                  the list of scratches, or one open: its bar, the editor's strip,
 *         … <iframe class="kit-projects-frame">    the editor, whose canvas fills it
 *       <div class="dt-live-layers">               the floating layers (the language's popup, dialogs, menus)
 *
 * The page's addresses: a scratch open is `#/<its id>` (the page's own hash, written in place: no entry of the session
 * history, so the page's Back and its «Expand» stay as they are), the list `#/` (no hash at all). A reload opens the same
 * scratch again.
 *
 * The contract with the page is this module's exports, versioned by SCRATCHES_CONTRACT; the site reads it from the
 * bundle's manifest (`scratches`) and checks the number.
 */
import { codeFontOf, watchCodeFont } from '../codeFont';
import frameCss from '../compare/compareFrame.css?url';
import { compareSupport } from '../compare/support';
import { LANGUAGE_DATA } from '@src/compare/languageData';
import { SCRATCH_MAX_CHARS, SCRATCH_MAX_COUNT } from '@src/projects/scratch/limits';
import type { CodeFontChoice } from '../codeFont';
import type { FrameLink } from '../compare/compareFrame';
import type { FromViewer } from '@src/shared/viewerProtocol';

export { expandable } from '../expand';
export type { ExpandOptions, Expandable } from '../expand';
export { CODE_SIZE, codeFonts } from '../codeFont';
export type { CodeFontChoice } from '../codeFont';

/**
 * The version of what a page may rely on here: `mountScratches`, `scratchesSupport`, `expandable`, SCRATCHES_DATABASE,
 * SCRATCHES_FACTS. 2: the visitor's code font (D94) — `codeFont` on `mountScratches`, `setCodeFont` on the scratches,
 * `codeFonts` and `CODE_SIZE` (../codeFont.ts); the editors draw it.
 */
export const SCRATCHES_CONTRACT = 2;

/**
 * The IndexedDB database the scratches are kept in, for the page's origin: a page that finds it
 * (`indexedDB.databases()`) may show the scratches at once, without the visitor's press and without loading this module
 * first to ask. The copy's (extension/src/projects/scratch/webStorage.ts, SCRATCHES_DB; the test holds them equal),
 * written out so that this module stays small.
 */
export const SCRATCHES_DATABASE = 'devtab-scratches';

/**
 * What the page may say of the scratches, from the code that holds them: how many are kept, how long each may be (in
 * UTF-16 units, as JavaScript counts characters), and the languages the editor highlights (their own names, never
 * translated; plain text aside).
 */
export const SCRATCHES_FACTS = {
  maxScratches: SCRATCH_MAX_COUNT,
  maxChars: SCRATCH_MAX_CHARS,
  languages: LANGUAGE_DATA.filter(language => language.id !== 'text').map(language => language.label),
} as const;

/** What the page's policy must allow for the editor, beyond `script-src 'self'`: compiling the wasm on the page. */
export const SCRATCHES_NEEDS = { scriptSrc: ["'wasm-unsafe-eval'"] } as const;

export type ScratchesMode = 'light' | 'dark';

export interface ScratchesOptions {
  /** The page's language: a BCP 47 tag (`pt-BR`) or Chrome's code (`pt_BR`); one the extension does not speak reads English. */
  locale: string;
  /** The page's mode; the page and the editor wear the default light or dark theme. Light when absent. */
  mode?: ScratchesMode;
  /** The visitor's code font (D94): family, size, ligatures; absent — the editor's own (JetBrains Mono, 13 px). */
  codeFont?: CodeFontChoice;
}

export interface ScratchesTool {
  /** Follows the page's light or dark switch. */
  setMode(mode: ScratchesMode): void;
  /** Follows the visitor's code font; `null` — the editor's own again. */
  setCodeFont(choice: CodeFontChoice | null): void;
  /** Takes the scratches off the page (what waits to be saved is saved first). */
  unmount(): void;
}

/** Why the editor cannot run in this browser (no WebAssembly, no graphics), or null when it can: as Text Diff's. */
export const scratchesSupport = compareSupport;

/** The editor's document: one stylesheet and this module, which runs the editor when it finds itself there. */
export const viewerDocument = (): string => {
  const self = new URL(import.meta.url).href;
  const css = new URL(frameCss, import.meta.url).href;
  return (
    '<!doctype html><html data-dt-scratches-frame><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    `<link rel="stylesheet" href="${css}"><script type="module" src="${self}"></script>` +
    '</head><body></body></html>'
  );
};

/**
 * Draws the scratches into `element`, its words in `locale`: the list, or the scratch the page's address names. Rejects
 * when the browser keeps nothing for the page (no IndexedDB) — the page then keeps its own text.
 */
export const mountScratches = async (element: HTMLElement, options: ScratchesOptions): Promise<ScratchesTool> => {
  if (typeof indexedDB === 'undefined') throw new Error('this browser keeps nothing for the page (no IndexedDB)');
  const { drawScratches } = await import('./scratchesPage');
  return drawScratches(element, {
    locale: options.locale,
    mode: options.mode ?? 'light',
    viewerDoc: viewerDocument(),
    codeFont: options.codeFont,
  });
};

/**
 * The link of an editor's frame to its page, made in the frame itself: the page's mode is the frame's `.dt-live`'s
 * `data-mode`, followed as it changes; the editor's readiness and failures are the editor's own messages to the page
 * (useEditorFrame), so nothing more is handed over.
 */
const frameLink = (frame: HTMLIFrameElement): FrameLink => {
  const host = frame.closest<HTMLElement>('.dt-live');
  const mode = (): ScratchesMode => (host?.dataset.mode === 'dark' ? 'dark' : 'light');
  return {
    mode,
    onMode: listener => {
      if (host) new MutationObserver(() => listener(mode())).observe(host, { attributeFilter: ['data-mode'] });
    },
    codeFont: () => codeFontOf(host),
    onCodeFont: listener => {
      if (host) watchCodeFont(host, listener);
    },
    started: () => undefined,
    ready: () => undefined,
    // Said to the page as the editor's page says its own failure to start (run.ts): the scratch's view shows it.
    failed: error => {
      const message: FromViewer = {
        type: 'viewer/error',
        message: error instanceof Error ? error.message : String(error),
      };
      window.parent.postMessage(message, window.origin);
    },
    used: () => undefined,
  };
};

// Loaded in an editor's frame of the scratches: start the editor there. Anywhere else this module only exports.
const frame = (() => {
  if (typeof document === 'undefined' || !document.documentElement.hasAttribute('data-dt-scratches-frame'))
    return undefined;
  try {
    return (window.frameElement as HTMLIFrameElement | null) ?? undefined;
  } catch {
    // A frame of another origin: not ours.
    return undefined;
  }
})();
if (frame) {
  const link = frameLink(frame);
  import('../compare/compareFrame').then(
    ({ runFrame }) => runFrame(link),
    error => link.failed(error),
  );
}
