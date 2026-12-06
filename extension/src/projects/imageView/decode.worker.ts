/**
 * Where the image viewer's picture is decoded (step 22): `createImageBitmap` of the bytes with the EXIF orientation
 * applied, off the page's thread — a large image would hold the page still while it decodes. Loaded from this file by
 * ./renderer.ts, never from `blob:` or `data:`; the bitmap goes back to the page by transfer. The bytes were checked by
 * the page before (./check.ts: the type, the bound on pixels).
 */

export interface DecodeRequest {
  bytes: Uint8Array;
  /** The media type the page checked the bytes are. */
  type: string;
}

export type DecodeReply = { ok: true; bitmap: ImageBitmap } | { ok: false; detail: string };

/** Decodes one request (`make` is `createImageBitmap`, a stand-in in the unit tests). */
export const decodeImage = async (
  { bytes, type }: DecodeRequest,
  make: (blob: Blob, options: ImageBitmapOptions) => Promise<ImageBitmap> = createImageBitmap,
): Promise<DecodeReply> => {
  try {
    const bitmap = await make(new Blob([bytes as Uint8Array<ArrayBuffer>], { type }), {
      imageOrientation: 'from-image',
    });
    return { ok: true, bitmap };
  } catch (error) {
    // Chrome refuses with a DOMException (an Error in Chrome, not in every DOM): its message either way.
    const message = (error as { message?: unknown } | null)?.message;
    return { ok: false, detail: typeof message === 'string' ? message : String(error) };
  }
};

/** The worker's global scope, as much of it as is used here (the extension compiles against the page's DOM types). */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<DecodeRequest>) => void) | null;
  postMessage: (reply: DecodeReply, transfer?: Transferable[]) => void;
};

// Only where this file runs as a worker (a page has a `document`; a unit test imports `decodeImage` alone).
if (typeof document === 'undefined')
  scope.onmessage = ({ data }) =>
    void decodeImage(data).then(reply => scope.postMessage(reply, reply.ok ? [reply.bitmap] : []));
