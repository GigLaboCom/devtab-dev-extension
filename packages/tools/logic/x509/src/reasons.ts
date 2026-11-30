/**
 * What the tool says, as data (D55): the English of messages.ts, read back into a code and what fills it, so a page
 * can word it in its host's language. Each pattern below is the text of the builder of the same name in messages.ts —
 * change one with the other. The structures the DER reader diagnoses (`Byte 412: …`) have no reason: they are the
 * reader's own diagnosis of the bytes and are shown as written.
 */
import {
  COULD_NOT_READ,
  CSR,
  DER_CRL,
  DER_PKCS12,
  DER_PKCS7,
  DER_PUBLIC_KEY,
  NO_CERTIFICATE,
  PRIVATE_KEY_BLOCK,
  PRIVATE_KEY_FILE,
  PRIVATE_KEY_PASTED,
  TRUST_SETTINGS,
  WARN_ALGORITHMS_DIFFER,
  WARN_LONG_SERIAL,
  WARN_NEGATIVE_SERIAL,
  WARN_WEAK_RSA,
  WARN_WEAK_SIGNATURE,
} from './messages';

/** Why a message under the field says what it says. */
export type ReadingReason =
  | {
      code:
        | 'no-certificate'
        | 'private-key-block'
        | 'private-key-pasted'
        | 'private-key-file'
        | 'csr'
        | 'trust-settings'
        | 'der-public-key'
        | 'der-crl'
        | 'der-pkcs7'
        | 'der-pkcs12'
        | 'could-not-read';
    }
  | { code: 'only-first' | 'only-first-blocks' | 'extra-bytes'; count: number }
  | { code: 'skipped-block' | 'no-end-line' | 'empty-block'; label: string }
  | { code: 'wrong-end'; label: string; end: string }
  | { code: 'not-base64'; label: string; line: number; column: number; detail: string };

/** Why a warning about a certificate says what it says. */
export type WarningReason =
  | { code: 'negative-serial' | 'long-serial' | 'algorithms-differ' | 'weak-signature' | 'weak-rsa' }
  | { code: 'extensions-in-version'; version: number }
  | { code: 'twice' | 'critical-false'; name: string }
  | { code: 'malformed-string'; field: string; problem: string };

const CONSTANT_REASONS: ReadonlyArray<[string, ReadingReason['code'] & string]> = [
  [NO_CERTIFICATE, 'no-certificate'],
  [PRIVATE_KEY_BLOCK, 'private-key-block'],
  [PRIVATE_KEY_PASTED, 'private-key-pasted'],
  [PRIVATE_KEY_FILE, 'private-key-file'],
  [CSR, 'csr'],
  [TRUST_SETTINGS, 'trust-settings'],
  [DER_PUBLIC_KEY, 'der-public-key'],
  [DER_CRL, 'der-crl'],
  [DER_PKCS7, 'der-pkcs7'],
  [DER_PKCS12, 'der-pkcs12'],
  [COULD_NOT_READ, 'could-not-read'],
];

const WITH_LABEL: ReadonlyArray<[RegExp, 'skipped-block' | 'no-end-line' | 'empty-block']> = [
  [/^A "([^]*)" block is not a certificate; it was skipped\.$/, 'skipped-block'],
  [/^The ([^]*) block has no END line\.$/, 'no-end-line'],
  [/^The ([^]*) block is empty\.$/, 'empty-block'],
];

/** One message under the field: its place (`Line 3: …` when the input has several blocks), its reason, its English. */
export interface MessageParts {
  /** The block's line, when the message names one. */
  line?: number;
  reason?: ReadingReason;
  /** The English without its place. */
  text: string;
}

const reasonOfText = (text: string): ReadingReason | undefined => {
  const constant = CONSTANT_REASONS.find(([english]) => english === text);
  if (constant) return { code: constant[1] } as ReadingReason;
  for (const [pattern, code] of WITH_LABEL) {
    const m = pattern.exec(text);
    if (m) return { code, label: m[1]! };
  }
  let m = /^The ([^]*) block ends with an END line for "([^]*)"\.$/.exec(text);
  if (m) return { code: 'wrong-end', label: m[1]!, end: m[2]! };
  m = /^The ([^]*) block is not valid Base64\. Line (\d+), column (\d+): ([^]*)\.$/.exec(text);
  if (m) return { code: 'not-base64', label: m[1]!, line: Number(m[2]), column: Number(m[3]), detail: m[4]! };
  m = /^Only the first (\d+) certificates are shown\.$/.exec(text);
  if (m) return { code: 'only-first', count: Number(m[1]) };
  m = /^Only the first (\d+) PEM blocks were read\.$/.exec(text);
  if (m) return { code: 'only-first-blocks', count: Number(m[1]) };
  m = /^(\d+) extra bytes? after the certificate (?:was|were) ignored\.$/.exec(text);
  if (m) return { code: 'extra-bytes', count: Number(m[1]) };
  return undefined;
};

/** Splits a message of `readCertificates` into its place, its reason and its English. */
export const describeMessage = (message: string): MessageParts => {
  const placed = /^Line (\d+): ([^]*)$/.exec(message);
  const text = placed ? placed[2]! : message;
  const reason = reasonOfText(text);
  return { ...(placed ? { line: Number(placed[1]) } : {}), ...(reason ? { reason } : {}), text };
};

/** The reason of one of a certificate's `warnings`; none for a text this module does not know. */
export const warningReason = (warning: string): WarningReason | undefined => {
  if (warning === WARN_NEGATIVE_SERIAL) return { code: 'negative-serial' };
  if (warning === WARN_LONG_SERIAL) return { code: 'long-serial' };
  if (warning === WARN_ALGORITHMS_DIFFER) return { code: 'algorithms-differ' };
  if (warning === WARN_WEAK_SIGNATURE) return { code: 'weak-signature' };
  if (warning === WARN_WEAK_RSA) return { code: 'weak-rsa' };
  let m = /^This v(\d+) certificate has extensions; only v3 may have them \(RFC 5280 §4\.1\.2\.9\)\.$/.exec(warning);
  if (m) return { code: 'extensions-in-version', version: Number(m[1]) };
  m = /^The extension ([^]*) appears twice \(RFC 5280 §4\.2\)\.$/.exec(warning);
  if (m) return { code: 'twice', name: m[1]! };
  m = /^The extension ([^]*) writes out "critical: false", a default value DER leaves out\.$/.exec(warning);
  if (m) return { code: 'critical-false', name: m[1]! };
  m = /^The ([^]*) has ([^]*); they are shown as they could be read\.$/.exec(warning);
  if (m) return { code: 'malformed-string', field: m[1]!, problem: m[2]! };
  return undefined;
};
