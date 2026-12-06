/**
 * Every word of the Image Converter: one area, `tool-image-convert`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context
 * and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal, a failure and a note under a file are a `Say` — a code and what fills it —
 * and `sayWords` words it here (the logic's `sayEnglish` stays for whoever shows it as it is). Sizes, byte counts and
 * percentages are written in the language's own notation. PNG, JPEG, WebP, ICO, SVG, EXIF, sRGB, KiB and MiB names of
 * formats and standards, and `×` between the sides, stay as they are. The catalogue's `definition` and `history`
 * groups are the words of the definition for a host that lists the tool in another language; the definition itself
 * stays English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import {
  MAX_FILE_BYTES,
  MAX_OUTPUT_PIXELS,
  MAX_SIDE,
  MAX_SOURCE_PIXELS,
  MAX_SVG_BYTES,
} from '@workspace/tool-logic-image-convert';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { Say, Size } from '@workspace/tool-logic-image-convert';

const area = defineArea('tool-image-convert', en, code => import(`../locales/${code}.json`));

const named = (m: Message, name: string) => m({ name });

export const WORDS = wordsOf(area, {
  progress: { converting: (m: Message, done: number, total: number) => m({ done, total }) },
  drop: { imagesHint: (m: Message, files: number, megapixels: number) => m({ files, megapixels }) },
  announce: {
    convertedSome: (m: Message, done: number, count: number, failed: number) => m({ done, count, failed }),
  },
  errors: { whole: (m: Message, label: string, min: string, max: string) => m({ label, min, max }) },
  aria: { remove: named, preview: named, save: named },
  units: {
    valued: (m: Message, value: string, unit: string) => m({ value, unit }),
    withBinary: (m: Message, plain: string, binary: string) => m({ plain, binary }),
  },
  facts: {
    percent: (m: Message, value: string) => m({ value }),
    ofOriginal: (m: Message, ratio: string) => m({ ratio }),
    icoImages: (m: Message, count: number, sizes: string) => m({ count, sizes }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
  entry: {
    failedCount: (m: Message, count: number) => m({ count }),
    icons: (m: Message, source: string, parts: string, files: string) => m({ source, parts, files }),
  },
  says: {
    fileTooLarge: (m: Message, bytes: string, size: string, limit: string) => m({ bytes, size, limit }),
    svgTooLarge: (m: Message, bytes: string, size: string, limit: string) => m({ bytes, size, limit }),
    sourceTooManyPixels: (m: Message, size: string, megapixels: string, limit: string) =>
      m({ size, megapixels, limit }),
    notDecodable: (m: Message, format: string) => m({ format }),
    orientation: (m: Message, orientation: number) => m({ orientation: String(orientation) }),
    icoImages: (m: Message, count: number, size: string) => m({ count, size }),
    svgViewbox: (m: Message, size: string) => m({ size }),
    iconsEnlarged: (m: Message, size: string) => m({ size }),
    notEnlarged: (m: Message, size: string) => m({ size }),
    enlarged: (m: Message, size: string) => m({ size }),
    tooWide: (m: Message, size: string, limit: string) => m({ size, limit }),
    tooManyPixels: (m: Message, size: string, limit: string) => m({ size, limit }),
    cannotWrite: (m: Message, format: string) => m({ format }),
    failed: (m: Message, detail: string) => m({ detail }),
  },
});

/** The tool's words in one language. */
export type ImageConvertText = ReturnType<typeof WORDS.in>;

/** The words and the language they are in: what a function that words a number or a size needs. */
export interface Voice {
  TEXT: ImageConvertText;
  locale: LocaleCode;
}

const num = (voice: Voice, n: number, options?: Intl.NumberFormatOptions): string =>
  formatNumber(n, options, voice.locale);

/** '2,880 × 1,800' in the language's own digits and separators. */
export const sizeWords = (voice: Voice, size: Size): string => `${num(voice, size.width)} × ${num(voice, size.height)}`;

const oneDecimal = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;

/** '78 bytes', '96,432 bytes (94.2 KiB)', '3,214,000 bytes (3.1 MiB)'. */
export const bytesWords = (voice: Voice, bytes: number): string => {
  const { units } = voice.TEXT;
  const plain = units.byte(bytes);
  if (bytes < 1024) return plain;
  const [value, unit] =
    bytes < 1024 * 1024
      ? [bytes / 1024, units.kib]
      : bytes < 1024 * 1024 * 1024
        ? [bytes / 1024 / 1024, units.mib]
        : [bytes / 1024 / 1024 / 1024, units.gib];
  return units.withBinary(plain, units.valued(num(voice, value!, oneDecimal), unit!));
};

/** The size in MiB with one decimal, for refusals: '300.0 MiB'. */
const mibWords = (voice: Voice, bytes: number): string =>
  voice.TEXT.units.valued(num(voice, bytes / 1024 / 1024, oneDecimal), voice.TEXT.units.mib);

/** A whole number of MiB: '256 MiB'. */
const limitMib = (voice: Voice, bytes: number): string =>
  voice.TEXT.units.valued(num(voice, bytes / 1024 / 1024), voice.TEXT.units.mib);

/** Megapixels, rounded to a whole number when large and to one decimal when small. */
const megapixelsWords = (voice: Voice, size: Size): string => {
  const mp = (size.width * size.height) / 1_000_000;
  return mp >= 10 ? num(voice, Math.round(mp)) : num(voice, Math.round(mp * 10) / 10);
};

/** '3% of the original', '<1% of the original'. */
export const ratioWords = (voice: Voice, out: number, source: number): string => {
  if (source <= 0) return '';
  const exact = (100 * out) / source;
  const { facts } = voice.TEXT;
  return facts.ofOriginal(exact < 1 ? facts.lessThanOne : facts.percent(num(voice, Math.round(exact))));
};

/** What the tool says, in the tool's language (§5.9, §12): a refusal, a failure or a note under a file. */
export const sayWords = (voice: Voice, say: Say): string => {
  const s = voice.TEXT.says;
  const size = (): string => sizeWords(voice, say as Size);
  switch (say.code) {
    case 'file-too-large':
      return s.fileTooLarge(bytesWords(voice, say.bytes), mibWords(voice, say.bytes), limitMib(voice, MAX_FILE_BYTES));
    case 'svg-too-large':
      return s.svgTooLarge(bytesWords(voice, say.bytes), mibWords(voice, say.bytes), limitMib(voice, MAX_SVG_BYTES));
    case 'source-too-many-pixels':
      return s.sourceTooManyPixels(size(), megapixelsWords(voice, say), num(voice, MAX_SOURCE_PIXELS / 1_000_000));
    case 'size-unknown':
      return s.sizeUnknown;
    case 'undecodable':
      return s.undecodable;
    case 'svg-undrawable':
      return s.svgUndrawable;
    case 'svg-foreign-object':
      return s.svgForeignObject;
    case 'not-an-image':
      return s.notAnImage;
    case 'not-decodable':
      return s.notDecodable(say.format);
    case 'animated':
      return s.animated;
    case 'depth-16':
      return s.depth16;
    case 'cmyk':
      return s.cmyk;
    case 'orientation':
      return s.orientation(say.orientation);
    case 'ico-images':
      return s.icoImages(say.images, size());
    case 'svg-active':
      return s.svgActive;
    case 'svg-viewbox':
      return s.svgViewbox(size());
    case 'svg-default':
      return s.svgDefault;
    case 'jpeg-alpha':
      return s.jpegAlpha;
    case 'not-square':
      return s.notSquare;
    case 'icons-enlarged':
      return s.iconsEnlarged(size());
    case 'not-enlarged':
      return s.notEnlarged(size());
    case 'enlarged':
      return s.enlarged(size());
    case 'too-wide':
      return s.tooWide(size(), num(voice, MAX_SIDE));
    case 'too-many-pixels':
      return s.tooManyPixels(size(), num(voice, MAX_OUTPUT_PIXELS / 1_000_000));
    case 'cannot-write':
      return s.cannotWrite(say.format);
    case 'unreadable':
      return s.unreadable;
    case 'no-worker':
      return s.noWorker;
    case 'worker-stopped':
      return s.workerStopped;
    case 'failed':
      return s.failed(say.detail);
  }
};
