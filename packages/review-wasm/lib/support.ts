/**
 * Why the review editor cannot run in this browser, or null when it can; asked before anything of it loads: by the
 * extension's editor page (extension/src/shared/graphics.ts; the terminal's page asks the same there, its module draws
 * through the same gpui-web) and by the product site's comparison and scratches
 * (packages/tools/web/src/compare/support.ts). It runs as WebAssembly and draws with WebGPU or WebGL 2 (gpui-web); in a
 * browser with neither the page says so, or keeps its own text, instead of a broken box. WebGL 2 is asked first (most
 * browsers have it, and the answer is at once); WebGPU counts only with an adapter — a browser may have the API and no
 * adapter for it (a headless one, a blocklisted driver).
 *
 * An entry of its own (`@extension/review-wasm/support`): asking loads nothing of the module.
 */
export const editorSupport = async (win: Window = window): Promise<'wasm' | 'graphics' | null> => {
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
