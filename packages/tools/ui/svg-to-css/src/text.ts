/**
 * Every word of the SVG to CSS tool: one area, `tool-svg-to-css`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal comes as a reason (`reasonWords`), the notes as data (`noteWords`) and the
 * sizes as numbers (`sizesWords`). The catalogue's `definition` and `history` groups are the words of the definition
 * (title, summary, the history declaration) for a host that lists the tool in another language; the definition itself
 * stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { Encoding, Output, SvgErrorInfo, SvgNote } from '@workspace/tool-logic-svg-to-css';

const area = defineArea('tool-svg-to-css', en, code => import(`../locales/${code}.json`));

const sizes = (m: Message, count: number, name: string, other: number) => m({ count, name, other });

export const WORDS = wordsOf(
  area,
  {
    messages: {
      sizes,
      tooLarge: (m: Message, max: number) => m({ max }),
      fileTooLarge: (m: Message, max: number) => m({ max }),
      sizesShorter: sizes,
      shown: (m: Message, shown: number, length: number) => m({ shown, count: length }),
    },
    errors: {
      notWellFormedAt: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
      wrongRoot: (m: Message, name: string) => m({ name }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
  },
  {
    // Names of CSS properties, forms and formats: never translated.
    svg: 'SVG',
    css: 'CSS',
    base64: 'Base64',
    outputs: {
      'background-image': 'background-image',
      'mask-image': 'mask-image',
      url: 'url()',
      'data-uri': 'Data URI',
    } as Readonly<Record<Output, string>>,
    placeholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">…</svg>',
  },
);

/** The tool's words in one language. */
export type SvgToCssText = ReturnType<typeof WORDS.in>;

/** Why the SVG was refused, in the tool's language; the English as it came when there is no reason. */
export const reasonWords = (TEXT: SvgToCssText, error: SvgErrorInfo): string => {
  const { reason } = error;
  if (!reason) return error.message;
  if (reason.code === 'wrong-root') return TEXT.errors.wrongRoot(reason.name);
  return error.line !== undefined && error.column !== undefined
    ? TEXT.errors.notWellFormedAt(error.line, error.column)
    : TEXT.errors.notWellFormed;
};

/** The notes under the result (the logic's `describeNotes` is the English of the specification). */
export const noteWords = (TEXT: SvgToCssText, notes: readonly SvgNote[]): string[] =>
  notes.map(n =>
    n.kind === 'active-content'
      ? TEXT.notes.activeContent
      : n.attribute === 'xmlns'
        ? TEXT.notes.addedXmlns
        : TEXT.notes.addedXlink,
  );

/** The name of an encoding as the options draw it. */
export const encodingName = (TEXT: SvgToCssText, encoding: Encoding): string =>
  encoding === 'base64' ? TEXT.base64 : TEXT.options.urlEncoded;

/** `<N> characters · Base64: <M>` (or the other way round), `(shorter)` after the smaller when it is not the current. */
export const sizesWords = (
  TEXT: SvgToCssText,
  sizesOf: { url: number; base64: number },
  encoding: Encoding,
): string => {
  const [mine, other, otherName] =
    encoding === 'url'
      ? [sizesOf.url, sizesOf.base64, encodingName(TEXT, 'base64')]
      : [sizesOf.base64, sizesOf.url, encodingName(TEXT, 'url')];
  return (other < mine ? TEXT.messages.sizesShorter : TEXT.messages.sizes)(mine, otherName, other);
};
