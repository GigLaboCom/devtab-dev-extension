/**
 * Every word of the YAML and JSON tool: one area, `tool-yaml-json`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool
 * is shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into
 * the context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of the tool comes as a reason (`reasonWords`) and the notes under the result
 * as data (`noteWords`), worded here. What the YAML library or the shared JSON scanner say about an input (the
 * diagnosis in `error.message`) is theirs and stays as they wrote it. The catalogue's `definition` and `history`
 * groups are the words of the definition (title, summary, the history declaration) for a host that lists the tool in
 * another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { ConvertNotes, ConvertReason, Direction } from '@workspace/tool-logic-yaml-json';

const area = defineArea('tool-yaml-json', en, code => import(`../locales/${code}.json`));

const place = (m: Message, line: number, column: number, message: string) =>
  m({ line: String(line), column: String(column), message });

export const WORDS = wordsOf(
  area,
  {
    options: {
      yamlVersion: (m: Message, version: string) => m({ version }),
    },
    messages: {
      stopped: (m: Message, reason: string) => m({ reason }),
      tooLarge: (m: Message, max: number) => m({ max }),
      fileTooLarge: (m: Message, max: number) => m({ max }),
      valid: (m: Message, name: string) => m({ name }),
      errorAt: place,
      errorAtMore: (m: Message, line: number, column: number, message: string, count: number) =>
        m({ line: String(line), column: String(column), message, count }),
      summary: (m: Message, size: string, lines: number) => m({ size, count: lines }),
      kilobytes: (m: Message, size: string) => m({ size }),
      megabytes: (m: Message, size: string) => m({ size }),
    },
    notes: {
      unknownTag: (m: Message, tag: string, line: number, column: number) =>
        m({ tag, line: String(line), column: String(column) }),
      unknownTags: (m: Message, count: number, tag: string, line: number, column: number) =>
        m({ count, tag, line: String(line), column: String(column) }),
    },
    errors: {
      aliasBomb: (m: Message, count: number) => m({ count }),
      resultTooLarge: (m: Message, max: number) => m({ max }),
      tooDeep: (m: Message, max: number) => m({ max: String(max) }),
      unknownAlias: (m: Message, name: string) => m({ name }),
      aliasCycle: (m: Message, name: string) => m({ name }),
      duplicateJsonKey: (m: Message, key: string) => m({ key }),
      duplicateYamlKey: (m: Message, key: string) => m({ key }),
      notFinite: (m: Message, source: string) => m({ source }),
      tagMismatch: (m: Message, tag: string) => m({ tag }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
    entry: {
      fromYaml: (m: Message, version: string) => m({ version }),
      errorAt: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
    },
  },
  {
    // Names of formats and a sample of each: never translated.
    yaml: 'YAML',
    json: 'JSON',
    toJson: 'YAML → JSON',
    toYaml: 'JSON → YAML',
    sampleYaml: 'key: value',
    sampleJson: '{"key": "value"}',
  },
);

/** The tool's words in one language. */
export type YamlJsonText = ReturnType<typeof WORDS.in>;

/** What limits the tool's own refusals quote: the budget of nodes aliases may expand to, the depth of nesting. */
export interface Limits {
  aliasBudget: number;
  maxOutput: number;
  maxDepth: number;
}

/** Why the tool refused an input, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: YamlJsonText, reason: ConvertReason, limits: Limits): string => {
  switch (reason.code) {
    case 'alias-bomb':
      return TEXT.errors.aliasBomb(limits.aliasBudget);
    case 'too-deep':
      return TEXT.errors.tooDeep(limits.maxDepth);
    case 'too-deep-parser':
      return TEXT.errors.tooDeepParser;
    case 'too-deep-printer':
      return TEXT.errors.tooDeepPrinter;
    case 'too-deep-convert':
      return TEXT.errors.tooDeepConvert;
    case 'result-too-large':
      return TEXT.errors.resultTooLarge(limits.maxOutput);
    case 'merge-needs-maps':
      return TEXT.errors.mergeNeedsMaps;
    case 'complex-key':
      return TEXT.errors.complexKey;
    case 'unknown-alias':
      return TEXT.errors.unknownAlias(reason.name);
    case 'alias-cycle':
      return TEXT.errors.aliasCycle(reason.name);
    case 'duplicate-json-key':
      return TEXT.errors.duplicateJsonKey(reason.key);
    case 'duplicate-yaml-key':
      return TEXT.errors.duplicateYamlKey(reason.key);
    case 'not-finite':
      return TEXT.errors.notFinite(reason.source);
    case 'tag-mismatch':
      return TEXT.errors.tagMismatch(reason.tag);
  }
};

/** The note lines under a result, in their order (the logic's `describeNotes` is the English of the specification). */
export const noteWords = (TEXT: YamlJsonText, notes: ConvertNotes, direction: Direction): string[] => {
  const lines: string[] = [];
  if (direction === 'yaml-to-json') {
    lines.push(TEXT.notes.lostInJson);
    if (notes.aliasesExpanded) lines.push(TEXT.notes.aliasesExpanded);
    if (notes.documents > 1) lines.push(TEXT.notes.documents(notes.documents));
    const [first] = notes.unknownTags;
    if (first) {
      lines.push(
        notes.unknownTags.length === 1
          ? TEXT.notes.unknownTag(first.message, first.line, first.column)
          : TEXT.notes.unknownTags(notes.unknownTags.length, first.message, first.line, first.column),
      );
    }
  }
  if (notes.inexactNumbers > 0) lines.push(TEXT.notes.inexactNumbers(notes.inexactNumbers));
  return lines;
};
