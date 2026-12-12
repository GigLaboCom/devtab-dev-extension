/**
 * The comparison on a web page: the second entry of the bundle scripts/tool-web.mjs builds for the product site, for
 * the page of Text Diff. Text Diff in the extension is a way into «Compare code», whose editor is the review module
 * (@extension/review-wasm: gpui-kit compiled to wasm, ~21.8 MB, ~5 MB with brotli). That editor comes onto the page as
 * it is, the way the extension's Compare page has it: in a frame of its own (gpui-web takes its whole document — one
 * canvas stretched over it), started by the same host wrapper (`startReview`), given two texts to compare.
 *
 * This module is small and loads nothing heavy by itself: a page imports it only when the visitor asks for the editor
 * (the site's «Compare here»), never on page load and never on another page. `mountCompare` puts an `<iframe>` into
 * the element the page hands, whose document (`srcdoc`) is one stylesheet and this very module again; loaded in that
 * frame, the module finds the frame's link and starts the editor there (compareFrame.ts, a chunk of its own, with the
 * module's JS glue and the wasm's address). The frame is of the page's origin and under the page's policy (a `srcdoc`
 * document inherits it): the page must allow `'wasm-unsafe-eval'` (COMPARE_NEEDS). No inline script or style anywhere.
 *
 *   <element>                       the page's slot
 *     <iframe class="dt-compare" title="…">   sized to the slot; the editor's canvas fills it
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

/** The version of what a page may rely on here: `mountCompare`, `compareSupport`, their options and results. */
export const COMPARE_CONTRACT = 1;

/**
 * What the page's policy must allow for the editor, beyond `script-src 'self'`: compiling the wasm on the page (the
 * frame inherits the page's policy). The site adds it on Text Diff's page alone.
 */
export const COMPARE_NEEDS = { scriptSrc: ["'wasm-unsafe-eval'"] } as const;

export type CompareMode = 'light' | 'dark';

export interface CompareOptions {
  /** The page's mode; the editor wears gpui-kit's default light or dark theme. Light when absent. */
  mode?: CompareMode;
  /** The frame's accessible name, in the page's language (the page has the words). */
  title: string;
  /** The visitor's first edit of a text in the editor (the site counts it). */
  onUse?: () => void;
}

export interface CompareTool {
  /** Follows the page's light or dark switch. */
  setMode(mode: CompareMode): void;
  /** Takes the editor off the page. */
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

/**
 * Draws the editor into `element` with the example texts compared, both sides editable. Resolves once the editor has
 * drawn its first frame; rejects when it cannot run here (`compareSupport`), when its files do not load, or when it does
 * not start — the page then keeps its own text. The frame is in `element` from the start (the editor measures it), and
 * the page shows it once this resolves.
 */
export const mountCompare = async (element: HTMLElement, options: CompareOptions): Promise<CompareTool> => {
  const unsupported = await compareSupport();
  if (unsupported) throw new Error(`the editor cannot run in this browser (${unsupported})`);
  const frame = document.createElement('iframe');
  frame.className = 'dt-compare';
  frame.title = options.title;
  // Sized by the object model, not a `style` attribute: the page's policy allows no inline style.
  Object.assign(frame.style, { display: 'block', width: '100%', height: '100%', border: '0' });
  let mode: CompareMode = options.mode ?? 'light';
  const unmount = () => frame.remove();
  return new Promise<CompareTool>((resolve, reject) => {
    let settled = false;
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      unmount();
      reject(error instanceof Error ? error : new Error(String(error)));
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const link: FrameLink = {
      mode,
      started: () => {
        timer = setTimeout(() => fail(new Error('the editor did not draw its first frame')), FIRST_FRAME_MS);
      },
      ready: editor => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        resolve({
          setMode: next => {
            mode = next;
            editor.setMode(next);
          },
          unmount,
        });
      },
      failed: error => {
        clearTimeout(timer);
        fail(error);
      },
      used: () => options.onUse?.(),
    };
    (frame as HTMLIFrameElement & { dtCompare?: FrameLink }).dtCompare = link;
    // This module again, in the frame: it finds `dtCompare` on its frame element and starts the editor there.
    const self = new URL(import.meta.url).href;
    const css = new URL(frameCss, import.meta.url).href;
    frame.srcdoc =
      '<!doctype html><html><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      `<link rel="stylesheet" href="${css}"><script type="module" src="${self}"></script>` +
      '</head><body></body></html>';
    element.append(frame);
  });
};

// Loaded in the frame `mountCompare` made: start the editor there. Anywhere else this module only exports.
const link = (() => {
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
