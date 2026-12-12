/**
 * The comparison on a web page (compare.ts, comparePage.tsx, compareFrame.ts) in jsdom, without the module itself: what
 * a browser must have for the editor; the extension's Compare page `mountCompare` draws (its bars, its strips, its words
 * in the page's language) with the frame of this module, and how the frame's link settles the promise; the comparison
 * over the whole window and back with its editor's frame never moved; and what the frame does — the editor page's work
 * (extension/src/viewer/run.ts) with the page's mode, the page told of the first frame and of the first edit.
 */
import { COMPARE_CONTRACT, COMPARE_NEEDS, compareSupport, expandable, mountCompare } from './compare';
import { graphics, runFrame } from './compareFrame';
import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CodeFontChoice } from '../codeFont';
import type { FrameLink } from './compareFrame';
import type { ControllerHooks, DiffShown, ReviewController } from '@extension/review-wasm';
import type { FromViewer } from '@src/shared/viewerProtocol';

type CodeFontLink = Required<CodeFontChoice> | null;

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
  // The page's language is a global of the words' engine: back to English for the next test.
  const { setLocale } = await import('@workspace/i18n/text');
  await setLocale('en');
});

/** A browser with WebGL 2 (jsdom has none). */
const withWebGl2 = () =>
  vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({ getExtension: () => ({ loseContext: () => undefined }) } as unknown as RenderingContext);

const frameOf = (element: HTMLElement) =>
  element.querySelector('iframe.kit-compare-frame') as (HTMLIFrameElement & { dtCompare: FrameLink }) | null;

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

/**
 * Mounting imports the extension's whole Compare page (a cold import of a large module graph): alone it takes well under
 * a second, beside the other packages' suites (`pnpm test`, six at once) it can take more than vi.waitFor's default.
 */
const LOAD = { timeout: 10_000 };

describe('mountCompare', () => {
  it('is contract 3, and asks the page for nothing but compiling wasm', () => {
    expect(COMPARE_CONTRACT).toBe(3);
    expect(COMPARE_NEEDS).toEqual({ scriptSrc: ["'wasm-unsafe-eval'"] });
  });

  it('refuses a browser that cannot run the editor, and leaves the element as it was', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const element = document.body.appendChild(document.createElement('div'));
    await expect(mountCompare(element, { locale: 'en' })).rejects.toThrow(/cannot run/);
    expect(element.childElementCount).toBe(0);
  });

  it("draws the extension's Compare page with the frame of this module, and resolves on the first frame", async () => {
    withWebGl2();
    const element = document.body.appendChild(document.createElement('div'));
    const used = vi.fn();
    const mounting = mountCompare(element, { locale: 'en', mode: 'dark', onUse: used });
    await vi.waitFor(() => expect(frameOf(element)).not.toBeNull(), LOAD);
    const live = element.querySelector<HTMLElement>('.dt-live')!;
    expect(live.dataset).toMatchObject({ tool: 'text-diff', theme: 'default-dark', mode: 'dark' });
    expect(live.querySelector('.dt-live-layers')).not.toBeNull();
    // The page's bar, a bar over each side with its actions, a strip of the editor's buttons over each side.
    expect(screen.getByRole('heading', { level: 3, name: 'Compare code' })).not.toBeNull();
    expect(screen.getByRole('combobox')).not.toBeNull();
    expect(live.querySelector('[data-action="swap"]')).not.toBeNull();
    for (const side of ['old', 'new'])
      for (const action of ['open', 'paste', 'copy', 'save', 'saveAs', 'edit', 'clear'])
        expect(live.querySelector(`[data-side="${side}"] [data-action="${action}"]`)).not.toBeNull();
    expect(live.querySelectorAll('.kit-compare-strips > .kit-editor-strip')).toHaveLength(2);

    const frame = frameOf(element)!;
    expect(frame.srcdoc).toMatch(/<html data-dt-compare-frame>/);
    expect(frame.srcdoc).toMatch(/<script type="module" src="[^"]+compare\.ts"><\/script>/);
    // The stylesheet's address is the build's (`?url`); vitest gives none of its own.
    expect(frame.srcdoc).toMatch(/<link rel="stylesheet" href="[^"]+">/);
    expect(frame.srcdoc).not.toMatch(/<style|style=/);
    const link = frame.dtCompare;
    expect(link.mode()).toBe('dark');
    const modes: string[] = [];
    link.onMode(mode => modes.push(mode));
    link.started();
    link.ready();
    const tool = await mounting;
    tool.setMode('light');
    expect(modes).toEqual(['light']);
    expect(live.dataset).toMatchObject({ theme: 'default-light', mode: 'light' });
    link.used();
    expect(used).toHaveBeenCalledOnce();
    act(() => tool.unmount());
    expect(element.childElementCount).toBe(0);
  });

  it("says the Compare page's words in the page's language", async () => {
    withWebGl2();
    const element = document.body.appendChild(document.createElement('div'));
    const mounting = mountCompare(element, { locale: 'ru' });
    await vi.waitFor(() => expect(frameOf(element)).not.toBeNull(), LOAD);
    const title = element.querySelector('.kit-compare-title')!.textContent;
    expect(title).not.toBe('Compare code');
    expect(title).toMatch(/[а-я]/i);
    frameOf(element)!.dtCompare.ready();
    act(() => void mounting.then(tool => tool.unmount()));
    await mounting;
  });

  it('rejects and takes the page away when the editor fails, or draws nothing once its module runs', async () => {
    withWebGl2();
    const element = document.body.appendChild(document.createElement('div'));
    const failing = mountCompare(element, { locale: 'en' });
    await vi.waitFor(() => expect(frameOf(element)).not.toBeNull(), LOAD);
    act(() => frameOf(element)!.dtCompare.failed(new Error('no wasm')));
    await expect(failing).rejects.toThrow('no wasm');
    expect(element.childElementCount).toBe(0);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const silent = mountCompare(element, { locale: 'en' });
    await vi.waitFor(() => expect(frameOf(element)).not.toBeNull(), LOAD);
    // The files may take as long as the network needs: no clock before the module runs.
    await vi.advanceTimersByTimeAsync(120_000);
    expect(frameOf(element)).not.toBeNull();
    frameOf(element)!.dtCompare.started();
    const caught = silent.catch((error: Error) => error);
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(String(await caught)).toMatch(/first frame/);
    expect(element.childElementCount).toBe(0);
  });

  it('goes over the whole window and back with its editor frame never moved (a moved frame would load again)', async () => {
    withWebGl2();
    const stage = document.body.appendChild(document.createElement('div'));
    const element = stage.appendChild(document.createElement('div'));
    const mounting = mountCompare(element, { locale: 'en' });
    await vi.waitFor(() => expect(frameOf(element)).not.toBeNull(), LOAD);
    const frame = frameOf(element)!;
    frame.dtCompare.ready();
    const tool = await mounting;
    const moved: Node[] = [];
    const watch = new MutationObserver(records =>
      records.forEach(record => moved.push(...record.removedNodes, ...record.addedNodes)),
    );
    watch.observe(document.body, { childList: true, subtree: true });
    const over = expandable(stage, { label: 'Text Diff' });
    over.expand();
    expect(stage.dataset.liveExpanded).toBe('');
    over.collapse();
    await Promise.resolve();
    watch.disconnect();
    expect(moved.filter(node => node === frame || node.contains(frame))).toEqual([]);
    expect(frameOf(element)).toBe(frame);
    over.dispose();
    act(() => tool.unmount());
  });
});

describe('the frame', () => {
  /** A frame of this document (jsdom), as the page makes it: its own window, the page its parent. */
  const frameWindow = () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    return frame.contentWindow as Window & typeof globalThis;
  };
  const fakeEditor = () => {
    const calls: string[] = [];
    let hooks: ControllerHooks = {};
    const controller = new Proxy({} as ReviewController, {
      // Not a thenable: `await` would wait on it for ever.
      get: (_target, key) =>
        key === 'then'
          ? undefined
          : (...args: unknown[]) => {
              calls.push(`${String(key)} ${JSON.stringify(args)}`);
              return key === 'focusedSide' ? null : undefined;
            },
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
  const linkOf = (font: CodeFontLink = null) => {
    const listeners: ((mode: 'light' | 'dark') => void)[] = [];
    const fontListeners: ((choice: CodeFontLink) => void)[] = [];
    return {
      mode: () => 'light' as const,
      onMode: (listener: (mode: 'light' | 'dark') => void) => void listeners.push(listener),
      setMode: (mode: 'light' | 'dark') => listeners.forEach(listener => listener(mode)),
      codeFont: () => font,
      onCodeFont: (listener: (choice: CodeFontLink) => void) => void fontListeners.push(listener),
      setCodeFont: (choice: CodeFontLink) => fontListeners.forEach(listener => listener(choice)),
      started: vi.fn<FrameLink['started']>(),
      ready: vi.fn<FrameLink['ready']>(),
      failed: vi.fn<FrameLink['failed']>(),
      used: vi.fn<FrameLink['used']>(),
    };
  };
  /** What the frame says to the page. */
  const heard = () => {
    const messages: FromViewer[] = [];
    window.addEventListener('message', event => messages.push(event.data as FromViewer));
    return messages;
  };

  it("runs the editor page's work: the page's mode, the page told of the first frame, its requests taken", async () => {
    const win = frameWindow();
    const said = heard();
    const editor = fakeEditor();
    const link = linkOf();
    await runFrame(link, win, editor.start);
    expect(editor.start.mock.calls[0]![0]).toMatchObject({ dark: false, backend: 'webgl' });
    expect(link.started).toHaveBeenCalledOnce();
    expect(link.ready).not.toHaveBeenCalled();
    editor.emit({ name: 'first-frame' });
    expect(link.ready).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(said).toContainEqual({ type: 'viewer/ready' }));
    link.setMode('dark');
    await vi.waitFor(() => expect(editor.calls).toContain('setTheme [{"dark":true}]'));
    // The Compare page's request, as it posts it.
    win.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'viewer/set-language', id: 1, language: 'rust' },
        origin: win.origin,
        // The page, as the frame sees it (jsdom's `parent` is not this test's `window` object).
        source: win.parent,
      }),
    );
    expect(editor.calls).toContain('setLanguage ["rust"]');
  });

  it("gives the editor the visitor's code font from its start, and follows it", async () => {
    const editor = fakeEditor();
    const link = linkOf({ family: 'jetbrains-mono', size: 15, ligatures: true });
    await runFrame(link, frameWindow(), editor.start);
    expect(editor.start.mock.calls[0]![0]).toMatchObject({
      codeFont: { family: 'JetBrains Mono', ligatures: true, size: 15 },
    });
    link.setCodeFont(null);
    await vi.waitFor(() =>
      expect(editor.calls).toContain('setCodeFont [{"family":"JetBrains Mono","ligatures":false}]'),
    );
  });

  it('tells the page of the first edit once, and not of the example being shown', async () => {
    const editor = fakeEditor();
    const link = linkOf();
    await runFrame(link, frameWindow(), editor.start);
    const shown = (cause: 'request' | 'edit') => editor.emit({ name: 'shown', shown: { cause } as DiffShown });
    shown('request');
    expect(link.used).not.toHaveBeenCalled();
    shown('edit');
    shown('edit');
    expect(link.used).toHaveBeenCalledOnce();
  });

  it('tells the page when the module does not start', async () => {
    const link = linkOf();
    await runFrame(link, frameWindow(), async () => Promise.reject(new Error('fetch failed')));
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
