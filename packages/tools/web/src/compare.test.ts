/**
 * The comparison on a web page (compare.ts, compareFrame.ts) in jsdom, without the module itself: what a browser must
 * have for the editor, the frame `mountCompare` makes and how its link settles the promise, and what the frame does with
 * the module — the example compared, both sides editable, the page told of the first frame and of the first edit.
 */
import { COMPARE_CONTRACT, COMPARE_NEEDS, compareSupport, mountCompare } from './compare';
import { EXAMPLE, graphics, runFrame } from './compareFrame';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FrameLink } from './compareFrame';
import type { ControllerHooks, DiffShown, ReviewController } from '@extension/review-wasm';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** A browser with WebGL 2 (jsdom has none). */
const withWebGl2 = () =>
  vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({ getExtension: () => ({ loseContext: () => undefined }) } as unknown as RenderingContext);

const frameOf = (element: HTMLElement) =>
  element.querySelector('iframe') as HTMLIFrameElement & { dtCompare: FrameLink };

describe('compareSupport', () => {
  it('needs WebAssembly, and WebGL 2 or WebGPU with an adapter', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(await compareSupport()).toBe('graphics');
    const gpu = (adapter: unknown) =>
      ({ WebAssembly, document, navigator: { gpu: { requestAdapter: async () => adapter } } }) as unknown as Window;
    expect(await compareSupport(gpu(null))).toBe('graphics');
    expect(await compareSupport(gpu({}))).toBeNull();
    vi.restoreAllMocks();
    withWebGl2();
    expect(await compareSupport()).toBeNull();
    expect(await compareSupport({ document, navigator } as unknown as Window)).toBe('wasm');
  });
});

describe('mountCompare', () => {
  it('is contract 1, and asks the page for nothing but compiling wasm', () => {
    expect(COMPARE_CONTRACT).toBe(1);
    expect(COMPARE_NEEDS).toEqual({ scriptSrc: ["'wasm-unsafe-eval'"] });
  });

  it('refuses a browser that cannot run the editor, and leaves the element as it was', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const element = document.body.appendChild(document.createElement('div'));
    await expect(mountCompare(element, { title: 'Text comparison' })).rejects.toThrow(/cannot run/);
    expect(element.childElementCount).toBe(0);
  });

  it('puts a frame of this module and its stylesheet into the element, and resolves on the first frame', async () => {
    withWebGl2();
    const element = document.body.appendChild(document.createElement('div'));
    const used = vi.fn();
    const mounting = mountCompare(element, { title: 'Text comparison', mode: 'dark', onUse: used });
    await vi.waitFor(() => expect(frameOf(element)).not.toBeNull());
    const frame = frameOf(element);
    expect(frame.title).toBe('Text comparison');
    expect(frame.srcdoc).toMatch(/<script type="module" src="[^"]+compare\.ts"><\/script>/);
    // The stylesheet's address is the build's (`?url`); vitest gives none of its own.
    expect(frame.srcdoc).toMatch(/<link rel="stylesheet" href="[^"]+">/);
    expect(frame.srcdoc).toMatch(/<meta name="viewport" content="width=device-width, initial-scale=1">/);
    expect(frame.srcdoc).not.toMatch(/<style|style=/);
    const link = frame.dtCompare;
    expect(link.mode).toBe('dark');
    const setMode = vi.fn();
    link.started();
    link.ready({ setMode });
    const tool = await mounting;
    tool.setMode('light');
    expect(setMode).toHaveBeenCalledWith('light');
    link.used();
    expect(used).toHaveBeenCalledOnce();
    tool.unmount();
    expect(element.childElementCount).toBe(0);
  });

  it('rejects and takes the frame away when the editor fails, or draws nothing once its module runs', async () => {
    withWebGl2();
    const element = document.body.appendChild(document.createElement('div'));
    const failing = mountCompare(element, { title: 'x' });
    await vi.waitFor(() => expect(frameOf(element)).not.toBeNull());
    frameOf(element).dtCompare.failed(new Error('no wasm'));
    await expect(failing).rejects.toThrow('no wasm');
    expect(element.childElementCount).toBe(0);

    vi.useFakeTimers();
    const silent = mountCompare(element, { title: 'x' });
    await vi.waitFor(() => expect(frameOf(element)).not.toBeNull());
    // The files may take as long as the network needs: no clock before the module runs.
    await vi.advanceTimersByTimeAsync(120_000);
    expect(frameOf(element)).not.toBeNull();
    frameOf(element).dtCompare.started();
    const caught = silent.catch((error: Error) => error);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(String(await caught)).toMatch(/first frame/);
    expect(element.childElementCount).toBe(0);
  });
});

describe('the frame', () => {
  const fakeEditor = () => {
    const calls: string[] = [];
    let hooks: ControllerHooks = {};
    const controller = new Proxy({} as ReviewController, {
      // Not a thenable: `await` would wait on it for ever.
      get: (_target, key) =>
        key === 'then' ? undefined : (...args: unknown[]) => calls.push(`${String(key)} ${JSON.stringify(args)}`),
    });
    const start = vi.fn(async (_options: unknown, given: ControllerHooks) => {
      hooks = given;
      return controller;
    });
    return {
      calls,
      start,
      emit: (event: Parameters<NonNullable<ControllerHooks['onEvent']>>[0]) => hooks.onEvent?.(event),
    };
  };
  const linkOf = () => ({
    mode: 'light' as const,
    started: vi.fn<FrameLink['started']>(),
    ready: vi.fn<FrameLink['ready']>(),
    failed: vi.fn<FrameLink['failed']>(),
    used: vi.fn<FrameLink['used']>(),
  });

  it('opens on the example of «Compare code» for plain text, both sides editable', async () => {
    const examples = resolve(import.meta.dirname, '../../../../extension/src/compare/examples/text');
    expect(EXAMPLE).toEqual({
      path: 'after.txt',
      language: 'text',
      oldText: readFileSync(resolve(examples, 'before.txt.txt'), 'utf8'),
      newText: readFileSync(resolve(examples, 'after.txt.txt'), 'utf8'),
    });
    const editor = fakeEditor();
    const link = linkOf();
    await runFrame(link, editor.start);
    expect(editor.start.mock.calls[0]![0]).toMatchObject({ dark: false, backend: 'webgl' });
    expect(link.started).toHaveBeenCalledOnce();
    expect(editor.calls).toEqual([
      `compare [${JSON.stringify(EXAMPLE)}]`,
      'setEditable ["old",true]',
      'setEditable ["new",true]',
    ]);
    expect(link.ready).not.toHaveBeenCalled();
    editor.emit({ name: 'first-frame' });
    expect(link.ready).toHaveBeenCalledOnce();
    link.ready.mock.calls[0]![0].setMode('dark');
    expect(editor.calls.at(-1)).toBe('setTheme [{"dark":true}]');
  });

  it('tells the page of the first edit once, and not of the example being shown', async () => {
    const editor = fakeEditor();
    const link = linkOf();
    await runFrame(link, editor.start);
    const shown = (cause: 'request' | 'edit') => editor.emit({ name: 'shown', shown: { cause } as DiffShown });
    shown('request');
    expect(link.used).not.toHaveBeenCalled();
    shown('edit');
    shown('edit');
    expect(link.used).toHaveBeenCalledOnce();
  });

  it('tells the page when the module does not start', async () => {
    const link = linkOf();
    await runFrame(link, async () => Promise.reject(new Error('fetch failed')));
    expect(link.failed).toHaveBeenCalledWith(new Error('fetch failed'));
    expect(link.ready).not.toHaveBeenCalled();
  });

  it('leaves WebGPU to the editor only when an adapter comes; WebGL 2 otherwise', async () => {
    expect(await graphics(undefined)).toBe('webgl');
    expect(await graphics({ requestAdapter: async () => null })).toBe('webgl');
    expect(await graphics({ requestAdapter: async () => Promise.reject(new Error('no')) })).toBe('webgl');
    expect(await graphics({ requestAdapter: async () => ({}) })).toBeUndefined();
  });
});
