/**
 * Every word of the HTML Preview tool: one area, `tool-html-preview`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is
 * shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic counts what it removed (`RemovedCounts`) and the line "Not shown: …" is worded here from the counts; the
 * logic's own English (`removedText`) stays for whoever shows it as it is. The widths (375 px) and HTML stay as they
 * are written. The catalogue's `definition` and `history` groups are the words of the definition for a host that lists
 * the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { RemovedCounts } from '@workspace/tool-logic-html-preview';

const area = defineArea('tool-html-preview', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  removed: { line: (m: Message, list: string) => m({ list }) },
  errors: {
    tooLarge: (m: Message, max: number) => m({ max }),
    tooDeep: (m: Message, max: number) => m({ max }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
});

/** The tool's words in one language. */
export type HtmlPreviewText = ReturnType<typeof WORDS.in>;

/** §5.5, in the tool's language: "Not shown: 2 scripts, 1 external stylesheet."; '' when nothing was removed. */
export const removedWords = (TEXT: HtmlPreviewText, counts: RemovedCounts): string => {
  const r = TEXT.removed;
  const sheets = counts.stylesheets + counts.imports;
  const parts = [
    counts.scripts && r.scripts(counts.scripts),
    counts.handlers && r.handlers(counts.handlers),
    counts.images && r.images(counts.images),
    sheets && r.stylesheets(sheets),
    counts.frames && r.frames(counts.frames),
    counts.media && r.media(counts.media),
    counts.inactiveLinks && r.links(counts.inactiveLinks),
  ].filter(Boolean) as string[];
  // A plain comma list, as the logic's English writes it: Intl's unit list joins Russian with bare spaces.
  return parts.length === 0 ? '' : r.line(parts.join(', '));
};
