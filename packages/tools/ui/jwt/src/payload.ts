/**
 * The JWT tool's history payload (schema 1) and its labels, loaded with the component (not with the definition). A
 * record holds the token as typed, what the tool made of it, and — kind `checked` — the key field as typed. Both kinds
 * are secret (history.ts): the whole record is sealed, label included, so the label may name the algorithm and the result.
 */
import type { JwtText } from './text';
import type { SecretFormat, Verification } from '@workspace/tool-logic-jwt';
import type { HistoryDraft } from '@workspace/tools-host';

export type KeyField = { field: 'secret'; format: SecretFormat; text: string } | { field: 'public'; text: string };

/** Payload of schema 1. */
export type JwtPayload = {
  token: string;
  kind: 'jws' | 'jwe';
  alg?: string;
  /** The signature's state when it was recorded. */
  signature: Verification['state'];
  key?: KeyField;
};

const FORMATS: readonly SecretFormat[] = ['text', 'base64', 'hex', 'jwk'];

/** The states a record can hold, as words of the label (the catalogue's `entry` group). */
const STATES: readonly Verification['state'][] = ['no-key', 'valid', 'invalid', 'cannot-verify', 'unsecured'];

const stateWords = (TEXT: JwtText, state: Verification['state']): string =>
  ({
    'no-key': TEXT.entry.unverified,
    valid: TEXT.entry.verified,
    invalid: TEXT.entry.mismatch,
    'cannot-verify': TEXT.entry.cannotVerify,
    unsecured: TEXT.entry.unsecured,
  })[state];

/** "HS256 · signature verified"; a JWE: "JWE · dir" — in the tool's language at the moment it is recorded. */
export const entryLabel = (TEXT: JwtText, p: JwtPayload): string =>
  p.kind === 'jwe'
    ? `JWE · ${p.alg ?? TEXT.entry.noAlgLower}`
    : `${p.alg ?? TEXT.entry.noAlg} · ${stateWords(TEXT, p.signature)}`;

export const draftOf = (TEXT: JwtText, p: JwtPayload): HistoryDraft => ({
  kind: p.key ? 'checked' : 'decoded',
  payload: p as unknown as HistoryDraft['payload'],
  label: entryLabel(TEXT, p),
});

/** A payload of schema 1 read back, or undefined when it is not one. */
export const readPayload = (value: unknown): JwtPayload | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const p = value as Record<string, unknown>;
  if (typeof p.token !== 'string' || (p.kind !== 'jws' && p.kind !== 'jwe')) return undefined;
  if (p.alg !== undefined && typeof p.alg !== 'string') return undefined;
  if (typeof p.signature !== 'string' || !STATES.includes(p.signature as Verification['state'])) return undefined;
  const k = p.key as Record<string, unknown> | undefined;
  let key: KeyField | undefined;
  if (k !== undefined) {
    if (typeof k !== 'object' || k === null || typeof k.text !== 'string') return undefined;
    if (k.field === 'public') key = { field: 'public', text: k.text };
    else if (k.field === 'secret' && FORMATS.includes(k.format as SecretFormat))
      key = { field: 'secret', format: k.format as SecretFormat, text: k.text };
    else return undefined;
  }
  return {
    token: p.token,
    kind: p.kind,
    ...(p.alg !== undefined ? { alg: p.alg as string } : {}),
    signature: p.signature as Verification['state'],
    ...(key ? { key } : {}),
  };
};

/** Payload of the `signed` kind (§16): what was signed and the token — never the key. */
export type SignedPayload = {
  mode: 'sign';
  header: string;
  payload: string;
  compact: boolean;
  alg: string;
  token: string;
};

export const signedDraft = (TEXT: JwtText, p: Omit<SignedPayload, 'mode'>): HistoryDraft => ({
  kind: 'signed',
  payload: { mode: 'sign', ...p } as unknown as HistoryDraft['payload'],
  label: `${p.alg} · ${TEXT.entry.signed}`,
});

export const readSignedPayload = (value: unknown): SignedPayload | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const p = value as Record<string, unknown>;
  if (p.mode !== 'sign' || typeof p.header !== 'string' || typeof p.payload !== 'string') return undefined;
  if (typeof p.compact !== 'boolean' || typeof p.alg !== 'string' || typeof p.token !== 'string') return undefined;
  return { mode: 'sign', header: p.header, payload: p.payload, compact: p.compact, alg: p.alg, token: p.token };
};
