/**
 * Seam `ImageRenderer` (step 22) — what the image viewer draws its picture with. The default, `workerImageRenderer`:
 * `createImageBitmap` in a module worker of its own file (./decode.worker.ts), the bitmap drawn once on a `<canvas>`
 * by the viewer. Neither `<img>` nor `blob:` nor `data:`: a canvas needs no `img-src`, so the viewer works under the
 * pages' content security policy as it is and does not lean on Chrome loading `blob:` images under `'self'`.
 * Other variants: `<img>` from `blob:` (were the policy to name `blob:`), `ImageDecoder` for an animation's frames.
 *
 * Asynchronous, with the signal: the person may leave the image while it decodes — the worker is stopped then, and a
 * bitmap that still arrives is closed, never handed on.
 */
import type { DecodeReply, DecodeRequest } from './decode.worker';

/** Chrome could not decode the bytes (or the worker stopped). */
export class DecodeFailed extends Error {}

export interface ImageRenderer {
  /** A bitmap of checked bytes, to draw once and close; rejects with `DecodeFailed`, or the signal's reason. */
  decode(bytes: Uint8Array, type: string, signal: AbortSignal): Promise<ImageBitmap>;
}

/** One worker a decoding, stopped once it answers or the signal fires. */
export const workerImageRenderer: ImageRenderer = {
  decode: (bytes, type, signal) =>
    new Promise<ImageBitmap>((resolve, reject) => {
      if (signal.aborted) return reject(signal.reason);
      const worker = new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module', name: 'image-view' });
      const finish = (): void => {
        worker.terminate();
        signal.removeEventListener('abort', abort);
      };
      const abort = (): void => {
        finish();
        reject(signal.reason);
      };
      signal.addEventListener('abort', abort, { once: true });
      worker.onmessage = ({ data }: MessageEvent<DecodeReply>) => {
        finish();
        if (!data.ok) return reject(new DecodeFailed(data.detail));
        if (!signal.aborted) return resolve(data.bitmap);
        data.bitmap.close();
        reject(signal.reason);
      };
      worker.onerror = event => {
        event.preventDefault();
        finish();
        reject(new DecodeFailed(event.message || 'the decoding worker stopped'));
      };
      // A copy of its own goes to the worker (the bytes may be a view of a larger buffer).
      const copy = bytes.slice();
      worker.postMessage({ bytes: copy, type } satisfies DecodeRequest, [copy.buffer]);
    }),
};
