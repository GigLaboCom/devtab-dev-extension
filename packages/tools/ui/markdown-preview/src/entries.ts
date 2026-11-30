/**
 * The Markdown Preview tool's history helpers (the component's chunk only): the history label and search text. The words
 * of docs/tools/specs/markdown-preview.md §6 and §8 are in ./text.
 */
import type { MarkdownPreviewPayload } from './history';
import type { MarkdownPreviewText } from './text';

/** The first line with words in it, without its Markdown marks, as History's label starts: `Project · 1,234 characters`. */
const firstLine = (input: string): string => {
  const line = input
    .slice(0, 2000)
    .split('\n')
    .map(l => l.replace(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+(?:\[[ xX]\]\s+)?|\d{1,9}[.)]\s+)/, '').trim())
    .find(l => l !== '' && !/^[-=*_|:\s`~]+$/.test(l));
  if (line === undefined) return '';
  return line.length > 60 ? `${line.slice(0, 59)}…` : line;
};

/** The history label, in the tool's language at the moment it is recorded. */
export const entryLabel = (TEXT: MarkdownPreviewText, input: string, payload: MarkdownPreviewPayload): string =>
  [firstLine(input), TEXT.entry.characters(input.length), payload.action === 'copy' ? TEXT.entry.htmlCopied : '']
    .filter(Boolean)
    .join(' · ');

/** What History's text search looks in: the start of the Markdown. */
export const excerpt = (input: string): string => input.slice(0, 2000);
