/**
 * Why a sentence of the tool says what it says, as data for whoever words it (D55): a code and what fills it. The English
 * is the `message` (or note) the reason sits next to; a page shows its host's language from the reason. A diagnosis of
 * the shared JSON scanner or of the regular-expression engine has no reason: it is shown as it came.
 */

/** What the document holds, for «got …»: the kind, and for a string, a number or a boolean the text as written (cut). */
export type Got = { kind: 'object' | 'array' | 'null' } | { kind: 'string' | 'number' | 'boolean'; text: string };

/** Limits are written as in the schema; what the document has is a count. */
export type Reason =
  | { code: 'schema-false' }
  | { code: 'format'; format: string }
  | { code: 'type'; types: string[]; got: Got }
  | { code: 'enum'; values: string[]; more: number }
  | { code: 'const'; value: string }
  | { code: 'multiple-of' | 'maximum' | 'exclusive-maximum' | 'minimum' | 'exclusive-minimum'; limit: string; got: Got }
  | {
      code: 'min-length' | 'max-length' | 'min-items' | 'max-items' | 'min-properties' | 'max-properties';
      limit: string;
      got: string;
    }
  | { code: 'min-contains' | 'max-contains'; limit: string; got: string }
  | { code: 'pattern'; pattern: string }
  | { code: 'unique-items'; first: number; second: number }
  | { code: 'required'; name: string }
  | { code: 'dependent-required'; name: string; trigger: string }
  | { code: 'one-of-many'; count: number; matched: number[] }
  | { code: 'any-of-none' | 'one-of-none' | 'contains-none'; count: number }
  | { code: 'not' }
  | { code: 'additional-properties' | 'unevaluated-property'; name: string }
  | { code: 'property-name'; name: string; inner: Reason }
  | { code: 'item-not-allowed'; index: number; allowed: number }
  | { code: 'unevaluated-item'; index: number }
  | { code: 'schema-duplicate-key'; key: string; line: number; column: number }
  | { code: 'not-a-schema'; got: Got }
  | { code: 'unknown-vocabulary'; vocabulary: string }
  | { code: 'invalid-pattern'; pattern: string; why: string }
  | { code: 'ref-no-place'; ref: string }
  | { code: 'ref-unresolved'; uri: string; id: string }
  | { code: 'meta-too-deep' }
  | { code: 'schema-loop'; pointer: string }
  | { code: 'document-too-deep' }
  | { code: 'unresolved-ref'; uri: string }
  | { code: 'unknown-schema'; schema: string; draft: string }
  | { code: 'no-id' }
  | { code: 'same-id'; id: string }
  | { code: 'document-duplicate-key'; key: string; line: number; column: number }
  | { code: 'document-duplicate-keys'; count: number; key: string; line: number; column: number }
  | { code: 'inexact-numbers'; count: number }
  | { code: 'samples-merged'; count: number }
  | { code: 'one-sample' }
  | { code: 'wide-enums'; count: number; max: number };
