/**
 * What the image viewer (step 22) checks before anything is decoded: the type from the bytes themselves — never the
 * file's name, never the companion's `type` taken on trust — and the size the header claims, so a decompression bomb
 * is never handed to the decoder. The rules are the Image Converter's (`@workspace/tool-logic-image-convert`: `sniffImage`,
 * `readHeader`, `orientedSize`), the same the companion follows (its `terminal/image.rs`).
 *
 * The images the viewer shows are the seam `ImageKinds` on the page's side (the companion has its own half): PNG, JPEG,
 * GIF, WebP, AVIF, BMP and ICO — what `createImageBitmap` decodes from bytes. SVG is markup and opens as text in the
 * editor; HEIC and TIFF are named, Chrome does not decode them.
 */
import { HEAD_BYTES, IMAGE_TYPES, orientedSize, readHeader, sniffImage } from '@workspace/tool-logic-image-convert';
import type { ImageKind } from '@workspace/tool-logic-image-convert';

/** Width × height a header may claim for the image to be decoded: the Image Converter's and Base64 Image's bound. */
export const MAX_IMAGE_PIXELS = 100_000_000;

/** Seam `ImageKinds`, the page's half: the kinds the viewer shows (`createImageBitmap` decodes them from bytes). */
export const SHOWN_KINDS: ReadonlySet<ImageKind> = new Set(['png', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'ico']);

export type Checked =
  /** To decode: its kind, the media type to decode it as, and the size it shows at (after an EXIF orientation). */
  | { ok: true; kind: ImageKind; name: string; mime: string; width: number; height: number }
  /** Not one the viewer shows, or not what the companion said it is; `format` names one Chrome cannot show. */
  | { ok: false; refused: 'unsupported'; format: string | null }
  /** The header claims more pixels than MAX_IMAGE_PIXELS. */
  | { ok: false; refused: 'too-many-pixels'; width: number; height: number }
  /** The header gives no size: nothing is decoded. */
  | { ok: false; refused: 'no-size' };

/** Checks an image's bytes against the media type the companion named, before a pixel is decoded. */
export const checkImage = (bytes: Uint8Array, announced: string): Checked => {
  const sniffed = sniffImage(bytes);
  if (!sniffed.ok)
    return {
      ok: false,
      refused: 'unsupported',
      format: sniffed.say.code === 'not-decodable' ? sniffed.say.format : null,
    };
  const { kind } = sniffed.type;
  if (!SHOWN_KINDS.has(kind) || sniffed.type.mime !== announced)
    return { ok: false, refused: 'unsupported', format: null };
  const header = readHeader(bytes.subarray(0, HEAD_BYTES), kind);
  if (!header.size) return { ok: false, refused: 'no-size' };
  const { width, height } = orientedSize(header.size, header.orientation);
  if (width * height > MAX_IMAGE_PIXELS) return { ok: false, refused: 'too-many-pixels', width, height };
  return { ok: true, kind, name: IMAGE_TYPES[kind].name, mime: sniffed.type.mime, width, height };
};
