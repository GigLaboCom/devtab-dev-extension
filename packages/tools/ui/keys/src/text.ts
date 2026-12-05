/**
 * Every word of the Key Pairs tool: one area, `tool-keys`, its catalogues in ../locales/<code>.json — English, the
 * source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal or a note comes with a reason (`reasonWords`) and the summary line of a key as
 * data (`describeWords`). What stays as the standards and the reader write it: the names of the forms and algorithms
 * (PEM, PKCS#8, JWK, Ed25519, …), the fields of an SSH key, an OID, and the detail the DER reader or the JSON scanner
 * gives of its own refusal (`Byte 12: <detail>` — only the frame around it is worded). The catalogue's `definition` and
 * `history` groups are the words of the definition (title, summary, the history declaration) for a host that lists the
 * tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { MAX_INPUT, UNKNOWN_SCHEME, describeParts } from '@workspace/tool-logic-keys';
import type { Message } from '@workspace/i18n/text';
import type { KeyDescription, KeyReason, KeySize, ReadKey } from '@workspace/tool-logic-keys';

const area = defineArea('tool-keys', en, code => import(`../locales/${code}.json`));

const at = (m: Message, offset: number, detail: string) => m({ offset: String(offset), detail });
const named = (m: Message, name: string) => m({ name });
const bytes = (m: Message, count: number) => m({ count });
const withCurve = (m: Message, curve: string) => m({ curve });
const field = (m: Message, field: string) => m({ field });
const sized = (m: Message, curve: string, count: number) => m({ curve, count });

export const WORDS = wordsOf(
  area,
  {
    options: {
      notInBrowser: named,
      keyN: (m: Message, n: number) => m({ n: String(n) }),
    },
    messages: {
      generatingSeconds: (m: Message, seconds: number) => m({ seconds: String(seconds) }),
      newPair: (m: Message, label: string) => m({ label }),
      newPairCopied: (m: Message, label: string) => m({ label }),
      newPairNotCopied: (m: Message, label: string) => m({ label }),
      failed: named,
      generatedMs: (m: Message, ms: number) => m({ ms: String(ms) }),
      generatedSeconds: (m: Message, seconds: string) => m({ seconds }),
      keyError: (m: Message, n: number, message: string) => m({ n: String(n), message }),
      unsupported: (m: Message, algorithm: string, version: number) => m({ algorithm, version: String(version) }),
    },
    describe: {
      pair: (m: Message, label: string) => m({ label }),
      public: (m: Message, kind: string, source: string) => m({ kind, source }),
      private: (m: Message, kind: string, source: string) => m({ kind, source }),
      rsaBits: (m: Message, bits: number) => m({ bits: String(bits) }),
      exponent: (m: Message, value: string) => m({ value }),
      kid: (m: Message, value: string) => m({ value }),
      comment: (m: Message, value: string) => m({ value }),
    },
    reasons: {
      der: at,
      derTruncated: at,
      tooLarge: (m: Message, max: number) => m({ max }),
      structure: at,
      innerUnreadableSpki: (m: Message, inner: string) => m({ inner }),
      innerUnreadablePkcs8: (m: Message, inner: string) => m({ inner }),
      bytesFollow: bytes,
      bytesFollowIn: (m: Message, count: number, label: string) => m({ count, label }),
      blockEmpty: (m: Message, label: string) => m({ label }),
      blockNoEnd: (m: Message, label: string) => m({ label }),
      blockNotKey: (m: Message, label: string) => m({ label }),
      blockEndMismatch: (m: Message, label: string, end: string) => m({ label, end }),
      blockNotBase64: (m: Message, label: string, line: number, column: number, detail: string) =>
        m({ label, line: String(line), column: String(column), detail }),
      blockHolds: (m: Message, label: string, found: string, expected: string) => m({ label, found, expected }),
      encryptedPkcs8: (m: Message, scheme: string) => m({ scheme }),
      encryptedPem: (m: Message, label: string) => m({ label }),
      encryptedPemDek: (m: Message, label: string, dek: string) => m({ label, dek }),
      encryptedOpenssh: (m: Message, cipher: string, kdf: string) => m({ cipher, kdf }),
      algorithmUnsupported: named,
      algorithmOidUnsupported: (m: Message, oid: string) => m({ oid }),
      curveUnsupported: withCurve,
      curve448: named,
      pointNotUncompressed: sized,
      sshPointNotUncompressed: withCurve,
      okpPublicSize: sized,
      okpPrivateSize: sized,
      ecPrivateSize: (m: Message, curve: string, count: number, size: number) =>
        m({ curve, count, size: String(size) }),
      ecCurveMismatch: (m: Message, inside: string, outside: string) => m({ inside, outside }),
      sshTruncated: field,
      sshNegative: field,
      sshLeadingZero: field,
      sshEd25519Size: bytes,
      sshUnknownType: (m: Message, type: string) => m({ type }),
      sshCurveName: (m: Message, name: string, type: string) => m({ name, type }),
      sshLineType: (m: Message, expected: string, type: string) => m({ expected, type }),
      sshBytesAfter: bytes,
      sshKeyCount: bytes,
      sshAfterPrivate: bytes,
      sshPrivateType: (m: Message, type: string) => m({ type }),
      sshScalarLonger: withCurve,
      sshBase64Char: (m: Message, position: number, char: string) => m({ position: String(position), char }),
      jwkTwice: named,
      jwkMissing: named,
      jwkNotString: named,
      jwkPadding: named,
      jwkLength: named,
      jwkNotBase64url: (m: Message, name: string, position: number, char: string) =>
        m({ name, position: String(position), char }),
      jwkSize: (m: Message, name: string, count: number, what: string, size: number) =>
        m({ name, count, what, size: String(size) }),
      jwkOkpCurve: withCurve,
      jwkKty: (m: Message, kty: string) => m({ kty }),
      jsonInvalid: (m: Message, line: number, column: number, detail: string) =>
        m({ line: String(line), column: String(column), detail }),
      rsaTooLarge: (m: Message, count: number, max: number) => m({ count, max }),
      rsaExponent: (m: Message, exponent: string) => m({ exponent }),
      rsaExponentOdd: (m: Message, exponent: string) => m({ exponent }),
      webcryptoRefused: named,
      pointOffCurve: withCurve,
      noDerive: (m: Message, algorithm: string, version: number) => m({ algorithm, version: String(version) }),
      cannotCheck: (m: Message, algorithm: string) => m({ algorithm }),
      onlyFirst: bytes,
      setSecretSkipped: (m: Message, index: number) => m({ index: String(index) }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
    entry: {
      more: bytes,
    },
  },
  {
    // What is typed into the comment field as an example: never translated.
    commentPlaceholder: 'user@host',
    // Names of fingerprints and their forms: never translated.
    sha256: 'SHA256 (OpenSSH)',
    spkiHex: 'SPKI SHA-256 (hex)',
    spkiBase64: 'SPKI SHA-256 (Base64)',
  },
);

/** The tool's words in one language. */
export type KeysText = ReturnType<typeof WORDS.in>;

const sizeWords = (TEXT: KeysText, size: KeySize): string =>
  size.type === 'rsa' ? TEXT.describe.rsaBits(size.bits) : size.name;

/** The summary line of a key as data (`describeParts`), in the tool's language. */
export const describeWords = (TEXT: KeysText, key: ReadKey | KeyDescription): string => {
  const d = 'data' in key ? describeParts(key) : key;
  const kind = sizeWords(TEXT, d.size);
  if (d.generated) return TEXT.describe.pair(kind);
  return [
    (d.side === 'private' ? TEXT.describe.private : TEXT.describe.public)(kind, d.source),
    ...(d.exponent !== undefined ? [TEXT.describe.exponent(d.exponent)] : []),
    ...(d.kid !== undefined ? [TEXT.describe.kid(JSON.stringify(d.kid))] : []),
    ...(d.comment ? [TEXT.describe.comment(JSON.stringify(d.comment))] : []),
  ].join(', ');
};

/** `Byte 12: …` with the reader's own detail, as one sentence of the tool's language. */
const derWords = (TEXT: KeysText, offset: number, detail: string, truncated: boolean): string =>
  (truncated ? TEXT.reasons.derTruncated : TEXT.reasons.der)(offset, detail);

/** Why a refusal or a note says what it says, in the tool's language. */
export const reasonWords = (TEXT: KeysText, r: KeyReason): string => {
  const e = TEXT.reasons;
  switch (r.code) {
    case 'too-large':
      return e.tooLarge(MAX_INPUT);
    case 'no-key':
      return e.noKey;
    case 'certificate':
      return e.certificate;
    case 'csr':
      return e.csr;
    case 'pgp':
      return e.pgp;
    case 'set-empty':
      return e.setEmpty;
    case 'set-no-pairs':
      return e.setNoPairs;
    case 'ec-parameters-skipped':
      return e.ecParametersSkipped;
    case 'ssh-options':
      return e.sshOptions;
    case 'ssh-no-data':
      return e.sshNoData;
    case 'ssh-bad-base64':
      return e.sshBadBase64;
    case 'multi-prime':
      return e.multiPrime;
    case 'spells-out-curve':
      return e.spellsOutCurve;
    case 'compressed-point':
      return e.compressedPoint;
    case 'rsa-pss':
      return e.rsaPss;
    case 'ec-no-curve':
      return e.ecNoCurve;
    case 'inner-trailing-spki':
      return e.innerTrailingSpki;
    case 'inner-trailing-pkcs8':
      return e.innerTrailingPkcs8;
    case 'attributes-skipped':
      return e.attributesSkipped;
    case 'public-ignored':
      return e.publicIgnored;
    case 'ssh-fido':
      return e.sshFido;
    case 'ssh-certificate':
      return e.sshCertificate;
    case 'ssh-not-v1':
      return e.sshNotV1;
    case 'ssh-check-differ':
      return e.sshCheckDiffer;
    case 'ssh-ed25519-length':
      return e.sshEd25519Length;
    case 'ssh-padding-more':
      return e.sshPaddingMore;
    case 'ssh-padding-wrong':
      return e.sshPaddingWrong;
    case 'stored-public-mismatch':
      return e.storedPublicMismatch;
    case 'rsa-not-modulus':
      return e.rsaNotModulus;
    case 'rsa-weak':
      return e.rsaWeak;
    case 'jwk-not-object':
      return e.jwkNotObject;
    case 'jwk-key-ops':
      return e.jwkKeyOps;
    case 'jwk-certificate-members':
      return e.jwkCertificateMembers;
    case 'jwk-oct':
      return e.jwkOct;
    case 'jwk-d-without-crt':
      return e.jwkDWithoutCrt;
    case 'der':
      return derWords(TEXT, r.offset, r.detail, r.truncated);
    case 'structure':
      return e.structure(r.offset, r.detail);
    case 'inner-unreadable':
      return (r.what === 'spki' ? e.innerUnreadableSpki : e.innerUnreadablePkcs8)(
        derWords(TEXT, r.offset, r.detail, r.truncated),
      );
    case 'bytes-follow':
      return r.label === undefined ? e.bytesFollow(r.count) : e.bytesFollowIn(r.count, r.label);
    case 'block-empty':
      return e.blockEmpty(r.label);
    case 'block-no-end':
      return e.blockNoEnd(r.label);
    case 'block-not-key':
      return e.blockNotKey(r.label);
    case 'block-end-mismatch':
      return e.blockEndMismatch(r.label, r.end);
    case 'block-not-base64':
      return e.blockNotBase64(r.label, r.line, r.column, r.detail);
    case 'block-holds':
      return e.blockHolds(r.label, TEXT.shapes[r.found], TEXT.shapes[r.expected]);
    case 'encrypted-pkcs8':
      return e.encryptedPkcs8(r.scheme === UNKNOWN_SCHEME ? e.unknownScheme : r.scheme);
    case 'encrypted-pem':
      return r.dek === undefined ? e.encryptedPem(r.label) : e.encryptedPemDek(r.label, r.dek);
    case 'encrypted-openssh':
      return e.encryptedOpenssh(r.cipher, r.kdf);
    case 'algorithm-unsupported':
      return e.algorithmUnsupported(r.name);
    case 'algorithm-oid-unsupported':
      return e.algorithmOidUnsupported(r.oid);
    case 'curve-unsupported':
      return e.curveUnsupported(r.curve);
    case 'curve-448':
      return e.curve448(r.name);
    case 'point-not-uncompressed':
      return e.pointNotUncompressed(r.curve, r.bytes);
    case 'ssh-point-not-uncompressed':
      return e.sshPointNotUncompressed(r.curve);
    case 'okp-public-size':
      return e.okpPublicSize(r.curve, r.bytes);
    case 'okp-private-size':
      return e.okpPrivateSize(r.curve, r.bytes);
    case 'ec-private-size':
      return e.ecPrivateSize(r.curve, r.bytes, r.size);
    case 'ec-curve-mismatch':
      return e.ecCurveMismatch(r.inside, r.outside);
    case 'ssh-truncated':
      return e.sshTruncated(r.field);
    case 'ssh-negative':
      return e.sshNegative(r.field);
    case 'ssh-leading-zero':
      return e.sshLeadingZero(r.field);
    case 'ssh-ed25519-size':
      return e.sshEd25519Size(r.bytes);
    case 'ssh-unknown-type':
      return e.sshUnknownType(r.type);
    case 'ssh-curve-name':
      return e.sshCurveName(r.name, r.type);
    case 'ssh-line-type':
      return e.sshLineType(r.expected, r.type);
    case 'ssh-bytes-after':
      return e.sshBytesAfter(r.count);
    case 'ssh-key-count':
      return e.sshKeyCount(r.count);
    case 'ssh-after-private':
      return e.sshAfterPrivate(r.count);
    case 'ssh-private-type':
      return e.sshPrivateType(r.type);
    case 'ssh-scalar-longer':
      return e.sshScalarLonger(r.curve);
    case 'ssh-base64-char':
      return e.sshBase64Char(r.position, r.char);
    case 'jwk-twice':
      return e.jwkTwice(r.name);
    case 'jwk-missing':
      return e.jwkMissing(r.name);
    case 'jwk-not-string':
      return e.jwkNotString(r.name);
    case 'jwk-padding':
      return e.jwkPadding(r.name);
    case 'jwk-length':
      return e.jwkLength(r.name);
    case 'jwk-not-base64url':
      return e.jwkNotBase64url(r.name, r.position, r.char);
    case 'jwk-size':
      return e.jwkSize(r.name, r.bytes, r.what, r.size);
    case 'jwk-okp-curve':
      return e.jwkOkpCurve(r.curve);
    case 'jwk-kty':
      return e.jwkKty(r.kty);
    case 'json-invalid':
      return e.jsonInvalid(r.line, r.column, r.detail);
    case 'rsa-too-large':
      return e.rsaTooLarge(r.bits, r.max);
    case 'rsa-exponent':
      return e.rsaExponent(r.exponent);
    case 'rsa-exponent-odd':
      return e.rsaExponentOdd(r.exponent);
    case 'rsa-inconsistent':
      return {
        n: e.rsaInconsistentN,
        dp: e.rsaInconsistentDp,
        dq: e.rsaInconsistentDq,
        qi: e.rsaInconsistentQi,
        ed: e.rsaInconsistentEd,
      }[r.check];
    case 'webcrypto-refused':
      return e.webcryptoRefused(r.name);
    case 'point-off-curve':
      return e.pointOffCurve(r.curve);
    case 'no-derive':
      return e.noDerive(r.algorithm, r.version);
    case 'cannot-check':
      return e.cannotCheck(r.algorithm);
    case 'only-first':
      return e.onlyFirst(r.count);
    case 'set-secret-skipped':
      return e.setSecretSkipped(r.index);
  }
};

/** The words of a refusal: from its reason, or the English as it came when there is none. */
export const failureWords = (TEXT: KeysText, failure: { message: string; reason?: KeyReason }): string =>
  failure.reason ? reasonWords(TEXT, failure.reason) : failure.message;

/** The notes of a key or of a whole input, each worded from its reason (the English when it has none). */
export const noteWords = (
  TEXT: KeysText,
  notes: readonly string[],
  reasons: readonly KeyReason[] | undefined,
): string[] => notes.map((note, i) => (reasons?.[i] ? reasonWords(TEXT, reasons[i]!) : note));
