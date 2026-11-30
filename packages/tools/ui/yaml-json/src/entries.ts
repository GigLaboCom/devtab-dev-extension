/** Payload, labels, search text and guards of the tool's history entries (the component's chunk only). */
import type { YamlJsonText } from './text';
import type { Direction, Layout, YamlVersion } from '@workspace/tool-logic-yaml-json';

/** Payload of schema 1. `action` is set when the person took the result (committed), absent for an edit snapshot. */
export type YamlJsonPayload = {
  direction: Direction;
  version: YamlVersion;
  layout: Layout;
  indent: 2 | 4;
  outcome: 'ok' | 'error';
  documents?: number;
  error?: { message: string; line: number; column: number };
  action?: 'copy' | 'save' | 'swap';
};

/** The words of an indent or a layout, in the tool's language. */
export const layoutLabel = (TEXT: YamlJsonText, layout: Layout): string =>
  layout === 'tab' ? TEXT.options.tab : layout === 'minify' ? TEXT.options.minified : TEXT.options.spaces(layout);

export const kindOf = (direction: Direction): string => (direction === 'yaml-to-json' ? 'to-json' : 'to-yaml');

const ACTION_WORD = { copy: 'copied', save: 'saved', swap: 'swapped' } as const;

/** The history label, in the tool's language at the moment it is recorded. */
export const entryLabel = (TEXT: YamlJsonText, p: YamlJsonPayload, inputLength: number): string =>
  [
    p.direction === 'yaml-to-json' ? TEXT.entry.fromYaml(p.version) : TEXT.entry.toYaml,
    layoutLabel(TEXT, p.direction === 'yaml-to-json' ? p.layout : p.indent),
    p.outcome === 'error' && p.error ? TEXT.entry.errorAt(p.error.line, p.error.column) : '',
    p.documents !== undefined && p.documents > 1 ? TEXT.entry.documents(p.documents) : '',
    TEXT.entry.characters(inputLength),
    p.action ? TEXT.entry[ACTION_WORD[p.action]] : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** What History's text search looks in: the start of the input and of the result. */
export const excerpt = (input: string, output: string): string =>
  output === '' ? input.slice(0, 2000) : `${input.slice(0, 1000)}\n${output.slice(0, 1000)}`;

export const isDirection = (v: unknown): v is Direction => v === 'yaml-to-json' || v === 'json-to-yaml';
export const isVersion = (v: unknown): v is YamlVersion => v === '1.1' || v === '1.2';
export const isLayout = (v: unknown): v is Layout => v === 2 || v === 4 || v === 'tab' || v === 'minify';
export const isYamlIndent = (v: unknown): v is 2 | 4 => v === 2 || v === 4;
