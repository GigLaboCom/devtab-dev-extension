/**
 * Labels, search text and payload guards of the Base64 tool's history entries (the component's chunk only). A label is
 * written in the tool's language when the entry is recorded and kept as it was written.
 */
import type { Base64Payload, LineLength, Mode } from './history';
import type { Base64Text } from './text';
import type { Base64Alphabet } from '@workspace/tool-logic-base64';

const alphabetLabel = (TEXT: Base64Text, alphabet: Base64Alphabet): string =>
  alphabet === 'url' ? TEXT.options.urlSafe : TEXT.options.standard;

export const entryLabel = (TEXT: Base64Text, p: Base64Payload, inputLength: number): string =>
  [
    p.mode === 'encode' ? TEXT.entry.encode : TEXT.entry.decode,
    p.mode === 'encode' ? alphabetLabel(TEXT, p.alphabet) : '',
    p.mode === 'encode' && p.padding !== (p.alphabet === 'standard')
      ? p.padding
        ? TEXT.entry.padding
        : TEXT.entry.noPadding
      : '',
    p.mode === 'encode' && p.lineLength ? TEXT.entry.linesOf(p.lineLength) : '',
    p.outcome === 'hex' ? TEXT.entry.hex : '',
    p.outcome === 'error'
      ? p.error?.line === undefined
        ? TEXT.entry.dataUrl
        : TEXT.entry.errorAt(p.error.line, p.error.column ?? 0)
      : '',
    TEXT.entry.characters(inputLength),
    p.action === 'copy' ? TEXT.entry.copied : p.action === 'swap' ? TEXT.entry.swapped : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** What History's text search looks in: the start of the input and of the result. */
export const excerpt = (input: string, output: string): string =>
  output === '' ? input.slice(0, 2000) : `${input.slice(0, 1000)}\n${output.slice(0, 1000)}`;

export const isMode = (v: unknown): v is Mode => v === 'encode' || v === 'decode';
export const isAlphabet = (v: unknown): v is Base64Alphabet => v === 'standard' || v === 'url';
export const isLineLength = (v: unknown): v is LineLength => v === 0 || v === 64 || v === 76;
