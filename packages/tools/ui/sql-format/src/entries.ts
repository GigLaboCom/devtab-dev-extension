/** Payload, labels, search text and guards of the tool's history entries (the component's chunk only). */
import { dialectName, indentName, layoutName } from './text';
import { holdsCredentials } from '@workspace/tool-logic-sql-format';
import type { SqlFormatText } from './text';
import type {
  KeywordCase,
  SqlDialect,
  SqlIndent,
  SqlLayout,
  SqlOptions,
  SqlResult,
} from '@workspace/tool-logic-sql-format';

/** Payload of schema 1. `action` is set when the person took or asked for the result (committed). */
export type SqlFormatPayload = {
  dialect: SqlDialect;
  keywordCase: KeywordCase;
  indent: SqlIndent;
  layout: SqlLayout;
  outcome: 'ok' | 'error';
  error?: { message: string; line?: number; column?: number };
  action?: 'copy' | 'save' | 'run';
};

/** The secret kind when the query holds a password or a secret key by its own syntax (history.ts). */
export const kindOf = (input: string): 'format' | 'credentials' => (holdsCredentials(input) ? 'credentials' : 'format');

export const payloadOf = (
  options: SqlOptions,
  result: SqlResult,
  action?: SqlFormatPayload['action'],
): SqlFormatPayload => ({
  dialect: options.dialect,
  keywordCase: options.keywordCase,
  indent: options.indent,
  layout: options.layout,
  ...(result.ok
    ? { outcome: 'ok' as const }
    : {
        outcome: 'error' as const,
        error:
          'line' in result.error
            ? { message: result.error.message, line: result.error.line, column: result.error.column }
            : { message: result.error.message },
      }),
  ...(action ? { action } : {}),
});

/** `PostgreSQL · UPPER · 2 spaces · Tabular left · error at line 1, column 15 · 1,234 characters · copied`, in the tool's language. */
export const entryLabel = (TEXT: SqlFormatText, p: SqlFormatPayload, inputLength: number): string =>
  [
    dialectName(TEXT, p.dialect),
    TEXT.keywordCases[p.keywordCase],
    indentName(TEXT, p.indent),
    p.layout === 'standard' ? '' : layoutName(TEXT, p.layout),
    p.outcome === 'error'
      ? p.error?.line !== undefined
        ? TEXT.entry.errorAt(p.error.line, p.error.column ?? 0)
        : TEXT.entry.error
      : '',
    TEXT.entry.characters(inputLength),
    p.action ? TEXT.entry[p.action === 'copy' ? 'copied' : p.action === 'save' ? 'saved' : 'ran'] : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** What History's text search looks in: the start of the query and of the result. */
export const excerpt = (input: string, output: string): string =>
  output === '' ? input.slice(0, 2000) : `${input.slice(0, 1000)}\n${output.slice(0, 1000)}`;
