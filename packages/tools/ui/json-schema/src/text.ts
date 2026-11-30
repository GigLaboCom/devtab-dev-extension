/**
 * Every word of the JSON Schema tool: one area, `tool-json-schema`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in
 * it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: every sentence of the violations, the schema's problems and the notes comes with a
 * reason (`reasonWords`), worded here; the logic's English `message` is for whoever shows it as it is. What the shared
 * JSON scanner says about an input (the diagnosis in `error.message`) and what the regular-expression engine says about
 * a pattern is theirs and stays as they wrote it, as does the text Copy violations / Copy problems puts on the
 * clipboard (the logic's `violationsText`). The catalogue's `definition` and `history` groups are the words of the
 * definition (title, summary, the history declaration) for a host that lists the tool in another language; the
 * definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { MAX_ROWS, MAX_VIOLATIONS } from '@workspace/tool-logic-json-schema';
import type { Message } from '@workspace/i18n/text';
import type { Got, Reason } from '@workspace/tool-logic-json-schema';

const area = defineArea('tool-json-schema', en, code => import(`../locales/${code}.json`));

const place = (line: number, column: number) => ({ line: String(line), column: String(column) });

export const WORDS = wordsOf(
  area,
  {
    panes: {
      referencedN: (m: Message, n: number) => m({ n: String(n) }),
      removeReferenced: (m: Message, n: number) => m({ n: String(n) }),
    },
    place: {
      lineColumn: (m: Message, line: number, column: number) => m(place(line, column)),
      goTo: (m: Message, name: string, line: number, column: number) => m({ place: name, ...place(line, column) }),
    },
    messages: {
      stopped: (m: Message, ms: number) => m({ count: ms / 1000 }),
      stoppedInfer: (m: Message, ms: number) => m({ count: ms / 1000 }),
      crashed: (m: Message, message: string) => m({ message }),
      documentTooLong: (m: Message, megabytes: number) => m({ size: String(megabytes) }),
      samplesTooLong: (m: Message, megabytes: number) => m({ size: String(megabytes) }),
      schemaTooLong: (m: Message, megabytes: number) => m({ size: String(megabytes) }),
      problems: (m: Message, count: number, draft: string) => m({ count, draft }),
      shownRows: (m: Message, total: number) => m({ count: total, max: MAX_ROWS }),
      truncated: (m: Message) => m({ count: MAX_VIOLATIONS }),
      foundBy: (m: Message, id: string) => m({ id }),
      errorAt: (m: Message, line: number, column: number, message: string) => m({ ...place(line, column), message }),
    },
    draftLine: {
      fromSchema: (m: Message, name: string) => m({ name }),
      fromMeta: (m: Message, name: string) => m({ name }),
      fromFallback: (m: Message, name: string) => m({ name }),
    },
    types: {
      or: (m: Message, head: string, last: string) => m({ head, last }),
    },
    got: {
      string: (m: Message, text: string) => m({ text }),
    },
    reasons: {
      format: (m: Message, name: string, format: string) => m({ name, format }),
      type: (m: Message, types: string, got: string) => m({ types, got }),
      enum: (m: Message, values: string) => m({ values }),
      enumMore: (m: Message, values: string, count: number) => m({ values, count: String(count) }),
      const: (m: Message, value: string) => m({ value }),
      multipleOf: (m: Message, limit: string, got: string) => m({ limit, got }),
      maximum: (m: Message, limit: string, got: string) => m({ limit, got }),
      exclusiveMaximum: (m: Message, limit: string, got: string) => m({ limit, got }),
      minimum: (m: Message, limit: string, got: string) => m({ limit, got }),
      exclusiveMinimum: (m: Message, limit: string, got: string) => m({ limit, got }),
      minLength: (m: Message, limit: string, got: string) => m({ count: Number(limit), limit, got }),
      maxLength: (m: Message, limit: string, got: string) => m({ count: Number(limit), limit, got }),
      pattern: (m: Message, pattern: string) => m({ pattern }),
      minItems: (m: Message, limit: string, got: string) => m({ count: Number(limit), limit, got }),
      maxItems: (m: Message, limit: string, got: string) => m({ count: Number(limit), limit, got }),
      uniqueItems: (m: Message, first: number, second: number) => m({ first: String(first), second: String(second) }),
      minProperties: (m: Message, limit: string, got: string) => m({ count: Number(limit), limit, got }),
      maxProperties: (m: Message, limit: string, got: string) => m({ count: Number(limit), limit, got }),
      required: (m: Message, name: string) => m({ name }),
      dependentRequired: (m: Message, name: string, trigger: string) => m({ name, trigger }),
      oneOfMany: (m: Message, count: number, matched: string) => m({ count: String(count), matched }),
      additionalProperties: (m: Message, name: string) => m({ name }),
      propertyName: (m: Message, name: string, message: string) => m({ name, message }),
      itemNotAllowed: (m: Message, index: number, allowed: number) =>
        m({ count: allowed, index: String(index), allowed: String(allowed) }),
      minContains: (m: Message, limit: string, got: string) => m({ count: Number(limit), limit, got }),
      maxContains: (m: Message, limit: string, got: string) => m({ count: Number(limit), limit, got }),
      unevaluatedItem: (m: Message, index: number) => m({ index: String(index) }),
      unevaluatedProperty: (m: Message, name: string) => m({ name }),
      schemaDuplicateKey: (m: Message, key: string, line: number, column: number) => m({ key, ...place(line, column) }),
      notASchema: (m: Message, got: string) => m({ got }),
      unknownVocabulary: (m: Message, vocabulary: string) => m({ vocabulary }),
      invalidPattern: (m: Message, pattern: string, why: string) => m({ pattern, why }),
      refNoPlace: (m: Message, ref: string) => m({ ref }),
      refUnresolved: (m: Message, uri: string, id: string) => m({ uri, id }),
      schemaLoop: (m: Message, pointer: string) => m({ pointer }),
      unresolvedRef: (m: Message, uri: string) => m({ uri }),
    },
    notes: {
      unknownSchema: (m: Message, schema: string, draft: string) => m({ schema, draft }),
      sameId: (m: Message, id: string) => m({ id }),
      documentDuplicateKey: (m: Message, key: string, line: number, column: number) =>
        m({ key, ...place(line, column) }),
      documentDuplicateKeys: (m: Message, count: number, key: string, line: number, column: number) =>
        m({ count, key, ...place(line, column) }),
      wideEnums: (m: Message, count: number, max: number) => m({ count, max }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
  },
  {
    // The number sign of the tables' first column and samples of each input: never translated.
    numberSign: '#',
    sampleSchema: '{"type": "object", "properties": {"port": {"type": "integer"}}, "required": ["port"]}',
    sampleDocument: '{"port": 8080}',
    sampleReferenced: '{"$id": "https://example.com/schemas/address.json", "type": "object"}',
    sampleSamples: '{"id": 1, "name": "Ann", "tags": ["a"]}',
  },
);

/** The tool's words in one language. */
export type JsonSchemaText = ReturnType<typeof WORDS.in>;

const quote = (name: string): string => JSON.stringify(name);

const TYPE_KEYS = ['string', 'integer', 'number', 'object', 'array', 'boolean'] as const;
type TypeKey = (typeof TYPE_KEYS)[number];

/** `a string`, `a string or null`, `a string, a number or null`: the names in the tool's language. */
const typeList = (TEXT: JsonSchemaText, types: readonly string[]): string => {
  const words = types.map(t => (TYPE_KEYS.includes(t as TypeKey) ? TEXT.types[t as TypeKey] : t));
  const last = words[words.length - 1];
  return last === undefined || words.length === 1
    ? (words[0] ?? '')
    : TEXT.types.or(words.slice(0, -1).join(', '), last);
};

/** What the document holds, in the tool's language: `the string "8080"`, `1.5`, `true`, `null`, `an object`. */
const gotWords = (TEXT: JsonSchemaText, got: Got): string => {
  switch (got.kind) {
    case 'object':
      return TEXT.got.object;
    case 'array':
      return TEXT.got.array;
    case 'null':
      return 'null';
    case 'string':
      return TEXT.got.string(got.text);
    case 'number':
    case 'boolean':
      return got.text;
  }
};

/** The name of a format in the tool's language (an unknown format keeps its own name). */
const formatName = (TEXT: JsonSchemaText, format: string): string =>
  Object.hasOwn(TEXT.formats, format) ? (TEXT.formats as Readonly<Record<string, string>>)[format]! : format;

/** Why a sentence of the tool says what it says, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: JsonSchemaText, reason: Reason): string => {
  const R = TEXT.reasons;
  switch (reason.code) {
    case 'schema-false':
      return R.schemaFalse;
    case 'format':
      return R.format(formatName(TEXT, reason.format), quote(reason.format));
    case 'type':
      return R.type(typeList(TEXT, reason.types), gotWords(TEXT, reason.got));
    case 'enum':
      return reason.more > 0 ? R.enumMore(reason.values.join(', '), reason.more) : R.enum(reason.values.join(', '));
    case 'const':
      return R.const(reason.value);
    case 'multiple-of':
      return R.multipleOf(reason.limit, gotWords(TEXT, reason.got));
    case 'maximum':
      return R.maximum(reason.limit, gotWords(TEXT, reason.got));
    case 'exclusive-maximum':
      return R.exclusiveMaximum(reason.limit, gotWords(TEXT, reason.got));
    case 'minimum':
      return R.minimum(reason.limit, gotWords(TEXT, reason.got));
    case 'exclusive-minimum':
      return R.exclusiveMinimum(reason.limit, gotWords(TEXT, reason.got));
    case 'min-length':
      return R.minLength(reason.limit, reason.got);
    case 'max-length':
      return R.maxLength(reason.limit, reason.got);
    case 'min-items':
      return R.minItems(reason.limit, reason.got);
    case 'max-items':
      return R.maxItems(reason.limit, reason.got);
    case 'min-properties':
      return R.minProperties(reason.limit, reason.got);
    case 'max-properties':
      return R.maxProperties(reason.limit, reason.got);
    case 'min-contains':
      return R.minContains(reason.limit, reason.got);
    case 'max-contains':
      return R.maxContains(reason.limit, reason.got);
    case 'pattern':
      return R.pattern(reason.pattern);
    case 'unique-items':
      return R.uniqueItems(reason.first, reason.second);
    case 'required':
      return R.required(quote(reason.name));
    case 'dependent-required':
      return R.dependentRequired(quote(reason.name), quote(reason.trigger));
    case 'one-of-many':
      return R.oneOfMany(reason.count, reason.matched.join(', '));
    case 'any-of-none':
      return R.anyOfNone(reason.count);
    case 'one-of-none':
      return R.oneOfNone(reason.count);
    case 'contains-none':
      return R.containsNone(reason.count);
    case 'not':
      return R.not;
    case 'additional-properties':
      return R.additionalProperties(quote(reason.name));
    case 'unevaluated-property':
      return R.unevaluatedProperty(quote(reason.name));
    case 'property-name':
      return R.propertyName(quote(reason.name), reasonWords(TEXT, reason.inner));
    case 'item-not-allowed':
      return R.itemNotAllowed(reason.index, reason.allowed);
    case 'unevaluated-item':
      return R.unevaluatedItem(reason.index);
    case 'schema-duplicate-key':
      return R.schemaDuplicateKey(quote(reason.key), reason.line, reason.column);
    case 'not-a-schema':
      return R.notASchema(gotWords(TEXT, reason.got));
    case 'unknown-vocabulary':
      return R.unknownVocabulary(reason.vocabulary);
    case 'invalid-pattern':
      return R.invalidPattern(quote(reason.pattern), reason.why);
    case 'ref-no-place':
      return R.refNoPlace(reason.ref);
    case 'ref-unresolved':
      return R.refUnresolved(reason.uri, quote(reason.id));
    case 'meta-too-deep':
      return R.metaTooDeep;
    case 'schema-loop':
      return R.schemaLoop(reason.pointer);
    case 'document-too-deep':
      return R.documentTooDeep;
    case 'unresolved-ref':
      return R.unresolvedRef(reason.uri);
    case 'unknown-schema':
      return TEXT.notes.unknownSchema(reason.schema, reason.draft);
    case 'no-id':
      return TEXT.notes.noId;
    case 'same-id':
      return TEXT.notes.sameId(reason.id);
    case 'document-duplicate-key':
      return TEXT.notes.documentDuplicateKey(quote(reason.key), reason.line, reason.column);
    case 'document-duplicate-keys':
      return TEXT.notes.documentDuplicateKeys(reason.count, quote(reason.key), reason.line, reason.column);
    case 'inexact-numbers':
      return TEXT.notes.inexactNumbers(reason.count);
    case 'samples-merged':
      return TEXT.notes.samplesMerged(reason.count);
    case 'one-sample':
      return TEXT.notes.oneSample;
    case 'wide-enums':
      return TEXT.notes.wideEnums(reason.count, reason.max);
  }
};

/** `Draft 2020-12`, `Draft 7`: the draft's name opening a sentence. */
const capital = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

/** The line under the schema: which draft it is read as and where that came from. */
export const draftLineWords = (
  TEXT: JsonSchemaText,
  draftName: string,
  from: 'schema' | 'fallback' | 'meta',
): string => {
  const name = capital(draftName);
  return from === 'schema'
    ? TEXT.draftLine.fromSchema(name)
    : from === 'meta'
      ? TEXT.draftLine.fromMeta(name)
      : TEXT.draftLine.fromFallback(name);
};
