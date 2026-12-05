/**
 * Every word of the JSON Query tool: one area, `tool-json-query`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context
 * and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a query refused comes with a reason (`reasonWords`), the notes about a pattern and about
 * the document are worded here from the data the logic gives. What stays as it is: the RFC and I-Regexp names, the
 * JSONPath syntax in the hint and in the samples, `true`/`false`/`null`, the names of the functions, and the English
 * of the I-Regexp check inside the note about a pattern (that check is shared by no other tool, but its sentences
 * are not data yet) and of the shared JSON scanner's message about a document that is not JSON. The catalogue's
 * `definition` and `history` groups are the words of the definition for a host that lists the tool in another
 * language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { MAX_NODES, showKey } from '@workspace/tool-logic-json-query';
import type { DocumentFacts } from './runner';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { Expect, PatternNote, QueryError, QueryReason } from '@workspace/tool-logic-json-query';

const area = defineArea('tool-json-query', en, code => import(`../locales/${code}.json`));

const named = (m: Message, name: string) => m({ name });

export const WORDS = wordsOf(area, {
  status: {
    staleQueryNone: (m: Message, query: string) => m({ query }),
    documentTooLong: (m: Message, max: number) => m({ max }),
    valuesTooLarge: (m: Message, max: number) => m({ max }),
    pathsTooLarge: (m: Message, max: number) => m({ max }),
    staleQuery: (m: Message, results: string, query: string) => m({ results, query }),
    staleDocument: (m: Message, results: string) => m({ results }),
    stopped: (m: Message, time: string) => m({ time }),
    crashed: (m: Message, message: string) => m({ message }),
    shownRows: (m: Message, shown: string, count: number) => m({ shown, count }),
    documentError: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
  },
  errors: {
    position: (m: Message, position: string, message: string) => m({ position, message }),
    tooManyNodes: (m: Message, max: number) => m({ max }),
    tooLong: (m: Message, max: string) => m({ max }),
    unexpectedEnd: (m: Message, expected: string) => m({ expected }),
    unexpectedChar: (m: Message, what: string, expected: string) => m({ what, expected }),
    unexpectedInvisible: (m: Message, hex: string) => m({ hex }),
    unexpectedSurrogate: (m: Message, hex: string) => m({ hex }),
    unterminatedString: (m: Message, quote: string) => m({ quote }),
    escapeInvalid: (m: Message, char: string) => m({ char }),
    controlChar: (m: Message, hex: string, hint: string) => m({ hex, hint }),
    unknownFunction: named,
    argCount: (m: Message, name: string, count: number, got: number) => m({ name, count, got: String(got) }),
    argValueLogical: named,
    argValueSeveral: named,
    argValueLogicalCall: (m: Message, name: string, call: string) => m({ name, call }),
    argQueryLogical: named,
    argQueryLiteral: named,
    argQueryCall: named,
    valueNotTest: (m: Message, name: string, example: string) => m({ name, example }),
    logicalCompared: named,
    parenMissing: (m: Message, word: string) => m({ word }),
  },
  notes: {
    pattern: (m: Message, pattern: string, name: string, reason: string) => m({ pattern, name, reason }),
    at: (m: Message, key: string, line: number, column: number) =>
      m({ key, line: String(line), column: String(column) }),
    duplicate: (m: Message, at: string) => m({ at }),
    duplicates: (m: Message, count: number, at: string) => m({ count, at }),
  },
  options: {
    copyPath: (m: Message, number: string) => m({ number }),
    copyValue: (m: Message, number: string) => m({ number }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
});

/** The tool's words in one language. */
export type JsonQueryText = ReturnType<typeof WORDS.in>;

/** `No results`, `1 result`, `1,234 results`. */
export const countWords = (TEXT: JsonQueryText, n: number): string =>
  n === 0 ? TEXT.count.none : TEXT.count.results(n);

/** The same in the middle of a sentence or a label: `no results`. */
export const countInline = (TEXT: JsonQueryText, n: number): string =>
  n === 0 ? TEXT.count.noneLower : TEXT.count.results(n);

const EXPECT_KEY = {
  index: 'index',
  selector: 'selector',
  'comma-or-bracket': 'commaOrBracket',
  'member-after-dotdot': 'memberAfterDotdot',
  'member-after-dot': 'memberAfterDot',
  segment: 'segment',
  'comma-or-paren': 'commaOrParen',
  'paren-close': 'parenClose',
  operand: 'operand',
  'compare-value': 'compareValue',
} as const satisfies Record<Expect, keyof JsonQueryText['expected']>;

/** Why a query was refused, in the tool's language. */
export const reasonWords = (TEXT: JsonQueryText, locale: LocaleCode, reason: QueryReason): string => {
  const e = TEXT.errors;
  const expected = (x: Expect | undefined): string => (x ? TEXT.expected[EXPECT_KEY[x]] : '');
  switch (reason.code) {
    case 'too-long':
      return e.tooLong(formatNumber(reason.max, undefined, locale));
    case 'unexpected':
      switch (reason.what.kind) {
        case 'end':
          return e.unexpectedEnd(expected(reason.expected));
        case 'char':
          return e.unexpectedChar(reason.what.text, expected(reason.expected));
        case 'invisible':
          return e.unexpectedInvisible(reason.what.hex);
        case 'surrogate':
          return e.unexpectedSurrogate(reason.what.hex);
      }
      break;
    case 'nested-deep':
      return e.nestedDeep(reason.max);
    case 'unterminated-string':
      return e.unterminatedString(reason.quote);
    case 'escape-hex':
      return e.escapeHex;
    case 'escape-lone-surrogate':
      return e.escapeLoneSurrogate;
    case 'escape-invalid':
      return e.escapeInvalid(reason.char);
    case 'control-char':
      return e.controlChar(reason.hex, reason.hint);
    case 'digit-after-minus':
      return e.digitAfterMinus;
    case 'index-integer':
      return e.indexInteger;
    case 'leading-zeros':
      return e.leadingZeros;
    case 'minus-zero':
      return e.minusZero;
    case 'index-range':
      return e.indexRange;
    case 'digit-after-dot':
      return e.digitAfterDot;
    case 'digit-in-exponent':
      return e.digitInExponent;
    case 'filter-expected':
      return e.filterExpected;
    case 'spaces-after':
      return e.spacesAfter;
    case 'spaces-before':
      return e.spacesBefore;
    case 'unknown-function':
      return e.unknownFunction(reason.name);
    case 'arg-count':
      return e.argCount(reason.name, reason.takes, reason.got);
    case 'arg-value-logical':
      return e.argValueLogical(reason.name);
    case 'arg-value-several':
      return e.argValueSeveral(reason.name);
    case 'arg-value-logical-call':
      return e.argValueLogicalCall(reason.name, reason.call);
    case 'arg-query-logical':
      return e.argQueryLogical(reason.name);
    case 'arg-query-literal':
      return e.argQueryLiteral(reason.name);
    case 'arg-query-call':
      return e.argQueryCall(reason.name);
    case 'literal-alone':
      return e.literalAlone;
    case 'value-not-test':
      return e.valueNotTest(reason.name, reason.example);
    case 'not-comparable':
      return e.notComparable;
    case 'logical-compared':
      return e.logicalCompared(reason.name);
    case 'literals-lowercase':
      return e.literalsLowercase;
    case 'space-before-paren':
      return e.spaceBeforeParen;
    case 'paren-missing':
      return e.parenMissing(reason.word);
    case 'use-eq':
      return e.useEq;
    case 'use-and':
      return e.useAnd;
    case 'use-or':
      return e.useOr;
    case 'not-comparison':
      return e.notComparison;
    case 'at-outside-filter':
      return e.atOutsideFilter;
    case 'dollar-start':
      return e.dollarStart;
    case 'too-many-nodes':
      return e.tooManyNodes(MAX_NODES);
  }
  return '';
};

/** `Position 7: …` — a query error for people, in the tool's language; the place is 1-based, in UTF-16 units. */
export const queryErrorWords = (TEXT: JsonQueryText, locale: LocaleCode, error: QueryError): string => {
  const what = error.reason ? reasonWords(TEXT, locale, error.reason) : error.message;
  return error.start < 0 ? what : TEXT.errors.position(formatNumber(error.start + 1, undefined, locale), what);
};

/** What a run refused, in the tool's language: its reason, or the English message when it has none. */
export const refusalWords = (
  TEXT: JsonQueryText,
  locale: LocaleCode,
  refusal: { message: string; reason?: QueryReason },
): string => (refusal.reason ? reasonWords(TEXT, locale, refusal.reason) : refusal.message);

/** The note about a pattern of `match()` or `search()` that is not an I-Regexp. */
export const patternWords = (TEXT: JsonQueryText, note: PatternNote): string =>
  TEXT.notes.pattern(note.pattern, note.name, note.message);

/** The notes about a document the logic gives as data, in order (byte order mark, duplicate keys, inexact numbers). */
export const documentWords = (TEXT: JsonQueryText, facts: DocumentFacts): string[] => {
  const n = TEXT.notes;
  const out: string[] = [];
  if (facts.bom) out.push(n.bom);
  const dup = facts.duplicateKeys;
  const at = (d: (typeof dup)[number]): string => n.at(showKey(d.key), d.line, d.column);
  if (dup.length === 1) out.push(n.duplicate(at(dup[0]!)));
  else if (dup.length > 1) out.push(n.duplicates(dup.length, at(dup[0]!)));
  if (facts.inexactNumbers > 0) out.push(n.inexact(facts.inexactNumbers));
  return out;
};
