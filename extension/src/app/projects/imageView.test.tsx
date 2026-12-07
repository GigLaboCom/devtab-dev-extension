/**
 * An image opened from a path in the terminal, on the Projects page (step 22; `#/projects/images/<id>`), through the
 * seam to the scripted companion — its `images` play the files, read again by every call — and a renderer played by a
 * fake (seam `ImageRenderer`: jsdom decodes nothing): the bar (name, place, type, size, weight, «Read-only»), the
 * canvas as large as the bitmap, Fit and 1:1, Reload reading the file as it is now, the lines of each refusal — the
 * companion's and the page's own checks (the type by the bytes, the bound on pixels) —, the tab's title, nothing asked
 * without a companion, and a bitmap that arrives after the person left closed unseen. No `<img>`, no `blob:`.
 */
import { SidePanels } from './SidePanels';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { DecodeFailed } from '@src/projects/imageView/renderer';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ImageRenderer } from '@src/projects/imageView/renderer';
import type { PermissionGate } from '@src/projects/permission';
import type { ReactElement } from 'react';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const enc = (text: string): Uint8Array => new TextEncoder().encode(text);

/** A PNG signature and an IHDR claiming any size: all the companion and the page's checks read before decoding. */
const png = (width: number, height: number): Uint8Array => {
  const out = new Uint8Array(8 + 12 + 13);
  out.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(out.buffer);
  view.setUint32(8, 13);
  out.set(enc('IHDR'), 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  out[24] = 8;
  out[25] = 6;
  return out;
};

const PLACE = { project: 'p_abcdefgh23', path: 'docs/logo.png' };

const gate = (held: boolean): PermissionGate => ({
  contains: () => Promise.resolve(held),
  request: () => Promise.resolve(held),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
});

/** The renderer played: each decoding recorded with its signal; answered at once with a bitmap of `size`, or held. */
const fakeRenderer = () => {
  const decodings: Array<{
    type: string;
    signal: AbortSignal;
    bitmap: ImageBitmap & { close: ReturnType<typeof vi.fn> };
    resolve: () => void;
    reject: (error: unknown) => void;
  }> = [];
  const state = { hold: false, size: { width: 64, height: 48 }, fail: false };
  const renderer: ImageRenderer = {
    decode: (_bytes, type, signal) =>
      new Promise((resolve, reject) => {
        const bitmap = { ...state.size, close: vi.fn() } as unknown as ImageBitmap & {
          close: ReturnType<typeof vi.fn>;
        };
        decodings.push({ type, signal, bitmap, resolve: () => resolve(bitmap), reject });
        if (state.fail) reject(new DecodeFailed('could not be decoded'));
        else if (!state.hold) resolve(bitmap);
      }),
  };
  return { renderer, decodings, state };
};

const open = ({
  images = { 'docs/logo.png': { bytes: png(64, 48), place: PLACE } } as Record<
    string,
    { bytes: Uint8Array; place: typeof PLACE | null }
  >,
  held = true,
  withImages = true,
  wrap = (backend: ProjectBackend) => backend,
  path = 'docs/logo.png',
  id,
}: {
  images?: Record<string, { bytes: Uint8Array; place: typeof PLACE | null }>;
  held?: boolean;
  withImages?: boolean;
  wrap?: (backend: ProjectBackend) => ProjectBackend;
  path?: string;
  id?: string;
} = {}) => {
  const fake = fakeCompanion({ terminal: 'allow', terminalImages: images });
  const backend = wrap(
    chosenBackend(
      createConnection({ permission: gate(held), openLink: fake.openLink, extension: '1', reload: vi.fn() }),
      demoBackend({ wait: () => Promise.resolve() }),
    ),
  );
  const drawn = fakeRenderer();
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => backend, { id: 'test' }),
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: onlyScratches(memoryScratches()),
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
    ...(withImages && { images: { renderer: drawn.renderer } }),
  };
  const image = id ?? (fake.companion.terminal.openImage(path)?.image as string);
  window.location.hash = `#/projects/images/${image}`;
  const Routed = (): ReactElement => <ProjectsPage route={useRoute()} behaviors={behaviors} />;
  render(<Routed />);
  return {
    fake,
    images,
    image,
    ...drawn,
    reads: () =>
      fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === 'terminal.readImage'),
  };
};

const bar = () => document.querySelector<HTMLElement>('header.kit-projects-bar')!;
const viewState = () => bar()?.getAttribute('data-image-view');
const canvas = () => document.querySelector<HTMLCanvasElement>('canvas.kit-projects-image-canvas')!;
const line = () => document.querySelector('.kit-projects-image .kit-projects-card')?.textContent;

let draws: Array<{ bitmap: unknown }> = [];
const getContext = HTMLCanvasElement.prototype.getContext;

beforeEach(() => {
  draws = [];
  // jsdom draws nothing: a 2D context that records what is drawn (the checkerboard's fills are not counted).
  HTMLCanvasElement.prototype.getContext = function () {
    return {
      fillStyle: '',
      fillRect: () => undefined,
      createPattern: () => ({}),
      drawImage: (bitmap: unknown) => draws.push({ bitmap }),
    };
  } as unknown as typeof getContext;
});

afterEach(() => {
  cleanup();
  HTMLCanvasElement.prototype.getContext = getContext;
  window.location.hash = '';
  document.title = '';
});

describe('the image viewer (step 22)', () => {
  it('shows the image: the bar, the canvas as large as the bitmap, drawn once and let go; the tab titled', async () => {
    const s = open();
    await settle(() => expect(viewState()).toBe('shown'));
    expect(s.reads()).toHaveLength(1);
    expect((s.reads()[0] as { params: unknown }).params).toEqual({ image: s.image });
    expect(bar().querySelector('h1')?.textContent).toBe('logo.png');
    expect(bar().textContent).toContain('docs/logo.png');
    expect(bar().querySelector('[data-image-facts]')?.textContent).toBe('PNG · 64 × 48 · 33 B');
    expect(bar().textContent).toContain('Read-only');
    expect([canvas().width, canvas().height]).toEqual([64, 48]);
    expect(canvas().hidden).toBe(false);
    expect(s.decodings.map(d => d.type)).toEqual(['image/png']);
    expect(draws).toEqual([{ bitmap: s.decodings[0]!.bitmap }]);
    expect(s.decodings[0]!.bitmap.close).toHaveBeenCalledOnce();
    expect(document.title).toBe('logo.png');
    // The address keeps the id: a reload reads the image again.
    expect(window.location.hash).toBe(`#/projects/images/${s.image}`);
  });

  it('no_img_no_blob: no <img>, no blob: or data: address, no object URL', async () => {
    const createObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL }));
    open();
    await settle(() => expect(viewState()).toBe('shown'));
    expect(document.querySelectorAll('img')).toHaveLength(0);
    expect(document.body.innerHTML).not.toMatch(/blob:|data:image/);
    expect(createObjectURL).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('themes: a new theme paints the picture again over its checkerboard — decoded once more, the bitmap let go', async () => {
    const s = open();
    await settle(() => expect(viewState()).toBe('shown'));
    const root = document.documentElement;
    act(() => {
      root.style.setProperty('--background', '#000000');
      root.style.setProperty('--muted', '#262626');
      root.setAttribute('data-theme', 'default-dark');
    });
    await settle(() => expect(draws).toHaveLength(2));
    expect(s.decodings).toHaveLength(2);
    expect(s.decodings.every(d => d.bitmap.close.mock.calls.length === 1)).toBe(true);
    expect(s.reads()).toHaveLength(1);
    expect(viewState()).toBe('shown');
    root.removeAttribute('style');
    root.removeAttribute('data-theme');
  });

  it('fit_and_actual: Fit by default; 1:1 shows its pixels — the canvas says which, each button whether pressed', async () => {
    open();
    await settle(() => expect(viewState()).toBe('shown'));
    const fit = screen.getByRole('button', { name: 'Fit' });
    const actual = screen.getByRole('button', { name: '1:1' });
    expect(canvas().getAttribute('data-scale')).toBe('fit');
    expect([fit.getAttribute('aria-pressed'), actual.getAttribute('aria-pressed')]).toEqual(['true', 'false']);
    fireEvent.click(actual);
    expect(canvas().getAttribute('data-scale')).toBe('actual');
    expect([fit.getAttribute('aria-pressed'), actual.getAttribute('aria-pressed')]).toEqual(['false', 'true']);
    fireEvent.click(fit);
    expect(canvas().getAttribute('data-scale')).toBe('fit');
    // Neither is drawn again: the scale is the canvas's CSS.
    expect(draws).toHaveLength(1);
  });

  it('reload: Reload reads the file again — as it is now', async () => {
    const s = open();
    await settle(() => expect(viewState()).toBe('shown'));
    s.images['docs/logo.png']!.bytes = png(32, 16);
    s.state.size = { width: 32, height: 16 };
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    await settle(() => expect(s.reads()).toHaveLength(2));
    await settle(() => expect([canvas().width, canvas().height]).toEqual([32, 16]));
    expect(bar().querySelector('[data-image-facts]')?.textContent).toBe('PNG · 32 × 16 · 33 B');
    expect(s.decodings.every(d => d.bitmap.close.mock.calls.length === 1)).toBe(true);
  });

  it('states: the terminal no longer allowed, the image gone, too large, HEIC now, no longer an image', async () => {
    const s = open();
    await settle(() => expect(viewState()).toBe('shown'));
    const reload = async (state: string): Promise<void> => {
      fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
      await settle(() => expect(viewState()).toBe(state));
    };
    s.fake.companion.terminalPosition('watch');
    await reload('not-allowed');
    expect(line()).toBe(
      'Images from the terminal open while the terminal is allowed on this computer (devtab terminal allow).',
    );
    expect(canvas().hidden).toBe(true);
    s.fake.companion.terminalPosition('allow');
    const big = new Uint8Array(5_242_881);
    big.set(png(64, 48));
    s.images['docs/logo.png']!.bytes = big;
    await reload('too-large');
    expect(line()).toBe('This image is 5.0 MiB; images up to 5.0 MiB open here.');
    s.images['docs/logo.png']!.bytes = enc('\0\0\0\u0018ftypheic\0\0\0\0mif1heic');
    await reload('unsupported');
    expect(line()).toBe('Chrome can’t show HEIC images.');
    s.images['docs/logo.png']!.bytes = enc('just text now');
    await reload('unsupported');
    expect(line()).toBe('This file isn’t an image Chrome shows.');
    expect(s.decodings).toHaveLength(1);
  });

  it('an id the companion does not know (it restarted, or forgot the oldest): the image is gone', async () => {
    const s = open({ id: 'i_aaaaaaaaaa' });
    await settle(() => expect(viewState()).toBe('gone'));
    expect(line()).toBe('This image isn’t available any more. Open it again from the terminal.');
    expect(s.decodings).toEqual([]);
  });

  it('pixel_bomb: a header claiming 20,000 × 20,000 is refused by the page before anything is decoded', async () => {
    const s = open({ images: { 'huge.png': { bytes: png(20_000, 20_000), place: null } }, path: 'huge.png' });
    await settle(() => expect(viewState()).toBe('too-many-pixels'));
    expect(line()).toBe('This image is 20,000 × 20,000: too large to show.');
    expect(bar().querySelector('h1')?.textContent).toBe('huge.png');
    expect(s.decodings).toEqual([]);
  });

  it('type_mismatch: the companion’s type is not taken on trust — bytes of another type are not decoded', async () => {
    const wrap = (backend: ProjectBackend): ProjectBackend => ({
      ...backend,
      name: backend.name,
      call: ((method, params, options) =>
        backend
          .call(method, params, options)
          .then(result =>
            method === 'terminal.readImage' ? { ...result, type: 'image/gif' } : result,
          )) as typeof backend.call,
    });
    const s = open({ wrap });
    await settle(() => expect(viewState()).toBe('unsupported'));
    expect(line()).toBe('This file isn’t an image Chrome shows.');
    expect(s.decodings).toEqual([]);
  });

  it('what Chrome cannot decode: one line', async () => {
    const s = open();
    s.state.fail = true;
    await settle(() => expect(viewState()).toBe('decode-failed'));
    expect(line()).toBe('Chrome couldn’t decode this image.');
    expect(draws).toEqual([]);
  });

  it('leaves_cleanly: left while it decodes — the signal fires, the late bitmap is closed and never drawn', async () => {
    const s = open();
    s.state.hold = true;
    await settle(() => expect(s.decodings).toHaveLength(1));
    act(() => {
      window.location.hash = '#/projects';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await settle(() => expect(canvas()).toBeNull());
    expect(s.decodings[0]!.signal.aborted).toBe(true);
    await act(async () => s.decodings[0]!.resolve());
    await idle();
    expect(s.decodings[0]!.bitmap.close).toHaveBeenCalledOnce();
    expect(draws).toEqual([]);
  });

  it('without a companion (the demo): the connection bar says why; nothing is asked or drawn', async () => {
    const s = open({ held: false, id: 'i_aaaaaaaaaa' });
    await settle(() => expect(document.querySelector('.kit-projects')?.getAttribute('data-backend')).toBe('demo'));
    await idle();
    expect(viewState()).toBe('waiting');
    expect(document.querySelector('.kit-projects-connection')).not.toBeNull();
    expect(s.reads()).toEqual([]);
    expect(s.decodings).toEqual([]);
  });

  it('a root without `images`: the address opens the section’s home', async () => {
    open({ withImages: false });
    await settle(() => screen.getByRole('heading', { name: 'Projects', level: 1 }));
    expect(bar()).toBeNull();
  });
});
