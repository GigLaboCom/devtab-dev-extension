/**
 * The Hash tool's history entries (schema 1 of its payload): what each kind carries and how the History list labels it.
 * Kept out of history.ts, which every host page that lists the tools loads.
 */
import type { Algorithm, InputFormat, OutputFormat } from '@workspace/tool-logic-hash';

/** Options both kinds carry (schema 1). */
export interface HashOptionsPayload {
  output: OutputFormat;
  hmac: boolean;
  /** The key as typed, and how to read it; only when `hmac`. */
  key?: string;
  keyFormat?: InputFormat;
  compare: string;
  /** Lowercase hex, in §5.1 order. */
  digests: Partial<Record<Algorithm, string>>;
}

/** A text, hex or Base64 input; the text itself is the blob `input`. */
export interface HashTextPayload extends HashOptionsPayload {
  input: InputFormat;
}

/** A hashed file: what of it is kept. */
export interface HashFilePayload extends HashOptionsPayload {
  input: 'file';
  file: { name: string; size: number; type: string };
}

export type HashPayload = HashTextPayload | HashFilePayload;

export const excerpt = (text: string): string => text.slice(0, 2000);

export const isInputFormat = (v: unknown): v is InputFormat => v === 'text' || v === 'hex' || v === 'base64';
export const isOutputFormat = (v: unknown): v is OutputFormat => v === 'hex' || v === 'HEX' || v === 'base64';
