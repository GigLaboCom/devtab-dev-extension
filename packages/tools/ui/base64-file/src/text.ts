/**
 * Every word of the Base64 File tool: one area, `tool-base64-file`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate. A refusal of the input comes as a reason (`inputErrorWords`), what a name or a declared
 * type says against the bytes as findings (`findingWords`), a file's type as a type (`typeName`: the names of the
 * catalogue's `types` and `named` groups are the English names of the logic, by id), sizes and counts as numbers
 * (`sizeWords`) — all worded here, in the host's language, and numbered by Intl. What the page says after a step (a file
 * too large, a text kept out of the field) is kept as data (`Say`) and worded when shown, so a change of the language
 * rewords it. The names of the formats (Base64, Data URI, PEM, the file types' acronyms) stay as the standards write them.
 * The catalogue's `definition` and `history` groups are the words of the definition (title, summary, the history
 * declaration) for a host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { SHOWN_CHARS, withArticle } from '@workspace/tool-logic-base64-file';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { FileType, Finding, InputError, InputReason } from '@workspace/tool-logic-base64-file';

const area = defineArea('tool-base64-file', en, code => import(`../locales/${code}.json`));

// A line, a column and a percent are small whole numbers that never take a separator.
export const WORDS = wordsOf(area, {
  working: {
    encodingProgress: (m: Message, percent: number) => m({ percent: String(percent) }),
    decodingProgress: (m: Message, percent: number) => m({ percent: String(percent) }),
  },
  messages: {
    fileTooLarge: (m: Message, bytes: number, size: string) => m({ bytes, size }),
    textFileTooLarge: (m: Message, bytes: number, size: string) => m({ bytes, size }),
    shownCopy: (m: Message, shown: number, total: number) => m({ shown, total }),
    shownSave: (m: Message, shown: number, total: number) => m({ shown, total }),
    textShown: (m: Message, shown: number, size: number) => m({ shown, size }),
    pasted: (m: Message, chars: number) => m({ chars }),
    textFile: (m: Message, name: string, bytes: number) => m({ name, bytes }),
    errorAt: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
  },
  errors: {
    invalidCharacter: (m: Message, char: string) => m({ char }),
    pemNoEnd: (m: Message, label: string) => m({ label }),
  },
  findings: {
    nameIs: (m: Message, ext: string, type: string) => m({ ext, type }),
    declaredIs: (m: Message, declared: string, type: string) => m({ declared, type }),
    nameIsText: (m: Message, ext: string) => m({ ext }),
    declaredIsText: (m: Message, declared: string) => m({ declared }),
    nameNot: (m: Message, ext: string, type: string) => m({ ext, type }),
    nameNotText: (m: Message, ext: string) => m({ ext }),
    declaredNot: (m: Message, declared: string, type: string) => m({ declared, type }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  size: {
    kib: (m: Message, value: string) => m({ value }),
    mib: (m: Message, value: string) => m({ value }),
    gib: (m: Message, value: string) => m({ value }),
    tib: (m: Message, value: string) => m({ value }),
  },
  facts: {
    typeValue: (m: Message, name: string, mime: string) => m({ name, mime }),
  },
  entry: {
    linesOf: (m: Message, length: number) => m({ length: String(length) }),
  },
});

/** The tool's words in one language. */
export type Base64FileText = ReturnType<typeof WORDS.in>;

/** The words and the language they are in: what a function that words something outside a component takes. */
export interface Speech {
  TEXT: Base64FileText;
  code: LocaleCode;
}

/** What the page says after a step, as data (the words are chosen when it is shown, in the host's language). */
export type Say =
  | { kind: 'file-too-large'; bytes: number }
  | { kind: 'text-file-too-large'; bytes: number }
  | { kind: 'unreadable' }
  | { kind: 'not-text-file' }
  | { kind: 'pasted'; chars: number }
  | { kind: 'text-file'; name: string; bytes: number }
  | { kind: 'text-shown'; shown: number; size: number }
  | { kind: 'restore'; reason: 'locked' | 'newer-schema' | 'failed' }
  | { kind: 'opened'; label: string | null };

const number = (value: number, digits: number, code: LocaleCode): string =>
  formatNumber(value, { minimumFractionDigits: digits, maximumFractionDigits: digits }, code);

const UNITS = ['kib', 'mib', 'gib', 'tib'] as const;

/** A size in the largest binary unit with one decimal: «1.2 MiB» (the decimal mark is the language's). */
const humanSize = ({ TEXT, code }: Speech, bytes: number): string => {
  let value = bytes / 1024;
  let unit = 0;
  while (unit < UNITS.length - 1 && Number(value.toFixed(1)) >= 1024) {
    value /= 1024;
    unit++;
  }
  return TEXT.size[UNITS[unit]!](number(value, 1, code));
};

/** «1,269,328 bytes (1.2 MiB)»: the exact size, then the unit for people from 1 KiB up (§8). */
export const sizeWords = (speech: Speech, bytes: number): string => {
  const exact = speech.TEXT.size.bytes(bytes);
  return bytes < 1024 ? exact : `${exact} (${humanSize(speech, bytes)})`;
};

/** A size in the largest binary unit for the refusals: «2.5 GiB». */
const shortSize = (speech: Speech, bytes: number): string =>
  bytes < 1024 ? speech.TEXT.size.bytes(bytes) : humanSize(speech, bytes);

/** What a file type is called in the host's language: by its id, or (a type refined from a name) by its English name. */
export const typeName = ({ TEXT }: Speech, type: FileType): string => {
  const names = (type.id === 'by-name' ? TEXT.named : TEXT.types) as Readonly<Record<string, string>>;
  return names[type.id === 'by-name' ? type.name : type.id] ?? type.name;
};

/** A type in the facts: its name and its MIME type, «PDF document (application/pdf)». */
export const typeValue = (speech: Speech, type: FileType): string =>
  speech.TEXT.facts.typeValue(typeName(speech, type), type.mime);

/** «a PDF document» in English — the article the name is read aloud with; other languages name the type as it is. */
const typeInSentence = (speech: Speech, type: FileType): string =>
  speech.code === 'en' ? withArticle(typeName(speech, type)) : typeName(speech, type);

/** Why the input was refused, in the host's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: Base64FileText, reason: InputReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'invalid-character':
      return e.invalidCharacter(reason.char);
    case 'misplaced-padding':
      return e.misplacedPadding;
    case 'one-too-many':
      return e.oneTooMany;
    case 'no-comma':
      return e.noComma;
    case 'address':
      return e.address;
    case 'pem-begin':
      return e.pemBegin;
    case 'pem-no-end':
      return e.pemNoEnd(reason.label);
  }
};

/** The line under the input for a refused text: its place, then why. */
export const inputErrorWords = (TEXT: Base64FileText, error: InputError): string => {
  const why = error.reason ? reasonWords(TEXT, error.reason) : TEXT.messages.unreadable;
  return error.line !== undefined && error.column !== undefined
    ? TEXT.messages.errorAt(error.line, error.column, why)
    : why;
};

/** What a name or a declared type says against the bytes, in the host's language (§5.2). */
export const findingWords = (speech: Speech, finding: Finding): string => {
  const f = speech.TEXT.findings;
  switch (finding.code) {
    case 'name-is':
      return f.nameIs(finding.ext, typeInSentence(speech, finding.type));
    case 'declared-is':
      return f.declaredIs(finding.declared, typeInSentence(speech, finding.type));
    case 'name-is-text':
      return f.nameIsText(finding.ext);
    case 'declared-is-text':
      return f.declaredIsText(finding.declared);
    case 'name-not':
      return f.nameNot(finding.ext, typeInSentence(speech, finding.type));
    case 'name-not-text':
      return f.nameNotText(finding.ext);
    case 'declared-not':
      return f.declaredNot(finding.declared, typeInSentence(speech, finding.type));
    case 'also-zip':
      return f.alsoZip;
  }
};

/** What the page says after a step, in the host's language. */
export const sayWords = (speech: Speech, say: Say): string => {
  const m = speech.TEXT.messages;
  switch (say.kind) {
    case 'file-too-large':
      return m.fileTooLarge(say.bytes, shortSize(speech, say.bytes));
    case 'text-file-too-large':
      return m.textFileTooLarge(say.bytes, shortSize(speech, say.bytes));
    case 'unreadable':
      return m.unreadable;
    case 'not-text-file':
      return m.notTextFile;
    case 'pasted':
      return m.pasted(say.chars);
    case 'text-file':
      return m.textFile(say.name, say.bytes);
    case 'text-shown':
      return m.textShown(say.shown, say.size);
    case 'restore': {
      const r = speech.TEXT.restore;
      return say.reason === 'locked' ? r.locked : say.reason === 'newer-schema' ? r.newer : r.failed;
    }
    case 'opened':
      return speech.TEXT.restore.opened(say.label ?? speech.TEXT.restore.anEntry);
  }
};

/** The note under the shown part of a long output (§8): the first characters, and what Copy and Save do. */
export const shownWords = ({ TEXT }: Speech, length: number, copyable: boolean): string =>
  copyable ? TEXT.messages.shownCopy(SHOWN_CHARS, length) : TEXT.messages.shownSave(SHOWN_CHARS, length);

/** The number of characters of the Base64 text, in the host's language. */
export const charactersWords = ({ TEXT }: Speech, count: number): string => TEXT.entry.characters(count);
