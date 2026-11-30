/** Labels, search text, payload guards and the option lists of the Hex and Text tool (the component's chunk only). */
import { formatName } from './text';
import type { BytesPerLine, HexAsciiPayload, Mode } from './history';
import type { HexAsciiText } from './text';
import type { OutputFormat, TextEncodingId } from '@workspace/tool-logic-hex-ascii';

/** §8: the Encoding select — the names of the encodings are the standards' own and never translated. */
export const ENCODINGS: ReadonlyArray<{ value: TextEncodingId; label: string }> = [
  { value: 'utf-8', label: 'UTF-8' },
  { value: 'utf-16le', label: 'UTF-16 LE' },
  { value: 'utf-16be', label: 'UTF-16 BE' },
  { value: 'iso-8859-1', label: 'ISO-8859-1' },
];

/** §8: the Format select's values (their words are the catalogue's: `formatLabel`). */
export const FORMATS: ReadonlyArray<{ value: OutputFormat }> = [
  { value: 'plain' },
  { value: 'spaced' },
  { value: 'colons' },
  { value: 'commas' },
  { value: 'c' },
  { value: 'escaped' },
  { value: 'dump' },
];

export const BYTES_PER_LINE: ReadonlyArray<{ value: BytesPerLine }> = [
  { value: 0 },
  { value: 8 },
  { value: 16 },
  { value: 32 },
];

export const isMode = (v: unknown): v is Mode => v === 'to-hex' || v === 'to-text';
export const isEncoding = (v: unknown): v is TextEncodingId => ENCODINGS.some(e => e.value === v);
export const isFormat = (v: unknown): v is OutputFormat => FORMATS.some(f => f.value === v);
export const isBytesPerLine = (v: unknown): v is BytesPerLine => v === 0 || v === 8 || v === 16 || v === 32;

const encodingLabel = (e: TextEncodingId): string => ENCODINGS.find(x => x.value === e)?.label ?? e;

/** "Text to hex · UTF-8 · Plain · 5 bytes": what the History list shows, in the tool's language. */
export const entryLabel = (TEXT: HexAsciiText, p: HexAsciiPayload, inputLength: number): string =>
  [
    p.mode === 'to-hex' ? TEXT.options.toHex : TEXT.options.toText,
    encodingLabel(p.encoding),
    p.mode === 'to-hex' ? formatName(TEXT, p.format) : '',
    p.mode === 'to-hex' && p.uppercase ? TEXT.entry.uppercase : '',
    p.mode === 'to-hex' && p.format !== 'dump' && p.bytesPerLine ? TEXT.entry.perLine(p.bytesPerLine) : '',
    p.outcome === 'error' && p.error ? TEXT.entry.errorAt(p.error.line, p.error.column) : '',
    p.byteCount !== undefined ? TEXT.bytes(p.byteCount) : '',
    p.firstInvalidByte !== undefined
      ? TEXT.entry.notValid(p.encoding === 'utf-8' ? 'UTF-8' : 'UTF-16', p.firstInvalidByte)
      : '',
    p.outcome === 'error' ? TEXT.entry.characters(inputLength) : '',
    p.action === 'copy' ? TEXT.entry.copied : p.action === 'swap' ? TEXT.entry.swapped : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** What History's text search looks in: the start of the input and of the result. */
export const excerpt = (input: string, output: string): string =>
  output === '' ? input.slice(0, 2000) : `${input.slice(0, 1000)}\n${output.slice(0, 1000)}`;
