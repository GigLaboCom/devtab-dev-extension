/**
 * Every word of the JWT tool: one area, `tool-jwt`, its catalogues in ../locales/<code>.json — English, the source,
 * ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal, a note, a warning or a verdict's cause comes with a reason (`reasonWords`),
 * a key and an algorithm as data (`descriptionWords`, `algorithmWords`), and the times as instants — the relative times
 * and the durations are written by `Intl` in the tool's language. What stays as the standards and the shared readers
 * write it: the names of algorithms, claims and key types, and the detail the shared Base64 reader and JSON scanner
 * give of their own refusals. The catalogue's `definition` and `history` groups are the words of the definition (title,
 * summary, the history declaration) for a host that lists the tool in another language; the definition itself stays
 * English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type {
  AlgorithmParts,
  ClaimTime,
  JwtReason,
  KeyDescription,
  KeyKindData,
  KeyWhat,
  SecretFormat,
  TimeStatus,
  Verification,
} from '@workspace/tool-logic-jwt';

const area = defineArea('tool-jwt', en, code => import(`../locales/${code}.json`));

const when = (m: Message, at: string) => m({ when: at });
const named = (m: Message, alg: string) => m({ alg });
const segment = (m: Message, n: number) => m({ segment: String(n) });

export const WORDS = wordsOf(
  area,
  {
    messages: {
      hint: (m: Message, kept: string) => m({ kept }),
      tooLarge: (m: Message, max: number) => m({ max }),
      signHint: (m: Message, kept: string) => m({ kept }),
      algorithmLine: (m: Message, alg: string, name: string) => m({ alg, name }),
    },
    status: {
      cannotVerify: (m: Message, reason: string) => m({ reason }),
      keyUsed: (m: Message, key: string) => m({ key }),
    },
    times: {
      expired: when,
      notYet: when,
      validFor: (m: Message, amount: string) => m({ amount }),
      expiredAt: when,
      expiresAt: when,
      startedAt: when,
      startsAt: when,
      issuedAt: when,
      looksLikeMilliseconds: (m: Message, iso: string) => m({ iso }),
    },
    algorithms: {
      hmac: (m: Message, hash: string) => m({ hash }),
      rsaPkcs1: (m: Message, hash: string) => m({ hash }),
      rsaPss: (m: Message, hash: string) => m({ hash }),
      ecdsa: (m: Message, curve: string, hash: string) => m({ curve, hash }),
    },
    keys: {
      secret: (m: Message, bytes: number, bits: number) => m({ bytes: String(bytes), bits: String(bits) }),
      secretJwk: (m: Message, secret: string) => m({ secret }),
      secretJwkKid: (m: Message, secret: string, kid: string) => m({ secret, kid }),
      sharedSecretJwkKid: (m: Message, kid: string) => m({ kid }),
      publicKey: (m: Message, what: string) => m({ what }),
      fromCertificate: (m: Message, what: string) => m({ what }),
      jwkPublic: (m: Message, what: string) => m({ what }),
      jwkPublicKid: (m: Message, what: string, kid: string) => m({ what, kid }),
      rsaBits: (m: Message, bits: number) => m({ bits: String(bits) }),
      fromTheSet: (m: Message, key: string) => m({ key }),
    },
    reasons: {
      parts: (m: Message, count: number) => m({ count: String(count) }),
      segmentStandardBase64: (m: Message, n: number, position: number, char: string) =>
        m({ segment: String(n), position: String(position), char }),
      segmentPadding: (m: Message, n: number, position: number) =>
        m({ segment: String(n), position: String(position) }),
      segmentChar: (m: Message, n: number, position: number, char: string) =>
        m({ segment: String(n), position: String(position), char }),
      segmentLength: segment,
      segmentPadded: segment,
      hexDigit: (m: Message, position: number, char: string) => m({ position: String(position), char }),
      secretBase64: (m: Message, position: number, detail: string) => m({ position: String(position), detail }),
      unsupportedPem: (m: Message, label: string) => m({ label }),
      critUnsupported: (m: Message, names: string) => m({ names }),
      algUnsupported: named,
      needsSecret: named,
      needsPublic: named,
      noKid: (m: Message, kid: string) => m({ kid }),
      noKeyForAlg: named,
      manyKeys: (m: Message, count: number) => m({ count }),
      keyAlgMismatch: (m: Message, keyAlg: string, alg: string) => m({ keyAlg, alg }),
      keyWrongType: (m: Message, uses: string, key: string) => m({ uses, key }),
      keyWrongCurve: (m: Message, alg: string, curve: string, keyCurve: string) => m({ alg, curve, keyCurve }),
      cannotReadKey: (m: Message, name: string) => m({ name }),
      cannotCheck: (m: Message, name: string) => m({ name }),
      signatureLength: (m: Message, count: number, alg: string, size: number) => m({ count, alg, size: String(size) }),
      looksPublic: named,
      shortSecret: (m: Message, bits: number) => m({ bits: String(bits) }),
      signHeaderNotJson: (m: Message, line: number, column: number, detail: string) =>
        m({ line: String(line), column: String(column), detail }),
      signPayloadNotJson: (m: Message, line: number, column: number, detail: string) =>
        m({ line: String(line), column: String(column), detail }),
      signHeaderTwice: (m: Message, key: string) => m({ key }),
      signPayloadTwice: (m: Message, key: string) => m({ key }),
      turnOffCompact: (m: Message, inner: string) => m({ inner }),
      algNotSignable: named,
      signNeedsSecret: named,
      signNeedsPrivate: named,
      keyAlgMismatchHeader: (m: Message, keyAlg: string, alg: string) => m({ keyAlg, alg }),
      signCannotReadKey: (m: Message, name: string) => m({ name }),
      signCannotReadKeyKind: (m: Message, kind: string, name: string) => m({ kind, name }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
      openedSigned: (m: Message, label: string) => m({ label }),
    },
  },
  {
    // Names of formats and algorithms: never translated.
    base64: 'Base64',
    hex: 'Hex',
    jwk: 'JWK',
  },
);

/** The tool's words in one language. */
export type JwtText = ReturnType<typeof WORDS.in>;

/** `EC P-256`, `Ed25519`, `RSA 2048-bit`; none for a key the tool cannot tell. */
const whatWords = (TEXT: JwtText, what: KeyWhat): string | undefined =>
  what.type === 'RSA'
    ? TEXT.keys.rsaBits(what.bits)
    : what.type === 'EC'
      ? `EC ${what.curve}`
      : what.type === 'unknown'
        ? undefined
        : what.type;

/** What the key under the field is, in the tool's language. */
export const descriptionWords = (TEXT: JwtText, d: KeyDescription): string => {
  const kid = (value: string) => JSON.stringify(value);
  switch (d.kind) {
    case 'secret': {
      const secret = TEXT.keys.secret(d.bytes, d.bytes * 8);
      if (!d.jwk) return secret;
      return d.jwk.kid !== undefined ? TEXT.keys.secretJwkKid(secret, kid(d.jwk.kid)) : TEXT.keys.secretJwk(secret);
    }
    case 'shared-secret-jwk':
      return d.kid !== undefined ? TEXT.keys.sharedSecretJwkKid(kid(d.kid)) : TEXT.keys.sharedSecretJwk;
    case 'set':
      return TEXT.keys.set(d.count);
    case 'public': {
      const what = whatWords(TEXT, d.what);
      if (d.source === 'certificate') return TEXT.keys.fromCertificate(what ?? TEXT.keys.unknown);
      if (d.source === 'jwk')
        return d.kid !== undefined
          ? TEXT.keys.jwkPublicKid(what ?? TEXT.keys.unknown, kid(d.kid))
          : TEXT.keys.jwkPublic(what ?? TEXT.keys.unknown);
      return what ? TEXT.keys.publicKey(what) : TEXT.keys.publicKeyBare;
    }
  }
};

/** `HMAC with SHA-256`, `ECDSA P-256 with SHA-256`, `Ed25519`; none for an algorithm the tool does not know. */
export const algorithmWords = (TEXT: JwtText, p: AlgorithmParts | undefined): string | undefined => {
  if (!p) return undefined;
  switch (p.family) {
    case 'none':
      return TEXT.algorithms.none;
    case 'HS':
      return TEXT.algorithms.hmac(p.hash);
    case 'RS':
      return TEXT.algorithms.rsaPkcs1(p.hash);
    case 'PS':
      return TEXT.algorithms.rsaPss(p.hash);
    case 'ES':
      return TEXT.algorithms.ecdsa(p.curve, p.hash);
    case 'Ed':
      return p.name;
  }
};

const kindWords = (TEXT: JwtText, k: KeyKindData): string =>
  k.type === 'oct' ? TEXT.keys.oct : k.type === 'EC' ? `EC ${k.curve}` : k.type;

/** Why a sentence says what it says, in the tool's language. */
export const reasonWords = (TEXT: JwtText, r: JwtReason): string => {
  const e = TEXT.reasons;
  switch (r.code) {
    case 'parts':
      return e.parts(r.count);
    case 'segment-standard-base64':
      return e.segmentStandardBase64(r.segment, r.position, r.char);
    case 'segment-padding':
      return e.segmentPadding(r.segment, r.position);
    case 'segment-char':
      return e.segmentChar(r.segment, r.position, JSON.stringify(r.char));
    case 'segment-length':
      return e.segmentLength(r.segment);
    case 'segment-padded':
      return e.segmentPadded(r.segment);
    case 'header-not-utf8':
      return e.headerNotUtf8;
    case 'header-not-json':
      return e.headerNotJson;
    case 'header-not-object':
    case 'sign-header-not-object':
      return e.headerNotObject;
    case 'payload-not-object':
      return e.payloadNotObject;
    case 'payload-not-text':
      return e.payloadNotText;
    case 'removed':
      return r.bearer
        ? r.whitespace === 'line breaks'
          ? e.removedBearerLineBreaks
          : r.whitespace === 'spaces'
            ? e.removedBearerSpaces
            : e.removedBearer
        : r.whitespace === 'line breaks'
          ? e.removedLineBreaks
          : e.removedSpaces;
    case 'jwe':
      return e.jwe;
    case 'nested':
      return e.nested;
    case 'header-key':
      return e.headerKey;
    case 'private-key':
      return e.privateKey;
    case 'paste-a-key':
      return e.pasteAKey;
    case 'hex-digit':
      return e.hexDigit(r.position, JSON.stringify(r.char));
    case 'hex-odd':
      return e.hexOdd;
    case 'secret-base64':
      return e.secretBase64(r.position, r.detail);
    case 'jwk-not-object':
      return e.jwkNotObject;
    case 'jwk-secret-members':
      return e.jwkSecretMembers;
    case 'jwk-k-invalid':
      return e.jwkKInvalid;
    case 'unsupported-pem':
      return e.unsupportedPem(r.label);
    case 'pem-no-end':
      return e.pemNoEnd;
    case 'pem-not-base64':
      return e.pemNotBase64;
    case 'certificate-unreadable':
      return e.certificateUnreadable;
    case 'key-not-object':
      return e.keyNotObject;
    case 'set-empty':
      return e.setEmpty;
    case 'jwk-no-kty':
      return e.jwkNoKty;
    case 'certificate-note':
      return e.certificateNote;
    case 'no-signature-jwe':
      return e.noSignatureJwe;
    case 'header-not-json-object':
      return e.headerNotJsonObject;
    case 'no-alg':
      return e.noAlg;
    case 'alg-not-string':
      return e.algNotString;
    case 'crit-not-list':
      return e.critNotList;
    case 'crit-empty':
      return e.critEmpty;
    case 'crit-unsupported':
      return e.critUnsupported(r.names.join(', '));
    case 'alg-unavailable':
      return r.alg === 'ES256K' ? e.unavailableEs256k : e.unavailableEd448;
    case 'alg-unsupported':
      return e.algUnsupported(JSON.stringify(r.alg));
    case 'needs-secret':
      return e.needsSecret(r.alg);
    case 'needs-public':
      return e.needsPublic(r.alg);
    case 'no-kid':
      return e.noKid(JSON.stringify(r.kid));
    case 'no-key-for-alg':
      return e.noKeyForAlg(r.alg);
    case 'many-keys':
      return e.manyKeys(r.count);
    case 'key-not-for-signing':
      return e.keyNotForSigning;
    case 'key-alg-mismatch':
      return e.keyAlgMismatch(r.keyAlg, r.alg);
    case 'key-wrong-type':
      return e.keyWrongType(r.uses, kindWords(TEXT, r.key));
    case 'key-wrong-curve':
      return e.keyWrongCurve(r.alg, r.curve, r.keyCurve);
    case 'no-ed25519':
      return e.noEd25519;
    case 'cannot-read-key':
      return e.cannotReadKey(r.name);
    case 'cannot-check':
      return e.cannotCheck(r.name);
    case 'signature-der':
      return e.signatureDer;
    case 'signature-length':
      return e.signatureLength(r.bytes, r.alg, r.size);
    case 'looks-public':
      return e.looksPublic(r.alg);
    case 'short-secret':
      return e.shortSecret(r.bits);
    case 'short-rsa':
      return e.shortRsa;
    case 'not-numeric-date':
      return TEXT.times.notNumericDate;
    case 'out-of-range':
      return TEXT.times.outOfRange;
    case 'sign-not-json':
      return (r.field === 'header' ? e.signHeaderNotJson : e.signPayloadNotJson)(r.line, r.column, r.detail);
    case 'sign-twice':
      return (r.field === 'header' ? e.signHeaderTwice : e.signPayloadTwice)(r.key);
    case 'turn-off-compact':
      return e.turnOffCompact(reasonWords(TEXT, r.inner));
    case 'sign-no-alg':
      return e.signNoAlg;
    case 'sign-alg-not-string':
      return e.signAlgNotString;
    case 'none-refused':
      return e.noneRefused;
    case 'alg-not-signable':
      return e.algNotSignable(JSON.stringify(r.alg));
    case 'sign-needs-secret':
      return e.signNeedsSecret(r.alg);
    case 'sign-needs-private':
      return e.signNeedsPrivate(r.alg);
    case 'enter-secret':
      return e.enterSecret;
    case 'jwk-secret-for-private':
      return e.jwkSecretForPrivate;
    case 'public-not-private':
      return e.publicNotPrivate;
    case 'need-private':
      return e.needPrivate;
    case 'not-this-form':
      return e.notThisForm;
    case 'ec-unreadable':
      return e.ecUnreadable;
    case 'key-alg-mismatch-header':
      return e.keyAlgMismatchHeader(r.keyAlg, r.alg);
    case 'sign-no-ed25519':
      return e.signNoEd25519;
    case 'sign-cannot-read-key':
      return r.kind === undefined ? e.signCannotReadKey(r.name) : e.signCannotReadKeyKind(r.kind, r.name);
  }
};

/** A refusal's words: from its reason, or the English as it came when there is none. */
export const failureWords = (TEXT: JwtText, failure: { message: string; reason?: JwtReason }): string =>
  failure.reason ? reasonWords(TEXT, failure.reason) : failure.message;

/** Notes or warnings, each worded from its reason (the English when it has none). */
export const noteWords = (
  TEXT: JwtText,
  notes: readonly string[],
  reasons: readonly JwtReason[] | undefined,
): string[] => notes.map((note, i) => (reasons?.[i] ? reasonWords(TEXT, reasons[i]!) : note));

const SECOND = 1000;
type Unit = 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year';
const UNITS: ReadonlyArray<[Unit, number, number]> = [
  // unit, its length in ms, used below this distance — as @workspace/tools-shared/time's `relativeTime` counts
  ['second', SECOND, 60 * SECOND],
  ['minute', 60 * SECOND, 3600 * SECOND],
  ['hour', 3600 * SECOND, 86_400 * SECOND],
  ['day', 86_400 * SECOND, 30 * 86_400 * SECOND],
  ['month', 30 * 86_400 * SECOND, 365 * 86_400 * SECOND],
  ['year', 365 * 86_400 * SECOND, Infinity],
];
const unitOf = (distance: number) => {
  const [unit, length] = UNITS.find(([, , below]) => distance < below)!;
  return { unit, value: Math.floor(distance / length) };
};

/** "in 30 minutes", "59 seconds ago", "just now" in the language (the shared `relativeTime`'s steps, written by Intl). */
export const relativeWords = (TEXT: JwtText, tMs: number, nowMs: number, locale: string): string => {
  const d = tMs - nowMs;
  const a = Math.abs(d);
  if (a < SECOND) return TEXT.times.justNow;
  const { unit, value } = unitOf(a);
  return new Intl.RelativeTimeFormat(locale, { numeric: 'always' }).format(d < 0 ? -value : value, unit);
};

/** The status the times give, as the line above the parts says it; none when there is none (§5.6). */
export const timeStatusWords = (
  TEXT: JwtText,
  { status }: { status: TimeStatus },
  nowMs: number,
  locale: string,
): string | undefined => {
  switch (status.kind) {
    case 'expired':
      return TEXT.times.expired(relativeWords(TEXT, status.at, nowMs, locale));
    case 'not-yet':
      return TEXT.times.notYet(relativeWords(TEXT, status.at, nowMs, locale));
    case 'valid': {
      if (status.until === undefined) return TEXT.times.noExpiry;
      const ahead = status.until - nowMs;
      if (ahead < SECOND) return TEXT.times.validLessThanSecond;
      const { unit, value } = unitOf(ahead);
      return TEXT.times.validFor(
        new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(value),
      );
    }
    case 'no-expiry':
      return TEXT.times.noExpiry;
    case 'unknown':
      return undefined;
  }
};

/** The relative line of a time claim: `expired 5 minutes ago`, `starts in 2 hours`, `issued just now`. */
export const claimTimeWords = (TEXT: JwtText, claim: ClaimTime, nowMs: number, locale: string): string => {
  const ms = claim.date!.getTime();
  const past = ms <= nowMs;
  const at = relativeWords(TEXT, ms, nowMs, locale);
  return claim.name === 'exp'
    ? (past ? TEXT.times.expiredAt : TEXT.times.expiresAt)(at)
    : claim.name === 'nbf'
      ? (past ? TEXT.times.startedAt : TEXT.times.startsAt)(at)
      : TEXT.times.issuedAt(at);
};

/** The verdict's title and detail in the tool's language. */
export const verdictWords = (
  TEXT: JwtText,
  v: Verification | { state: 'checking' },
): { title: string; detail?: string } => {
  const S = TEXT.status;
  switch (v.state) {
    case 'checking':
      return { title: S.checking };
    case 'no-key':
      return { title: S.noKey, detail: S.noKeyDetail };
    case 'valid':
      return { title: S.valid, detail: S.validDetail };
    case 'invalid':
      return {
        title: S.invalid,
        ...(v.cause ? { detail: reasonWords(TEXT, v.cause) } : v.reason ? { detail: v.reason } : {}),
      };
    case 'cannot-verify':
      return { title: S.cannotVerify(reasonWords(TEXT, v.cause)) };
    case 'unsecured':
      return { title: S.unsecured, ...(v.hasSignature ? { detail: S.unsecuredSignature } : {}) };
  }
};

/** The formats of a typed secret, in the order the list shows them; the names are never translated. */
export const secretFormats = (TEXT: JwtText): Array<{ value: SecretFormat; label: string }> => [
  { value: 'text', label: TEXT.options.textUtf8 },
  { value: 'base64', label: TEXT.base64 },
  { value: 'hex', label: TEXT.hex },
  { value: 'jwk', label: TEXT.jwk },
];
