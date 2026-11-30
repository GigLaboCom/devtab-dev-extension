/**
 * The HTML Preview tool's history helpers (the component's chunk only): the words are in ./text; the widths of §4, the history label, search text and payload guard.
 */
import type { HtmlPreviewPayload } from './history';
import type { HtmlPreviewText } from './text';

export type Width = HtmlPreviewPayload['width'];
/** §4: the widths offered, in this order; the label is `Fit` in the tool's language or `375 px` (see ./text). */
export const WIDTHS: ReadonlyArray<{ value: Width }> = [
  { value: 'fit' },
  { value: '375' },
  { value: '768' },
  { value: '1024' },
];
export const isWidth = (value: unknown): value is Width => WIDTHS.some(w => w.value === value);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** The words of a piece of markup, roughly: tags, comments, styles and scripts out, a few entities decoded. */
const words = (markup: string): string =>
  markup
    .replace(/<!--[^]*?-->|<(style|script|head|title)\b[^]*?<\/\1\s*>|<[^>]*>/gi, ' ')
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name: string) => ENTITIES[name] ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/** History's label: the document's title or its first words (up to 60), the size, `HTML copied` for a commit. */
export const entryLabel = (TEXT: HtmlPreviewText, input: string, payload: HtmlPreviewPayload): string => {
  const start = input.slice(0, 2000);
  const title = /<title\b[^>]*>([^<]{1,200})<\/title>/i.exec(start)?.[1];
  const line = words(title ?? start);
  return [
    line.length > 60 ? `${line.slice(0, 59)}…` : line,
    TEXT.entry.characters(input.length),
    payload.action === 'copy' ? TEXT.entry.copied : '',
  ]
    .filter(Boolean)
    .join(' · ');
};

/** What History's text search looks in: the start of the HTML. */
export const excerpt = (input: string): string => input.slice(0, 2000);

/** A schema 1 payload, or the defaults for anything else. */
export const readPayload = (payload: unknown): HtmlPreviewPayload => {
  const width = (payload as { width?: unknown } | null)?.width;
  return { width: isWidth(width) ? width : 'fit' };
};
