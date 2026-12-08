/**
 * The SQL Formatter tool as a host lists it (docs/tools/specs/sql-format.md): the description, its history declaration and its
 * component, loaded only when the tool is opened. Data only: it imports its history declaration and nothing else at run
 * time — no logic, no library — so a host reads it at build time and lists the tool without its code.
 * Recognising pasted text is `./detect` (src/detect.ts).
 */
import { sqlFormatHistory } from './history';
import type { ToolDefinition } from '@workspace/tools-host';

export const definition: ToolDefinition = {
  id: 'sql-format',
  title: 'SQL Formatter',
  summary: 'Lay out SQL queries for reading: keywords, indentation, one clause per line.',
  keywords: [
    'sql',
    'format',
    'pretty',
    'beautify',
    'query',
    'postgresql',
    'mysql',
    'sqlite',
    'sql server',
    'oracle',
    'bigquery',
  ],
  order: 21,
  inPalette: true,
  history: sqlFormatHistory,
  // Its result comes from what the person gives it (a converter, an inspector): nothing to copy unasked.
  output: { origin: 'input' },
  load: () => import('./SqlFormatTool'),
};
