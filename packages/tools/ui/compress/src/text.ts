/**
 * Every word of the Compress / Decompress tool: one area, `tool-compress`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is
 * shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal comes as a reason (`Why`, `HexWhy`, a Base64 reason — `reasonWords`), a size,
 * a ratio and the gzip header's fields as numbers and parts (`sizeWords`, `ratioWords`, `headerWords`), worded and
 * numbered here. The names of the formats (gzip, zlib, zstd, brotli), of the encodings (Hex, Base64) and the bytes of a
 * signature stay as the standards write them; the browser's own wording of a damaged stream stays English (it is
 * another program's text). The catalogue's `definition` and `history` groups are the words of the definition (title,
 * summary, the history declaration) for a host that lists the tool in another language; the definition itself stays
 * English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { MAX_TEXT_INPUT, headerFields, ratioParts, sizeParts } from '@workspace/tool-logic-compress';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { Base64Reason, Format, FormatChoice, GzipHeader, HexWhy, Why } from '@workspace/tool-logic-compress';

const area = defineArea('tool-compress', en, code => import(`../locales/${code}.json`));

// Positions, codes and ids are not quantities: they never take a separator.
const hex = (value: number, width: number): string => `0x${value.toString(16).padStart(width, '0')}`;

export const WORDS = wordsOf(area, {
  progress: {
    saving: (m: Message, percent: string) => m({ percent }),
    decompressing: (m: Message, percent: string) => m({ percent }),
    compressing: (m: Message, percent: string) => m({ percent }),
  },
  size: {
    kb: (m: Message, value: string) => m({ value }),
    mb: (m: Message, value: string) => m({ value }),
    gb: (m: Message, value: string) => m({ value }),
    tb: (m: Message, value: string) => m({ value }),
    gib: (m: Message, value: string) => m({ value }),
    exact: (m: Message, short: string, exact: string) => m({ short, exact }),
    ratio: (m: Message, value: string) => m({ value }),
    line: (m: Message, from: string, to: string) => m({ from, to }),
    lineWithRatio: (m: Message, from: string, to: string, ratio: string) => m({ from, to, ratio }),
  },
  facts: {
    file: (m: Message, name: string, size: string) => m({ name, size }),
    recognised: (m: Message, format: string, signature: string, sizes: string) => m({ format, signature, sizes }),
    plain: (m: Message, format: string, sizes: string) => m({ format, sizes }),
  },
  header: { unknownOs: (m: Message, os: number) => m({ os: String(os) }) },
  notes: {
    notUtf8: (m: Message, byte: number) => m({ byte }),
    nulByte: (m: Message, byte: number) => m({ byte }),
    gzipTrailing: (m: Message, count: number, at: number) => m({ count, at }),
    streamTrailing: (m: Message, count: number, at: number) => m({ count, at }),
    alsoCompressed: (m: Message, format: string) => m({ format }),
    tooLarge: (m: Message, size: string) => m({ size }),
    preview: (m: Message, size: string) => m({ size }),
    savedAs: (m: Message, name: string) => m({ name }),
  },
  errors: {
    placed: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
    invalidCharacter: (m: Message, char: string) => m({ char }),
    textTooLarge: (m: Message, max: number) => m({ max }),
    notHexDigit: (m: Message, char: string) => m({ char }),
    hexOdd: (m: Message, chunk: string) => m({ chunk }),
    gzipMethod: (m: Message, method: number) => m({ method: String(method) }),
    gzipFlags: (m: Message, flags: string) => m({ flags }),
    notZlib: (m: Message, cmf: string, flg: string) => m({ cmf, flg }),
    zlibDictionary: (m: Message, id: string) => m({ id }),
    damaged: (m: Message, detail: string) => m({ detail }),
    zstdDamaged: (m: Message, name: string) => m({ name }),
    notBrotli: (m: Message, name: string) => m({ name }),
    stopped: (m: Message, limit: string, input: string, ratio: string) => m({ limit, input, ratio }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
});

/** The tool's words in one language. */
export type CompressText = ReturnType<typeof WORDS.in>;

/** Why the tool's own page refused or could not finish — beside the logic's `Why`. */
export type PageWhy =
  { code: 'text-too-large' } | { code: 'save-needs-files' } | { code: 'not-saved' } | { code: 'worker-stopped' };
/** The failure of a read: the Base64 reader's, the hex reader's, with the place. */
export type PlaceWhy = { code: 'placed'; line: number; column: number; reason: Base64Reason | HexWhy };
/** A failure the page shows. `other` is a message of another program (the browser, a worker), as it came. */
export type Reason = Why | PageWhy | PlaceWhy | { code: 'other'; message: string };

const number = (value: number, digits: number, code: LocaleCode): string =>
  formatNumber(value, { maximumFractionDigits: digits }, code);

/** `5 bytes`, `1.2 KiB`: base 1 024, as the logic counts, in the tool's language. */
export const shortSizeWords = (TEXT: CompressText, code: LocaleCode, bytes: number): string => {
  const { value, unit } = sizeParts(bytes);
  const shown = number(value, 1, code);
  return unit === 'byte'
    ? TEXT.size.bytes(value)
    : unit === 'KiB'
      ? TEXT.size.kb(shown)
      : unit === 'MiB'
        ? TEXT.size.mb(shown)
        : unit === 'GiB'
          ? TEXT.size.gb(shown)
          : TEXT.size.tb(shown);
};

/** A size with the exact count when it is rounded: `812.6 MiB (852,040,121 bytes)`. */
export const sizeWords = (TEXT: CompressText, code: LocaleCode, bytes: number): string =>
  bytes < 1024
    ? shortSizeWords(TEXT, code, bytes)
    : TEXT.size.exact(shortSizeWords(TEXT, code, bytes), TEXT.size.bytes(bytes));

/** `R : 1`, two decimals, none above 100; empty for empty compressed data. */
export const ratioWords = (TEXT: CompressText, code: LocaleCode, original: number, compressed: number): string => {
  const parts = ratioParts(original, compressed);
  if (!parts) return '';
  const value = parts.whole
    ? formatNumber(parts.value, undefined, code)
    : formatNumber(parts.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }, code);
  return TEXT.size.ratio(value);
};

/** The facts line: `25 bytes → 5 bytes · ratio 0.20 : 1`, compressed first when decompressing. */
export const sizesWords = (
  TEXT: CompressText,
  code: LocaleCode,
  from: number,
  to: number,
  direction: 'decompress' | 'compress',
): string => {
  const ratio = direction === 'decompress' ? ratioWords(TEXT, code, to, from) : ratioWords(TEXT, code, from, to);
  const [a, b] = [shortSizeWords(TEXT, code, from), shortSizeWords(TEXT, code, to)];
  return ratio ? TEXT.size.lineWithRatio(a, b, ratio) : TEXT.size.line(a, b);
};

/** A format's name in the select and the facts: `gzip`, `zlib`, `zstd`, `brotli` are the standards' names. */
export const formatWords = (TEXT: CompressText, format: FormatChoice): string =>
  format === 'auto' ? TEXT.formats.auto : format === 'deflate-raw' ? TEXT.formats.deflateRaw : format;

/** The signature a recognised format is told by (§5.2): bytes, or the zlib header in words. */
export const signatureWords = (TEXT: CompressText, format: Format): string | null =>
  format === 'gzip' ? '1f 8b' : format === 'zstd' ? '28 b5 2f fd' : format === 'zlib' ? TEXT.facts.zlibHeader : null;

/** The facts line under the panes: `gzip (recognised by 1f 8b) · 25 bytes → 5 bytes · ratio 0.20 : 1`. */
export const factsWords = (
  TEXT: CompressText,
  code: LocaleCode,
  format: Format,
  recognised: boolean,
  inputBytes: number,
  outputBytes: number,
  direction: 'decompress' | 'compress',
): string => {
  const sizes = sizesWords(TEXT, code, inputBytes, outputBytes, direction);
  const name = format === 'deflate-raw' ? TEXT.formats.deflateRaw : format;
  const signature = recognised ? signatureWords(TEXT, format) : null;
  return signature ? TEXT.facts.recognised(name, signature, sizes) : TEXT.facts.plain(name, sizes);
};

/** The result's own format named in a note: `deflate`, not `Raw deflate`. */
export const nestedWords = (TEXT: CompressText, format: Format): string =>
  TEXT.notes.alsoCompressed(format === 'deflate-raw' ? 'deflate' : format);

const whyWords = (TEXT: CompressText, code: LocaleCode, why: Why): string => {
  const e = TEXT.errors;
  switch (why.code) {
    case 'file-empty':
      return e.fileEmpty;
    case 'not-recognised':
      return e.notRecognised;
    case 'not-gzip':
      return e.notGzip;
    case 'gzip-method':
      return e.gzipMethod(why.method);
    case 'gzip-flags':
      return e.gzipFlags(hex(why.flags, 2));
    case 'gzip-header-cut':
      return e.gzipHeaderCut;
    case 'not-zlib':
      return e.notZlib(hex(why.cmf, 2), hex(why.flg, 2));
    case 'zlib-dictionary':
      return e.zlibDictionary(hex(why.id, 8));
    case 'truncated':
      return e.truncated;
    case 'gzip-crc':
      return e.gzipCrc;
    case 'gzip-length':
      return e.gzipLength;
    case 'zlib-adler':
      return e.zlibAdler;
    case 'damaged':
      return e.damaged(why.detail);
    case 'invalid-deflate':
      return e.invalidDeflate;
    case 'junk-after-end':
      return e.junkAfterEnd;
    case 'not-zstd':
      return e.notZstd;
    case 'zstd-truncated':
      return e.zstdTruncated;
    case 'zstd-checksum':
      return e.zstdChecksum;
    case 'zstd-window':
      return e.zstdWindow;
    case 'zstd-damaged':
      return e.zstdDamaged(why.name);
    case 'brotli-truncated':
      return e.brotliTruncated;
    case 'not-brotli':
      return e.notBrotli(why.name);
    case 'read-failed':
      return e.readFailed;
    case 'cancelled':
      return e.cancelled;
    case 'brotli-too-large':
      return e.brotliTooLarge;
    case 'brotli-encoder-broke':
      return e.brotliEncoderBroke;
    case 'library-failed':
      return why.format === 'zstd'
        ? why.side === 'decoder'
          ? e.libraryZstdDecoder
          : e.libraryZstdEncoder
        : why.side === 'decoder'
          ? e.libraryBrotliDecoder
          : e.libraryBrotliEncoder;
    case 'stopped': {
      const limit =
        why.limit >= 1024 ** 3
          ? TEXT.size.gib(number(why.limit / 1024 ** 3, 1, code))
          : shortSizeWords(TEXT, code, why.limit);
      return e.stopped(limit, TEXT.size.bytes(why.input), ratioWords(TEXT, code, why.limit, why.input));
    }
  }
};

/** Why a text is not the bytes it should be: the Base64 reader's or the hex reader's reason. */
const readWords = (TEXT: CompressText, reason: Base64Reason | HexWhy): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'invalid-character':
      return e.invalidCharacter(reason.char);
    case 'misplaced-padding':
      return e.misplacedPadding;
    case 'one-too-many':
      return e.oneTooMany;
    case 'not-hex-digit':
      return e.notHexDigit(reason.char);
    case 'hex-odd':
      return e.hexOdd(reason.chunk);
    case 'hex-escape-empty':
      return e.hexEscapeEmpty;
    case 'hex-prefix-empty':
      return e.hexPrefixEmpty;
  }
};

/** A refusal in the tool's language (the logic and the page give it as data). */
export const reasonWords = (TEXT: CompressText, code: LocaleCode, reason: Reason): string => {
  switch (reason.code) {
    case 'text-too-large':
      return TEXT.errors.textTooLarge(MAX_TEXT_INPUT);
    case 'save-needs-files':
      return TEXT.errors.saveNeedsFiles;
    case 'not-saved':
      return TEXT.errors.notSaved;
    case 'worker-stopped':
      return TEXT.errors.workerStopped;
    case 'other':
      return reason.message;
    case 'placed':
      return TEXT.errors.placed(reason.line, reason.column, readWords(TEXT, reason.reason));
    default:
      return whyWords(TEXT, code, reason);
  }
};

/** The gzip header's rows (§5.5), in the tool's language; fields that are absent are left out. */
export const headerWords = (TEXT: CompressText, header: GzipHeader): Array<{ label: string; value: string }> => {
  const h = TEXT.header;
  const fields = headerFields(header);
  const rows: Array<{ label: string; value: string }> = [];
  if (fields.name !== undefined) rows.push({ label: h.name, value: fields.name });
  rows.push({ label: h.modified, value: fields.modified ?? h.notSet });
  if (fields.comment !== undefined) rows.push({ label: h.comment, value: fields.comment });
  rows.push({
    label: h.os,
    value:
      fields.os.kind === 'macos'
        ? h.macos
        : fields.os.kind === 'named'
          ? `${fields.os.name} (${fields.os.os})`
          : h.unknownOs(fields.os.os),
  });
  const flags = fields.extraFlags;
  if (flags)
    rows.push({
      label: h.extraFlags,
      value: flags.kind === 'maximum' ? h.maximum : flags.kind === 'fastest' ? h.fastest : String(flags.value),
    });
  if (fields.extraBytes !== undefined) rows.push({ label: h.extraField, value: TEXT.size.bytes(fields.extraBytes) });
  if (fields.headerCrc) rows.push({ label: h.headerCrc, value: h.present });
  return rows;
};
