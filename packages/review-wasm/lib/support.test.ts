/**
 * What the editor needs of a browser (./support.ts), asked of windows made for the test: WebGL 2 first, its context given
 * back at once and WebGPU not asked at all; then WebGPU, which counts only with an adapter.
 */
import { editorSupport } from './support';
import { describe, expect, it, vi } from 'vitest';

interface Browser {
  wasm?: boolean;
  webgl2?: () => unknown;
  gpu?: { requestAdapter: () => Promise<unknown> };
}

const browser = ({ wasm = true, webgl2 = () => null, gpu }: Browser): Window =>
  ({
    ...(wasm && { WebAssembly }),
    document: { createElement: () => ({ getContext: (kind: string) => (kind === 'webgl2' ? webgl2() : null) }) },
    navigator: { ...(gpu && { gpu }) },
  }) as unknown as Window;

const throws = (): never => {
  throw new Error('no');
};

describe('editorSupport', () => {
  it('WebGL 2 is enough: its context goes at once, and WebGPU is not asked', async () => {
    const loseContext = vi.fn();
    const requestAdapter = vi.fn(async () => ({}));
    const webgl2 = () => ({ getExtension: (name: string) => (name === 'WEBGL_lose_context' ? { loseContext } : null) });
    expect(await editorSupport(browser({ webgl2, gpu: { requestAdapter } }))).toBeNull();
    expect(loseContext).toHaveBeenCalledTimes(1);
    expect(requestAdapter).not.toHaveBeenCalled();
    // A browser that has no way to give the context back still has WebGL 2.
    expect(await editorSupport(browser({ webgl2: () => ({ getExtension: () => null }) }))).toBeNull();
  });

  it('without WebGL 2, WebGPU with an adapter is enough; the API alone is not', async () => {
    expect(await editorSupport(browser({ gpu: { requestAdapter: async () => ({}) } }))).toBeNull();
    expect(await editorSupport(browser({ gpu: { requestAdapter: async () => null } }))).toBe('graphics');
    expect(await editorSupport(browser({ gpu: { requestAdapter: async () => throws() } }))).toBe('graphics');
    expect(await editorSupport(browser({}))).toBe('graphics');
    expect(await editorSupport(browser({ webgl2: throws }))).toBe('graphics');
  });

  it('without WebAssembly nothing else is asked', async () => {
    const webgl2 = vi.fn();
    expect(await editorSupport(browser({ wasm: false, webgl2 }))).toBe('wasm');
    expect(webgl2).not.toHaveBeenCalled();
  });
});
