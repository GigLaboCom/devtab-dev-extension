/**
 * The UUID / ULID tool's history entries (schema 1 of `uuidHistory`): their payloads, labels for the History list and
 * the reading of a payload back. Loaded with the component, not with the definition.
 */
import { namespaceName } from './text';
import type { UuidText } from './text';
import type { GenerateType, NamespaceId, UuidFormat } from '@workspace/tool-logic-uuid';

/** Payload of schema 1. */
export type GeneratePayload = {
  type: GenerateType;
  /** How many, for v4, v7 and ULID. */
  count?: number;
  format: UuidFormat;
  uppercase: boolean;
  /** v3 and v5 only. */
  namespace?: NamespaceId | 'custom';
  customNamespace?: string;
  name?: string;
  /** The identifiers as shown, one per line in the result. */
  ids: string[];
};

export type InspectPayload = { input: string };

/** What a type is called in a History label (the number of identifiers and the rest are worded by `generateLabel`). */
const shortLabel = (TEXT: UuidText, type: GenerateType): string =>
  type === 'nil' ? TEXT.entry.nil : type === 'max' ? TEXT.entry.max : type === 'ulid' ? 'ULID' : `UUID ${type}`;

const clip = (text: string, n = 60): string => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

/**
 * "UUID v7 · 5 identifiers", "UUID v5 · DNS · www.example.com", "ULID · 01ARZ3NDEKTSV4RRFFQ69G5FAV", in the tool's
 * language when the entry is recorded, kept as it was written.
 */
export const generateLabel = (TEXT: UuidText, p: GeneratePayload): string => {
  const parts = [shortLabel(TEXT, p.type)];
  if (p.type === 'v3' || p.type === 'v5') {
    parts.push(p.namespace === 'custom' ? clip(p.customNamespace ?? '') : namespaceName(TEXT, p.namespace ?? 'dns'));
    parts.push(p.name === '' || p.name === undefined ? TEXT.entry.emptyName : clip(p.name));
  } else if (p.ids.length === 1) parts.push(p.ids[0]!);
  else parts.push(TEXT.entry.identifiers(p.ids.length));
  return parts.join(' · ');
};

/** The first characters, for the History list's text search. */
export const excerpt = (text: string): string => text.slice(0, 2000);

const TYPES = new Set<string>(['v4', 'v7', 'ulid', 'v5', 'v3', 'nil', 'max']);
const FORMATS = new Set(['standard', 'no-hyphens', 'braces', 'urn']);
const NAMESPACE_IDS = new Set<string>(['dns', 'url', 'oid', 'x500', 'custom']);

/** A payload read back from History, checked field by field (an older or damaged entry falls back to defaults). */
export const readGeneratePayload = (value: unknown): GeneratePayload => {
  const p = (value ?? {}) as Partial<Record<keyof GeneratePayload, unknown>>;
  return {
    type: typeof p.type === 'string' && TYPES.has(p.type) ? (p.type as GenerateType) : 'v4',
    ...(typeof p.count === 'number' ? { count: p.count } : {}),
    format: typeof p.format === 'string' && FORMATS.has(p.format) ? (p.format as UuidFormat) : 'standard',
    uppercase: p.uppercase === true,
    ...(typeof p.namespace === 'string' && NAMESPACE_IDS.has(p.namespace)
      ? { namespace: p.namespace as NamespaceId | 'custom' }
      : {}),
    ...(typeof p.customNamespace === 'string' ? { customNamespace: p.customNamespace } : {}),
    ...(typeof p.name === 'string' ? { name: p.name } : {}),
    ids: Array.isArray(p.ids) ? p.ids.filter((id): id is string => typeof id === 'string') : [],
  };
};
