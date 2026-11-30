/** Labels, search text and payload guards of the String Escape tool's history entries (the component's chunk only). */
import { DIALECT_NAMES, DIALECTS, quotesFor } from '@workspace/tool-logic-backslash-escape';
import type { BackslashEscapePayload, Mode } from './history';
import type { BackslashEscapeText } from './text';
import type { Dialect, Quote } from '@workspace/tool-logic-backslash-escape';

/** "Escape · JavaScript · single quotes · non-ASCII · with quotes · 12 characters · copied", in the tool's language. */
export const entryLabel = (TEXT: BackslashEscapeText, p: BackslashEscapePayload, inputLength: number): string => {
  const e = TEXT.entry;
  const quoteLabel: Record<Quote, string> = { '"': e.doubleQuotes, "'": e.singleQuotes, '`': e.backticks };
  return [
    p.mode === 'escape' ? e.escape : e.unescape,
    DIALECT_NAMES[p.dialect],
    p.mode === 'escape' && quotesFor(p.dialect).length > 1 ? quoteLabel[p.quote] : '',
    p.mode === 'escape' && p.nonAscii ? e.nonAscii : '',
    p.withQuotes ? e.withQuotes : '',
    p.outcome === 'error' && p.error ? e.errorAt(p.error.line, p.error.column) : '',
    e.characters(inputLength),
    p.action === 'copy' ? e.copied : p.action === 'swap' ? e.swapped : '',
  ]
    .filter(Boolean)
    .join(' · ');
};

/** What History's text search looks in: the start of the input and of the result. */
export const excerpt = (input: string, output: string): string =>
  output === '' ? input.slice(0, 2000) : `${input.slice(0, 1000)}\n${output.slice(0, 1000)}`;

export const isMode = (v: unknown): v is Mode => v === 'escape' || v === 'unescape';
export const isDialect = (v: unknown): v is Dialect => (DIALECTS as readonly unknown[]).includes(v);
export const isQuoteOf = (dialect: Dialect, v: unknown): v is Quote =>
  (quotesFor(dialect) as readonly unknown[]).includes(v);
