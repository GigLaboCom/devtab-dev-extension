/**
 * The image viewer's checks and its renderer (step 22): the type by the bytes — never the companion's word alone —, the
 * bound on pixels before anything is decoded, the EXIF orientation in the size shown, the worker's decoding with the
 * orientation applied, and the seam `ImageRenderer`'s default: one worker a decoding, stopped when the person leaves,
 * a late bitmap closed unseen. Headers are built byte by byte: the header is all the checks read.
 */
import { MAX_IMAGE_PIXELS, SHOWN_KINDS, checkImage } from './check';
import { decodeImage } from './decode.worker';
import { CHECKER_CELL, paintImage } from './paint';
import { DecodeFailed, workerImageRenderer } from './renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

const enc = (text: string): Uint8Array => new TextEncoder().encode(text);

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

/** A PNG signature and an IHDR claiming any size (its CRC left zero: nothing checks it before decoding). */
const png = (width: number, height: number): Uint8Array => {
  const chunk = new Uint8Array(12 + 13);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, 13);
  chunk.set(enc('IHDR'), 4);
  view.setUint32(8, width);
  view.setUint32(12, height);
  chunk[16] = 8;
  chunk[17] = 6;
  return concat(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk);
};

/** SOI, an APP1 EXIF holding one orientation tag, then a SOF0 of the size. */
const jpeg = (width: number, height: number, orientation: number): Uint8Array => {
  const tiff = new Uint8Array(8 + 2 + 12 + 4);
  const t = new DataView(tiff.buffer);
  tiff.set(enc('MM'), 0);
  t.setUint16(2, 42);
  t.setUint32(4, 8);
  t.setUint16(8, 1);
  t.setUint16(10, 0x0112);
  t.setUint16(12, 3);
  t.setUint32(14, 1);
  t.setUint16(18, orientation);
  const body = concat(enc('Exif\0\0'), tiff);
  const length = body.length + 2;
  return concat(
    Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, length >> 8, length & 0xff]),
    body,
    Uint8Array.from([0xff, 0xc0, 0, 17, 8, height >> 8, height & 0xff, width >> 8, width & 0xff, 3]),
    new Uint8Array(9),
  );
};

/** The start of a HEIC file: its `ftyp` box and brand. */
const HEIC = enc('\0\0\0\u0018ftypheic\0\0\0\0mif1heic');

describe('checkImage: what is decoded, and what never is', () => {
  it('a PNG the companion called one: its kind, the type’s name and the size of its header', () => {
    expect(checkImage(png(64, 48), 'image/png')).toEqual({
      ok: true,
      kind: 'png',
      name: 'PNG',
      mime: 'image/png',
      width: 64,
      height: 48,
    });
  });

  it('type_mismatch: the bytes decide — another type than the companion said, SVG, HEIC, text: not decoded', () => {
    expect(checkImage(png(64, 48), 'image/jpeg')).toEqual({ ok: false, refused: 'unsupported', format: null });
    expect(checkImage(enc('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml')).toEqual({
      ok: false,
      refused: 'unsupported',
      format: null,
    });
    expect(checkImage(HEIC, 'image/png')).toEqual({ ok: false, refused: 'unsupported', format: 'HEIC' });
    expect(checkImage(enc('hello, world'), 'image/png')).toEqual({ ok: false, refused: 'unsupported', format: null });
  });

  it('pixel_bomb: a header claiming more than 100 megapixels is refused before decoding; exactly 100 is not', () => {
    expect(checkImage(png(20_000, 20_000), 'image/png')).toEqual({
      ok: false,
      refused: 'too-many-pixels',
      width: 20_000,
      height: 20_000,
    });
    expect(MAX_IMAGE_PIXELS).toBe(100_000_000);
    expect(checkImage(png(10_000, 10_000), 'image/png')).toMatchObject({ ok: true, width: 10_000, height: 10_000 });
  });

  it('exif_orientation: a JPEG turned by its EXIF shows at the turned size', () => {
    expect(checkImage(jpeg(40, 20, 6), 'image/jpeg')).toMatchObject({ ok: true, name: 'JPEG', width: 20, height: 40 });
    expect(checkImage(jpeg(40, 20, 1), 'image/jpeg')).toMatchObject({ ok: true, width: 40, height: 20 });
  });

  it('a header without a size: nothing is decoded', () => {
    expect(checkImage(png(64, 48).subarray(0, 12), 'image/png')).toEqual({ ok: false, refused: 'no-size' });
  });

  it('seam ImageKinds, the page’s half: the seven the companion opens, SVG not among them', () => {
    expect([...SHOWN_KINDS].sort()).toEqual(['avif', 'bmp', 'gif', 'ico', 'jpeg', 'png', 'webp']);
  });
});

describe('the worker’s decoding', () => {
  it('createImageBitmap of the bytes as their type, with the EXIF orientation applied', async () => {
    const bitmap = { width: 20, height: 40, close: vi.fn() } as unknown as ImageBitmap;
    const make = vi.fn<(blob: Blob, options: ImageBitmapOptions) => Promise<ImageBitmap>>(() =>
      Promise.resolve(bitmap),
    );
    const bytes = jpeg(40, 20, 6);
    expect(await decodeImage({ bytes, type: 'image/jpeg' }, make)).toEqual({ ok: true, bitmap });
    const [blob, options] = make.mock.calls[0]!;
    expect(options).toEqual({ imageOrientation: 'from-image' });
    expect(blob.type).toBe('image/jpeg');
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
  });

  it('what Chrome cannot decode: the reason, no bitmap', async () => {
    const make = () => Promise.reject(new DOMException('The source image could not be decoded.', 'InvalidStateError'));
    expect(await decodeImage({ bytes: png(1, 1), type: 'image/png' }, make)).toEqual({
      ok: false,
      detail: 'The source image could not be decoded.',
    });
  });
});

describe('seam ImageRenderer: the worker renderer', () => {
  /** A worker played: what it was given, whether it was stopped, and its answer when the test gives it. */
  class FakeWorker {
    static made: FakeWorker[] = [];
    readonly url: string;
    readonly options: WorkerOptions | undefined;
    posted: Array<{ data: unknown; transfer: Transferable[] }> = [];
    terminated = false;
    onmessage: ((event: MessageEvent) => void) | null = null;
    onerror: ((event: ErrorEvent) => void) | null = null;
    constructor(url: URL, options?: WorkerOptions) {
      this.url = String(url);
      this.options = options;
      FakeWorker.made.push(this);
    }
    postMessage(data: unknown, transfer: Transferable[]): void {
      this.posted.push({ data, transfer });
    }
    terminate(): void {
      this.terminated = true;
    }
    answer(data: unknown): void {
      this.onmessage?.({ data } as MessageEvent);
    }
  }

  const bitmap = () => ({ width: 64, height: 48, close: vi.fn() }) as unknown as ImageBitmap & { close: () => void };

  afterEach(() => {
    vi.unstubAllGlobals();
    FakeWorker.made = [];
  });

  it('one module worker of its own file a decoding: a copy of the bytes goes over, the bitmap comes back', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const bytes = png(64, 48);
    const decoding = workerImageRenderer.decode(bytes, 'image/png', new AbortController().signal);
    const [worker] = FakeWorker.made;
    expect(worker!.url).toMatch(/\/decode\.worker\.ts\b/);
    expect(worker!.options).toEqual({ type: 'module', name: 'image-view' });
    const { data, transfer } = worker!.posted[0]!;
    expect(data).toEqual({ bytes, type: 'image/png' });
    // Transferred: the page's own bytes stay as they are.
    expect(transfer).toEqual([(data as { bytes: Uint8Array }).bytes.buffer]);
    expect((data as { bytes: Uint8Array }).bytes).not.toBe(bytes);
    const made = bitmap();
    worker!.answer({ ok: true, bitmap: made });
    expect(await decoding).toBe(made);
    expect(worker!.terminated).toBe(true);
  });

  it('leaves_cleanly: left while it decodes — the worker is stopped, a bitmap that still arrives is closed', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const stop = new AbortController();
    const decoding = workerImageRenderer.decode(png(64, 48), 'image/png', stop.signal);
    const [worker] = FakeWorker.made;
    stop.abort();
    await expect(decoding).rejects.toMatchObject({ name: 'AbortError' });
    expect(worker!.terminated).toBe(true);
    const late = bitmap();
    worker!.answer({ ok: true, bitmap: late });
    expect(late.close).toHaveBeenCalledOnce();
    // Already left: no worker is made at all.
    await expect(workerImageRenderer.decode(png(1, 1), 'image/png', stop.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(FakeWorker.made).toHaveLength(1);
  });

  it('what Chrome could not decode, or a worker that stopped: DecodeFailed', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const signal = new AbortController().signal;
    const refused = workerImageRenderer.decode(png(1, 1), 'image/png', signal);
    FakeWorker.made[0]!.answer({ ok: false, detail: 'could not be decoded' });
    await expect(refused).rejects.toBeInstanceOf(DecodeFailed);
    const stopped = workerImageRenderer.decode(png(1, 1), 'image/png', signal);
    const preventDefault = vi.fn();
    FakeWorker.made[1]!.onerror?.({ message: '', preventDefault } as unknown as ErrorEvent);
    await expect(stopped).rejects.toBeInstanceOf(DecodeFailed);
    expect(preventDefault).toHaveBeenCalled();
    expect(FakeWorker.made.every(w => w.terminated)).toBe(true);
  });
});

describe('painting: the checkerboard of the theme under the picture', () => {
  /** A canvas played: every call on its 2D context, and on the tile's, in order. */
  const fakeCanvas = () => {
    const calls: string[] = [];
    const context = (who: string) => ({
      set fillStyle(value: unknown) {
        calls.push(`${who}.fillStyle=${typeof value === 'string' ? value : 'pattern'}`);
      },
      fillRect: (...args: number[]) => calls.push(`${who}.fillRect(${args.join(',')})`),
      createPattern: (_tile: unknown, repeat: string) => (calls.push(`${who}.createPattern(${repeat})`), {}),
      drawImage: (_bitmap: unknown, x: number, y: number) => calls.push(`${who}.drawImage(${x},${y})`),
    });
    const tile = { width: 0, height: 0, getContext: () => context('tile') };
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => context('canvas'),
      ownerDocument: { createElement: () => tile },
    };
    return { canvas: canvas as unknown as HTMLCanvasElement, tile, calls };
  };
  const bitmap = { width: 64, height: 48 } as ImageBitmap;

  it('the canvas takes the picture’s size; the tile is drawn, then repeated over it, then the picture once', () => {
    const { canvas, tile, calls } = fakeCanvas();
    paintImage(canvas, bitmap, { light: '#ffffff', dark: '#f5f5f5' });
    expect([canvas.width, canvas.height]).toEqual([64, 48]);
    expect([tile.width, tile.height]).toEqual([2 * CHECKER_CELL, 2 * CHECKER_CELL]);
    expect(calls).toEqual([
      'tile.fillStyle=#ffffff',
      'tile.fillRect(0,0,16,16)',
      'tile.fillStyle=#f5f5f5',
      'tile.fillRect(0,0,8,8)',
      'tile.fillRect(8,8,8,8)',
      'canvas.createPattern(repeat)',
      'canvas.fillStyle=pattern',
      'canvas.fillRect(0,0,64,48)',
      'canvas.drawImage(0,0)',
    ]);
  });

  it('without the theme’s colours: the picture alone', () => {
    const { canvas, calls } = fakeCanvas();
    paintImage(canvas, bitmap, { light: '', dark: '' });
    expect(calls).toEqual(['canvas.drawImage(0,0)']);
  });
});
