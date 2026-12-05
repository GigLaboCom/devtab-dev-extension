/**
 * Every word of the UUID / ULID tool: one area, `tool-uuid`, its catalogues in ../locales/<code>.json — English, the
 * source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in
 * it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context
 * and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of Inspect comes as a reason (`reasonWords`) and the rows of Inspect as ids
 * and data (`rowWords`, `valueWords`, `noteWords`), worded here. The catalogue's `definition` and `history` groups are
 * the words of the definition (title, summary, the history declaration) for a host that lists the tool in another
 * language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { NamespaceId, NoteId, ParseReason, RowId, ValueWords } from '@workspace/tool-logic-uuid';

const area = defineArea('tool-uuid', en, code => import(`../locales/${code}.json`));

// Positions are small whole numbers that never take a separator.
const position = (m: Message, at: number) => m({ position: String(at) });
const character = (m: Message, char: string, at: number) => m({ char, position: String(at) });

export const WORDS = wordsOf(area, {
  errors: {
    count: (m: Message, max: number) => m({ max }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  inspect: {
    values: {
      version: (m: Message, version: number, name: string) => m({ version: String(version), name }),
    },
    errors: {
      hyphen: position,
      notHex: character,
      ulidExcluded: character,
      ulidCharacter: character,
    },
  },
});

/** The tool's words in one language. */
export type UuidText = ReturnType<typeof WORDS.in>;

/** The names of the namespaces RFC 9562 defines: standards' names, the same in every language. */
const NAMESPACE_NAMES: Readonly<Record<NamespaceId, string>> = { dns: 'DNS', url: 'URL', oid: 'OID', x500: 'X.500' };

/** A namespace as the select and a history label name it. */
export const namespaceName = (TEXT: UuidText, id: NamespaceId | 'custom'): string =>
  id === 'custom' ? TEXT.namespaces.custom : NAMESPACE_NAMES[id];

/** Why Inspect refused the text, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: UuidText, reason: ParseReason): string => {
  const e = TEXT.inspect.errors;
  switch (reason.code) {
    case 'one-id':
      return e.onePerLine;
    case 'length':
      return reason.length > 100 ? e.lengthLong : e.length(reason.length);
    case 'hyphen':
      return e.hyphen(reason.position);
    case 'not-hex':
      return e.notHex(reason.char, reason.position);
    case 'ulid-excluded':
      return e.ulidExcluded(reason.char, reason.position);
    case 'ulid-character':
      return e.ulidCharacter(reason.char, reason.position);
    case 'ulid-first':
      return e.ulidFirst;
  }
};

/** The name of an Inspect row. `rand_a` and `rand_b` are RFC 9562's field names and stay as they are. */
export const rowWords = (TEXT: UuidText, id: RowId): string => {
  const r = TEXT.inspect.rows;
  switch (id) {
    case 'kind':
      return r.kind;
    case 'standard':
      return r.standard;
    case 'time':
      return r.time;
    case 'random':
      return r.random;
    case 'as-uuid':
      return r.asUuid;
    case 'version':
      return r.version;
    case 'variant':
      return r.variant;
    case 'clock-sequence':
      return r.clockSequence;
    case 'node':
      return r.node;
    case 'rand-a':
      return 'rand_a';
    case 'rand-b':
      return 'rand_b';
    case 'fields':
      return r.fields;
    case 'as-ulid':
      return r.asUlid;
  }
};

/** The accessible name of a row's copy button (the logic's `copy` is English, so the row id picks the words). */
export const copyWords = (TEXT: UuidText, id: RowId): string => {
  const c = TEXT.inspect.copy;
  switch (id) {
    case 'time':
      return c.time;
    case 'as-uuid':
      return c.asUuid;
    case 'as-ulid':
      return c.asUlid;
    default:
      return c.standard;
  }
};

/** A value that is a phrase: what the identifier is, which version, which variant, what the fields hold. */
export const valueWords = (TEXT: UuidText, words: ValueWords): string => {
  const v = TEXT.inspect.values;
  switch (words.code) {
    case 'nil':
      return v.nil;
    case 'max':
      return v.max;
    case 'no-version':
      return v.noVersion;
    case 'version':
      return v.version(
        words.version,
        words.known ? (v.versions as Readonly<Record<string, string>>)[`v${words.version}`]! : v.unknownVersion,
      );
    case 'variant':
      return v.variants[words.variant];
    case 'fields':
      return words.version === 2
        ? v.fields.dce
        : words.version === 4
          ? v.fields.random
          : words.version === 8
            ? v.fields.custom
            : v.fields.nameBased;
  }
};

/** The muted remark under a row's value. */
export const noteWords = (TEXT: UuidText, id: NoteId): string => {
  const n = TEXT.inspect.notes;
  return id === 'as-ulid' ? n.asUlid : id === 'as-uuid' ? n.asUuid : id === 'multicast' ? n.multicast : n.counter;
};
