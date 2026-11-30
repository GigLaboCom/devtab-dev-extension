/**
 * Why a sentence of the tool says what it says (D55): a code and what fills it, produced where the sentence is built and
 * kept next to its English `message` (or `reason` text, where the sentence is a verdict's), so a page can word it in
 * its host's language. The English stays for whoever shows it as it is. What stays as the standards and the shared
 * readers write it: the names of algorithms, claims and key types, and the detail the shared Base64 reader and JSON
 * scanner give of their own refusals (the page words only the frame around it).
 */
import type { SpkiKind } from './der';

/** What a key is, as the tool tells it of a public key, a private key or a JWK. */
export type KeyWhat = SpkiKind;

/** What kind of key a verdict's sentence names (an RSA key by its family only, a secret as `oct`). */
export type KeyKindData =
  { type: 'oct' } | { type: 'RSA' } | { type: 'EC'; curve: string } | { type: 'Ed25519' | 'Ed448' };

/** The line under the key field as data: what the key is. */
export type KeyDescription =
  | { kind: 'secret'; bytes: number; jwk?: { kid?: string } }
  | { kind: 'shared-secret-jwk'; kid?: string }
  | { kind: 'public'; what: KeyWhat; source: 'pem' | 'certificate' | 'jwk'; kid?: string }
  | { kind: 'set'; count: number };

/** A refusal, a note or a warning about a token or a key. */
export type JwtReason =
  | {
      code:
        // decoding: the parts and notes
        | 'header-not-utf8'
        | 'header-not-json'
        | 'header-not-object'
        | 'payload-not-object'
        | 'payload-not-text'
        | 'jwe'
        | 'nested'
        | 'header-key'
        // the key field
        | 'private-key'
        | 'paste-a-key'
        | 'hex-odd'
        | 'jwk-not-object'
        | 'jwk-secret-members'
        | 'jwk-k-invalid'
        | 'pem-no-end'
        | 'pem-not-base64'
        | 'certificate-unreadable'
        | 'key-not-object'
        | 'set-empty'
        | 'jwk-no-kty'
        | 'certificate-note'
        // verifying
        | 'no-signature-jwe'
        | 'header-not-json-object'
        | 'no-alg'
        | 'alg-not-string'
        | 'crit-not-list'
        | 'crit-empty'
        | 'key-not-for-signing'
        | 'no-ed25519'
        | 'signature-der'
        | 'short-rsa'
        // times
        | 'not-numeric-date'
        // signing
        | 'sign-header-not-object'
        | 'sign-no-alg'
        | 'sign-alg-not-string'
        | 'none-refused'
        | 'enter-secret'
        | 'jwk-secret-for-private'
        | 'public-not-private'
        | 'need-private'
        | 'not-this-form'
        | 'ec-unreadable'
        | 'sign-no-ed25519';
    }
  | { code: 'parts'; count: number }
  | { code: 'segment-standard-base64'; segment: number; position: number; char: string }
  | { code: 'segment-padding'; segment: number; position: number }
  | { code: 'segment-char'; segment: number; position: number; char: string }
  | { code: 'segment-length' | 'segment-padded'; segment: number }
  | { code: 'removed'; bearer: boolean; whitespace?: 'line breaks' | 'spaces' }
  | { code: 'hex-digit'; position: number; char: string }
  | { code: 'secret-base64'; position: number; detail: string }
  | { code: 'unsupported-pem'; label: string }
  | { code: 'crit-unsupported'; names: string[] }
  | { code: 'alg-unavailable' | 'alg-unsupported' | 'needs-secret' | 'needs-public' | 'no-key-for-alg'; alg: string }
  | { code: 'alg-not-signable' | 'sign-needs-secret' | 'sign-needs-private'; alg: string }
  | { code: 'no-kid'; kid: string }
  | { code: 'many-keys'; count: number }
  | { code: 'key-alg-mismatch' | 'key-alg-mismatch-header'; keyAlg: string; alg: string }
  | { code: 'key-wrong-type'; uses: string; key: KeyKindData }
  | { code: 'key-wrong-curve'; alg: string; curve: string; keyCurve: string }
  | { code: 'cannot-read-key' | 'cannot-check'; name: string }
  | { code: 'sign-cannot-read-key'; name: string; kind?: string }
  | { code: 'signature-length'; alg: string; bytes: number; size: number }
  | { code: 'looks-public'; alg: string }
  | { code: 'short-secret'; bits: number }
  | { code: 'out-of-range'; millisecondsIso?: string }
  | { code: 'sign-not-json'; field: 'header' | 'payload'; line: number; column: number; detail: string }
  | { code: 'sign-twice'; field: 'header' | 'payload'; key: string }
  | { code: 'turn-off-compact'; inner: JwtReason };
