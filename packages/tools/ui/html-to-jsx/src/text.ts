/**
 * Every word of the HTML to JSX tool: one area, `tool-html-to-jsx`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context
 * and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic gives its notes as data (`JsxNote`); they are worded here (`noteWords`), and `describeNotes` of the logic
 * stays English for whoever shows it as it is. The sample markup in the placeholder, the names of tags, attributes and
 * Ctrl+Enter stay as they are written. The catalogue's `definition` and `history` groups are the words of the
 * definition for a host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatList } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { JsxNote } from '@workspace/tool-logic-html-to-jsx';

const area = defineArea('tool-html-to-jsx', en, code => import(`../locales/${code}.json`));

const names = (m: Message, list: string) => m({ names: list });

export const WORDS = wordsOf(area, {
  notes: { unknownEvents: names, unreadableHandlers: names, unwritable: names },
  status: { tooLarge: (m: Message, max: number) => m({ max }) },
  restore: { opened: (m: Message, label: string) => m({ label }) },
});

/** The tool's words in one language. */
export type HtmlToJsxText = ReturnType<typeof WORDS.in>;

/** A note under the result, in the tool's language (§5 «Заметки»). */
export const noteWords = (TEXT: HtmlToJsxText, locale: LocaleCode, note: JsxNote): string => {
  const n = TEXT.notes;
  const list = (items: string[]): string => formatList(items, { type: 'unit' }, locale);
  switch (note.kind) {
    case 'document':
      return n.document;
    case 'handlers':
      return n.handlers(note.count);
    case 'unknownEvents':
      return n.unknownEvents(list(note.names));
    case 'unreadableHandlers':
      return n.unreadableHandlers(list(note.names));
    case 'unwritable':
      return n.unwritable(list(note.names));
    case 'important':
      return n.important;
    case 'selected':
      return n.selected;
    case 'script':
      return n.script;
  }
};
