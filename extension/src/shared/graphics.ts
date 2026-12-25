/**
 * A browser that gives the editor and the terminal nothing to draw with, and the failures of their modules nothing else
 * would tell their pages (src/viewer/main.ts, src/terminal/main.ts). Both modules draw through gpui-web, so the
 * question and the failures are the same; the words are each page's own.
 *
 * Before its module loads a page asks what the module will ask for (`editorSupport`: WebGL 2, else WebGPU with an
 * adapter). A virtual machine, a remote desktop, an old or blocklisted driver, a switch turned off give neither; the
 * person is told at once, and the module's megabytes are not loaded for nothing.
 *
 * After it: the module's `run()` returns before its graphics are set up and its window is opened — both happen in tasks of
 * its own, whose failure rejects no promise this page holds:
 *   - graphics that did not start after all (WebGL 2 is there, its limits are too low): gpui-web writes the reason into a
 *     paragraph it appends to <body> — under the page's placeholder, where nobody sees it — and stops;
 *   - a panic: the wasm traps, an uncaught `WebAssembly.RuntimeError` of the page.
 * `watchModuleStart` hears both until the first frame.
 */
import { editorSupport } from '@extension/review-wasm/support';

/** The browser gives no graphics: the page says it in the person's words (its `noGraphics`), not in these. */
export class NoGraphicsError extends Error {
  override name = 'NoGraphicsError';
}

/** Resolves once the page is not in the background any more. */
const shown = (doc: Document): Promise<void> =>
  new Promise(resolve => {
    const look = (): void => {
      if (doc.visibilityState === 'hidden') return;
      doc.removeEventListener('visibilitychange', look);
      resolve();
    };
    doc.addEventListener('visibilitychange', look);
    look();
  });

/**
 * Rejects with `NoGraphicsError` when the browser gives neither WebGL 2 nor WebGPU. A page in the background is not told
 * so: a browser may hold its graphics back there, so it is asked again once the page is shown.
 */
export const requireGraphics = async (win: Window, support = editorSupport): Promise<void> => {
  while ((await support(win)) === 'graphics') {
    if (win.document.visibilityState !== 'hidden')
      throw new NoGraphicsError('the browser gives neither WebGL 2 nor WebGPU');
    await shown(win.document);
  }
};

/** Hears the module's failures between its start and its first frame; the undo, for when that frame is there. */
export const watchModuleStart = (
  win: Window & typeof globalThis,
  onFailure: (error: unknown) => void,
): (() => void) => {
  // The module puts a canvas and a text field into <body>; a paragraph only to say that it cannot draw.
  const paragraphs = new win.MutationObserver(records => {
    for (const { addedNodes } of records)
      for (const node of addedNodes)
        if (node instanceof win.HTMLParagraphElement) onFailure(new NoGraphicsError(node.textContent ?? ''));
  });
  paragraphs.observe(win.document.body, { childList: true });
  const trapped = (event: ErrorEvent | PromiseRejectionEvent): void => {
    const error: unknown = 'reason' in event ? event.reason : event.error;
    if (error instanceof win.WebAssembly.RuntimeError) onFailure(error);
  };
  win.addEventListener('error', trapped);
  win.addEventListener('unhandledrejection', trapped);
  return () => {
    paragraphs.disconnect();
    win.removeEventListener('error', trapped);
    win.removeEventListener('unhandledrejection', trapped);
  };
};
