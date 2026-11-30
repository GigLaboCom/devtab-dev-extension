/**
 * Why a sentence of the tool says what it says (D55): a code and what fills it, produced where the sentence is built and
 * kept next to its English `message`, so a page can word it in its host's language. The English stays for whoever shows
 * it as it is. A structure the DER reader (or the JSON scanner) diagnoses keeps the reader's own English detail:
 * `der` and `structure` carry it as data, the page words only the frame around it.
 */
import type { Shape } from './asn1';

/** A refusal or a note about a key. */
export type KeyReason =
  | {
      code:
        | 'too-large'
        | 'no-key'
        | 'certificate'
        | 'csr'
        | 'pgp'
        | 'set-empty'
        | 'set-no-pairs'
        | 'ec-parameters-skipped'
        | 'ssh-options'
        | 'ssh-no-data'
        | 'ssh-bad-base64'
        | 'multi-prime'
        | 'spells-out-curve'
        | 'compressed-point'
        | 'rsa-pss'
        | 'ec-no-curve'
        | 'inner-trailing-spki'
        | 'inner-trailing-pkcs8'
        | 'attributes-skipped'
        | 'public-ignored'
        | 'ssh-fido'
        | 'ssh-certificate'
        | 'ssh-not-v1'
        | 'ssh-check-differ'
        | 'ssh-ed25519-length'
        | 'ssh-padding-more'
        | 'ssh-padding-wrong'
        | 'stored-public-mismatch'
        | 'rsa-not-modulus'
        | 'rsa-weak'
        | 'jwk-not-object'
        | 'jwk-key-ops'
        | 'jwk-certificate-members'
        | 'jwk-oct'
        | 'jwk-d-without-crt';
    }
  /** The DER reader's own refusal: `Byte 12: <detail>`, with ` (truncated key?)` when the data ran out. */
  | { code: 'der'; offset: number; detail: string; truncated: boolean }
  /** A refusal of the key's structure, worded by this tool in English: `Byte 12: <detail>`. */
  | { code: 'structure'; offset: number; detail: string }
  | { code: 'inner-unreadable'; what: 'spki' | 'pkcs8'; offset: number; detail: string; truncated: boolean }
  /** `count` bytes follow the key; `label` names the block they are in, when there is one. */
  | { code: 'bytes-follow'; count: number; label?: string }
  | { code: 'block-empty' | 'block-no-end' | 'block-not-key'; label: string }
  | { code: 'block-end-mismatch'; label: string; end: string }
  | { code: 'block-not-base64'; label: string; line: number; column: number; detail: string }
  | { code: 'block-holds'; label: string; found: Shape; expected: Shape }
  | { code: 'encrypted-pkcs8'; scheme: string }
  | { code: 'encrypted-pem'; label: string; dek?: string }
  | { code: 'encrypted-openssh'; cipher: string; kdf: string }
  | { code: 'algorithm-unsupported'; name: string }
  | { code: 'algorithm-oid-unsupported'; oid: string }
  | { code: 'curve-unsupported'; curve: string }
  | { code: 'curve-448'; name: string }
  | { code: 'point-not-uncompressed'; curve: string; bytes: number }
  | { code: 'ssh-point-not-uncompressed'; curve: string }
  | { code: 'okp-public-size' | 'okp-private-size'; curve: string; bytes: number }
  | { code: 'ec-private-size'; curve: string; bytes: number; size: number }
  | { code: 'ec-curve-mismatch'; inside: string; outside: string }
  | { code: 'ssh-truncated' | 'ssh-negative' | 'ssh-leading-zero'; field: string }
  | { code: 'ssh-ed25519-size'; bytes: number }
  | { code: 'ssh-unknown-type'; type: string }
  | { code: 'ssh-curve-name'; name: string; type: string }
  | { code: 'ssh-line-type'; expected: string; type: string }
  | { code: 'ssh-bytes-after' | 'ssh-key-count' | 'ssh-after-private'; count: number }
  | { code: 'ssh-private-type'; type: string }
  | { code: 'ssh-scalar-longer'; curve: string }
  | { code: 'ssh-base64-char'; position: number; char: string }
  | { code: 'jwk-twice' | 'jwk-missing' | 'jwk-not-string' | 'jwk-padding' | 'jwk-length'; name: string }
  | { code: 'jwk-not-base64url'; name: string; position: number; char: string }
  | { code: 'jwk-size'; name: string; bytes: number; what: string; size: number }
  | { code: 'jwk-okp-curve'; curve: string }
  | { code: 'jwk-kty'; kty: string }
  | { code: 'json-invalid'; line: number; column: number; detail: string }
  | { code: 'rsa-too-large'; bits: number; max: number }
  | { code: 'rsa-exponent'; exponent: string }
  | { code: 'rsa-exponent-odd'; exponent: string }
  | { code: 'rsa-inconsistent'; check: 'n' | 'dp' | 'dq' | 'qi' | 'ed' }
  | { code: 'webcrypto-refused'; name: string }
  | { code: 'point-off-curve'; curve: string }
  | { code: 'no-derive'; algorithm: string; version: number }
  | { code: 'cannot-check'; algorithm: string }
  | { code: 'only-first'; count: number }
  | { code: 'set-secret-skipped'; index: number };
