/**
 * The comparison on a web page: the second entry of the bundle scripts/tool-web.mjs builds for the product site, for
 * the page of Text Diff. Text Diff in the extension is a way into «Compare code»: its page (a bar, a bar over each side,
 * each side's strip of the editor's buttons) around the editor, the review module (@extension/review-wasm: gpui-kit
 * compiled to wasm, ~21.8 MB, ~5 MB with brotli) in a frame of its own. Both come onto the page as they are: the
 * extension's Compare page itself, with the web's behaviors (comparePage.tsx), and its editor page's work
 * (extension/src/viewer/run.ts) in a frame of its own (compareFrame.ts) — gpui-web takes its whole document, one canvas
 * stretched over it.
 *
 * This module is small and loads nothing heavy by itself: a page imports it only when the visitor asks for the editor
 * (the site's «Compare here»), never on page load and never on another page. `mountCompare` draws the Compare page into
 * the element the page hands; its editor's `<iframe>` gets a document (`srcdoc`) that is one stylesheet and this very
 * module again; loaded in that frame, the module finds the frame's link and starts the editor there (compareFrame.ts, a
 * chunk of its own, with the module's JS glue and the wasm's address). The frame is of the page's origin and under the
 * page's policy (a `srcdoc` document inherits it): the page must allow `'wasm-unsafe-eval'` (COMPARE_NEEDS). No inline
 * script or style anywhere; the page links the Compare page's stylesheet (`compare-<hash>.css`, scoped to `.dt-live`
 * as the tools' is; the manifest's `compare.css`).
 *
 *   <element>                                     the page's slot
 *     <div class="dt-live" data-tool="text-diff" data-theme="default-light" data-mode="light">
 *       <div class="dt-live-app">                 the Compare page: its bars, the strips, and
 *         … <iframe class="kit-compare-frame">    the editor, whose canvas fills it
 *       <div class="dt-live-layers">              the floating layers (tooltips, the language's list, menus)
 *
 * The wasm is a file of its own with a hashed name (`assets/review_wasm_bg-<hash>.wasm`): the site serves it for good
 * (immutable), so a second visit takes it from the browser's cache. The wasm-bindgen glue compiles it while it streams
 * (`WebAssembly.instantiateStreaming`) when the response says `application/wasm`.
 *
 * The contract with the page is this module's exports, versioned by COMPARE_CONTRACT; the site reads it from the
 * bundle's manifest (`compare`) and checks the number.
 */
import frameCss from './compareFrame.css?url';
import type { FrameLink } from './compareFrame';

export { expandable } from '../expand';
export type { ExpandOptions, Expandable } from '../expand';

/**
 * The version of what a page may rely on here: `mountCompare`, `compareSupport`, their options and results. 2: the
 * Compare page around the editor — its words in the page's language (`locale`), its own stylesheet the page links
 * (the manifest's `compare.css`); the frame's name is the page's own (`title` is gone); `expandable` (expand.ts): the
 * comparison over the whole window and back, its editor's frame never moved.
 */
export const COMPARE_CONTRACT = 2;

/**
 * What the page's policy must allow for the editor, beyond `script-src 'self'`: compiling the wasm on the page (the
 * frame inherits the page's policy). The site adds it on Text Diff's page alone.
 */
export const COMPARE_NEEDS = { scriptSrc: ["'wasm-unsafe-eval'"] } as const;

export type CompareMode = 'light' | 'dark';

export interface CompareOptions {
  /** The page's language: a BCP 47 tag (`pt-BR`) or Chrome's code (`pt_BR`); one the extension does not speak reads English. */
  locale: string;
  /** The page's mode; the page and the editor wear the default light or dark theme. Light when absent. */
  mode?: CompareMode;
  /** The visitor's first edit of a text in the editor (the site counts it). */
  onUse?: () => void;
}

export interface CompareTool {
  /** Follows the page's light or dark switch. */
  setMode(mode: CompareMode): void;
  /** Takes the Compare page off the page. */
  unmount(): void;
}

/**
 * Why the editor cannot run in this browser, or null when it can. It runs as WebAssembly and draws with WebGPU or
 * WebGL 2 (gpui-web); a browser with neither keeps the page's text and its store button instead of a broken box. WebGL 2
 * is asked first (most browsers have it, and the answer is at once); WebGPU counts only with an adapter — a browser may
 * have the API and no adapter for it (a headless one, a blocklisted driver).
 */
export const compareSupport = async (win: Window = window): Promise<'wasm' | 'graphics' | null> => {
  if (typeof (win as Window & { WebAssembly?: typeof WebAssembly }).WebAssembly?.instantiate !== 'function')
    return 'wasm';
  try {
    const gl = win.document.createElement('canvas').getContext('webgl2');
    if (gl) {
      // Only asked: the context goes at once.
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return null;
    }
  } catch {
    // A browser that throws here has no WebGL 2.
  }
  const gpu = (win.navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  try {
    if (gpu && (await gpu.requestAdapter())) return null;
  } catch {
    // No adapter.
  }
  return 'graphics';
};

/**
 * How long the editor may take to draw its first frame once its module runs; the files before it may take as long as
 * the network needs. A browser whose graphics fail draws nothing and says so only in the console: this ends the wait.
 */
const FIRST_FRAME_MS = 20_000;

/** The editor's document: one stylesheet and this module, which runs the editor when it finds itself there. */
export const viewerDocument = (): string => {
  const self = new URL(import.meta.url).href;
  const css = new URL(frameCss, import.meta.url).href;
  return (
    '<!doctype html><html data-dt-compare-frame><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    `<link rel="stylesheet" href="${css}"><script type="module" src="${self}"></script>` +
    '</head><body></body></html>'
  );
};

/**
 * Draws «Compare code» into `element` with the example of its first language compared, both sides read-only until
 * the visitor presses Edit (as in the extension). Resolves once the editor has drawn its first frame; rejects when it
 * cannot run here (`compareSupport`), when its files do not load, or when it does not start — the page then keeps its
 * own text. The Compare page is in `element` from the start (the editor measures its frame), and the page shows it once
 * this resolves.
 */
export const mountCompare = async (element: HTMLElement, options: CompareOptions): Promise<CompareTool> => {
  const unsupported = await compareSupport();
  if (unsupported) throw new Error(`the editor cannot run in this browser (${unsupported})`);
  const { drawCompare, wear } = await import('./comparePage');
  let mode: CompareMode = options.mode ?? 'light';
  const modeListeners = new Set<(mode: CompareMode) => void>();
  const drawn = await drawCompare(element, { locale: options.locale, mode, viewerDoc: viewerDocument() });
  return new Promise<CompareTool>((resolve, reject) => {
    let settled = false;
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      drawn.unmount();
      reject(error instanceof Error ? error : new Error(String(error)));
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const link: FrameLink = {
      mode: () => mode,
      onMode: listener => void modeListeners.add(listener),
      started: () => {
        if (!settled)
          timer = setTimeout(() => fail(new Error('the editor did not draw its first frame')), FIRST_FRAME_MS);
      },
      ready: () => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        resolve({
          setMode: next => {
            mode = next;
            wear(drawn.frame, next);
            for (const listener of modeListeners) listener(next);
          },
          unmount: drawn.unmount,
        });
      },
      failed: error => {
        clearTimeout(timer);
        fail(error);
      },
      used: () => options.onUse?.(),
    };
    // Before the frame's document runs (it loads this module over the network first): it finds the link there.
    (drawn.viewer as HTMLIFrameElement & { dtCompare?: FrameLink }).dtCompare = link;
  });
};

// Loaded in the frame `mountCompare` made: start the editor there. Anywhere else this module only exports.
const link = (() => {
  if (typeof document === 'undefined' || !document.documentElement.hasAttribute('data-dt-compare-frame'))
    return undefined;
  try {
    return (window.frameElement as (HTMLIFrameElement & { dtCompare?: FrameLink }) | null)?.dtCompare;
  } catch {
    // A frame of another origin: not ours.
    return undefined;
  }
})();
if (link) {
  import('./compareFrame').then(
    ({ runFrame }) => runFrame(link),
    error => link.failed(error),
  );
}
