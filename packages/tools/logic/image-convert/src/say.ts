/**
 * What the tool says, as data (D55): a refusal, a failure or a note under a file is a code and what fills it, so the
 * page words it in its own language (`sayEnglish` is the English of the specification, for whoever shows it as it is).
 */
import {
  ANIMATED_NOTE,
  CMYK_NOTE,
  DEPTH_NOTE,
  JPEG_ALPHA_NOTE,
  NOT_SQUARE_NOTE,
  SIZE_UNKNOWN,
  SVG_ACTIVE_NOTE,
  SVG_DEFAULT_NOTE,
  SVG_FOREIGN_OBJECT,
  SVG_UNDRAWABLE,
  UNDECODABLE,
  fileTooLarge,
  icoNote,
  iconsEnlargedNote,
  orientationNote,
  svgTooLarge,
  svgViewBoxNote,
  tooManySourcePixels,
} from './inspect';
import { enlargedNote, notEnlargedNote, tooManyPixels, tooWide } from './resize';
import { NOT_AN_IMAGE, notDecodable } from './sniff';

/** A size in pixels, as the codes below carry it. */
type Pixels = { width: number; height: number };

export type Say =
  | { code: 'file-too-large'; bytes: number }
  | { code: 'svg-too-large'; bytes: number }
  | ({ code: 'source-too-many-pixels' } & Pixels)
  | { code: 'size-unknown' }
  | { code: 'undecodable' }
  | { code: 'svg-undrawable' }
  | { code: 'svg-foreign-object' }
  | { code: 'not-an-image' }
  | { code: 'not-decodable'; format: string }
  | { code: 'animated' }
  | { code: 'depth-16' }
  | { code: 'cmyk' }
  | { code: 'orientation'; orientation: number }
  | ({ code: 'ico-images'; images: number } & Pixels)
  | { code: 'svg-active' }
  | ({ code: 'svg-viewbox' } & Pixels)
  | { code: 'svg-default' }
  | { code: 'jpeg-alpha' }
  | { code: 'not-square' }
  | ({ code: 'icons-enlarged' } & Pixels)
  | ({ code: 'not-enlarged' } & Pixels)
  | ({ code: 'enlarged' } & Pixels)
  | ({ code: 'too-wide' } & Pixels)
  | ({ code: 'too-many-pixels' } & Pixels)
  | { code: 'cannot-write'; format: string }
  | { code: 'unreadable' }
  | { code: 'no-worker' }
  | { code: 'worker-stopped' }
  | { code: 'failed'; detail: string };

const px = (say: Pixels): { width: number; height: number } => ({ width: say.width, height: say.height });

/** The English of a `Say`, as the specification words it. */
export const sayEnglish = (say: Say): string => {
  switch (say.code) {
    case 'file-too-large':
      return fileTooLarge(say.bytes);
    case 'svg-too-large':
      return svgTooLarge(say.bytes);
    case 'source-too-many-pixels':
      return tooManySourcePixels(px(say));
    case 'size-unknown':
      return SIZE_UNKNOWN;
    case 'undecodable':
      return UNDECODABLE;
    case 'svg-undrawable':
      return SVG_UNDRAWABLE;
    case 'svg-foreign-object':
      return SVG_FOREIGN_OBJECT;
    case 'not-an-image':
      return NOT_AN_IMAGE;
    case 'not-decodable':
      return notDecodable(say.format);
    case 'animated':
      return ANIMATED_NOTE;
    case 'depth-16':
      return DEPTH_NOTE;
    case 'cmyk':
      return CMYK_NOTE;
    case 'orientation':
      return orientationNote(say.orientation);
    case 'ico-images':
      return icoNote(say.images, px(say));
    case 'svg-active':
      return SVG_ACTIVE_NOTE;
    case 'svg-viewbox':
      return svgViewBoxNote(px(say));
    case 'svg-default':
      return SVG_DEFAULT_NOTE;
    case 'jpeg-alpha':
      return JPEG_ALPHA_NOTE;
    case 'not-square':
      return NOT_SQUARE_NOTE;
    case 'icons-enlarged':
      return iconsEnlargedNote(px(say));
    case 'not-enlarged':
      return notEnlargedNote(px(say));
    case 'enlarged':
      return enlargedNote(px(say));
    case 'too-wide':
      return tooWide(px(say));
    case 'too-many-pixels':
      return tooManyPixels(px(say));
    case 'cannot-write':
      return `This browser cannot write ${say.format}.`;
    case 'unreadable':
      return 'This file could not be read.';
    case 'no-worker':
      return 'This browser cannot run the converter.';
    case 'worker-stopped':
      return 'The worker stopped.';
    case 'failed':
      return `The image could not be converted: ${say.detail}`;
  }
};
