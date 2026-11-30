/**
 * The HTML Entities tool's history helpers (the component's chunk only): the words come from ./text; the history labels, search text and payload guards.
 */
import type { HtmlEntitiesPayload, Mode } from './history';
import type { HtmlEntitiesText } from './text';
import type { EncodeScope, NumericFormat } from '@workspace/tool-logic-html-entities';

/** How many unknown names the note shows; the rest is counted (§5, §6). */
const SHOWN_UNKNOWN = 5;

/** §6: `Not recognised, left as is: &unknown;, &foo;` — over five, `… &a5; and 3 more.` */
export const unknownWords = (TEXT: HtmlEntitiesText, unknown: readonly string[]): string => {
  const shown = unknown.slice(0, SHOWN_UNKNOWN).join(', ');
  const more = unknown.length - SHOWN_UNKNOWN;
  return more > 0 ? TEXT.notes.unknownMore(shown, more) : TEXT.notes.unknown(shown);
};

export const entryLabel = (TEXT: HtmlEntitiesText, p: HtmlEntitiesPayload, inputLength: number): string =>
  [
    p.mode === 'encode' ? TEXT.entry.encode : TEXT.entry.decode,
    p.mode === 'encode' && p.scope === 'nonAscii' ? `${TEXT.scopes.nonAscii} · ${TEXT.formats[p.format]}` : '',
    TEXT.entry.characters(inputLength),
    p.action === 'copy' ? TEXT.entry.copied : p.action === 'swap' ? TEXT.entry.swapped : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** What History's text search looks in: the start of the input and of the result. */
export const excerpt = (input: string, output: string): string =>
  output === '' ? input.slice(0, 2000) : `${input.slice(0, 1000)}\n${output.slice(0, 1000)}`;

export const isMode = (v: unknown): v is Mode => v === 'encode' || v === 'decode';
export const isScope = (v: unknown): v is EncodeScope => v === 'special' || v === 'nonAscii';
export const isFormat = (v: unknown): v is NumericFormat => v === 'decimal' || v === 'hex';
