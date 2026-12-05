/**
 * Every word of the X.509 Certificate tool: one area, `tool-x509`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: what it says under the field comes as a reason (`messageWords`, from
 * `describeMessage`), a certificate's warnings as reasons (`warningWords`), its validity as data (`validityWords`).
 * What stays as the reader or the certificate wrote it: the DER reader's diagnosis of the bytes (`Byte 412: …`), the
 * names of attributes, extensions, algorithms and keys, and the lines an extension's value is decoded into. The
 * catalogue's `definition` and `history` groups are the words of the definition (title, summary, the history
 * declaration) for a host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { ReadingReason, ValidityStatus, WarningReason } from '@workspace/tool-logic-x509';

const area = defineArea('tool-x509', en, code => import(`../locales/${code}.json`));

const label = (m: Message, label: string) => m({ label });
const count = (m: Message, n: number) => m({ count: n });

export const WORDS = wordsOf(
  area,
  {
    messages: {
      atLine: (m: Message, line: number, message: string) => m({ line: String(line), message }),
      textTooLarge: (m: Message, max: number) => m({ max }),
      fileTooLarge: (m: Message, max: number) => m({ max }),
    },
    reasons: {
      onlyFirst: count,
      onlyFirstBlocks: count,
      skippedBlock: label,
      noEndLine: label,
      emptyBlock: label,
      wrongEnd: (m: Message, label: string, end: string) => m({ label, end }),
      notBase64: (m: Message, label: string, line: number, column: number, detail: string) =>
        m({ label, line: String(line), column: String(column), detail }),
    },
    warnings: {
      extensionsInVersion: (m: Message, version: number) => m({ version: String(version) }),
      twice: (m: Message, name: string) => m({ name }),
      criticalFalse: (m: Message, name: string) => m({ name }),
      malformedString: (m: Message, field: string, problem: string) => m({ field, problem }),
      problems: {
        outsideAlphabet: (m: Message, type: string) => m({ type }),
      },
    },
    summary: {
      issuedBy: (m: Message, number: number) => m({ number: String(number) }),
    },
    validity: {
      valid: (m: Message, when: string) => m({ when }),
      expired: (m: Message, when: string) => m({ when }),
      notYet: (m: Message, when: string) => m({ when }),
    },
    sections: {
      attributes: (m: Message, title: string) => m({ title }),
      nameOutput: (m: Message, title: string) => m({ title }),
    },
    extensions: {
      copyValue: (m: Message, name: string) => m({ name }),
    },
    chain: {
      certificateN: (m: Message, number: number) => m({ number: String(number) }),
    },
    sizes: {
      bytes: (m: Message, count: number, n: string) => m({ count, n }),
      kilobytes: (m: Message, size: string) => m({ size }),
      megabytes: (m: Message, size: string) => m({ size }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
      openedFromFile: (m: Message, label: string, name: string) => m({ label, name }),
    },
    entry: {
      andMore: (m: Message, subject: string, more: number) => m({ subject, count: more }),
    },
  },
  {
    // Names of things that are never translated: the PEM marker, the digests, the standard a name is written in.
    placeholder: '-----BEGIN CERTIFICATE-----',
    rfc4514: 'RFC 4514',
    spkiSha256: 'SPKI SHA-256',
    sha256: 'SHA-256',
    sha1: 'SHA-1',
  },
);

/** The tool's words in one language. */
export type X509Text = ReturnType<typeof WORDS.in>;

/** What a message under the field says, in the tool's language; the English when it is the reader's own diagnosis. */
export const reasonWords = (TEXT: X509Text, reason: ReadingReason): string => {
  const r = TEXT.reasons;
  switch (reason.code) {
    case 'no-certificate':
      return r.noCertificate;
    case 'private-key-block':
      return r.privateKeyBlock;
    case 'private-key-pasted':
      return r.privateKeyPasted;
    case 'private-key-file':
      return r.privateKeyFile;
    case 'csr':
      return r.csr;
    case 'trust-settings':
      return r.trustSettings;
    case 'der-public-key':
      return r.derPublicKey;
    case 'der-crl':
      return r.derCrl;
    case 'der-pkcs7':
      return r.derPkcs7;
    case 'der-pkcs12':
      return r.derPkcs12;
    case 'could-not-read':
      return r.couldNotRead;
    case 'only-first':
      return r.onlyFirst(reason.count);
    case 'only-first-blocks':
      return r.onlyFirstBlocks(reason.count);
    case 'extra-bytes':
      return r.extraBytes(reason.count);
    case 'skipped-block':
      return r.skippedBlock(reason.label);
    case 'no-end-line':
      return r.noEndLine(reason.label);
    case 'empty-block':
      return r.emptyBlock(reason.label);
    case 'wrong-end':
      return r.wrongEnd(reason.label, reason.end);
    case 'not-base64':
      return r.notBase64(reason.label, reason.line, reason.column, reason.detail);
  }
};

const FIELDS: Record<string, 'subject' | 'issuer' | 'directoryName' | 'distributionPoint'> = {
  subject: 'subject',
  issuer: 'issuer',
  'directory name': 'directoryName',
  'distribution point': 'distributionPoint',
};

/** What a string of a name broke, as the DER reader names it, in the tool's language (unknown: as it came). */
const problemWords = (TEXT: X509Text, problem: string): string => {
  const p = TEXT.warnings.problems;
  switch (problem) {
    case 'bytes that are not UTF-8':
      return p.notUtf8;
    case 'lone surrogates':
      return p.loneSurrogates;
    case 'values that are not code points':
      return p.notCodePoints;
    case 'bytes outside ASCII':
      return p.outsideAscii;
  }
  const alphabet = /^characters outside the (.+) alphabet$/.exec(problem);
  return alphabet ? p.outsideAlphabet(alphabet[1]!) : problem;
};

/** A warning about a certificate, in the tool's language (a text the logic gives no reason for: as it came). */
export const warningWords = (TEXT: X509Text, warning: string, reason: WarningReason | undefined): string => {
  const w = TEXT.warnings;
  if (!reason) return warning;
  switch (reason.code) {
    case 'negative-serial':
      return w.negativeSerial;
    case 'long-serial':
      return w.longSerial;
    case 'algorithms-differ':
      return w.algorithmsDiffer;
    case 'weak-signature':
      return w.weakSignature;
    case 'weak-rsa':
      return w.weakRsa;
    case 'extensions-in-version':
      return w.extensionsInVersion(reason.version);
    case 'twice':
      return w.twice(reason.name);
    case 'critical-false':
      return w.criticalFalse(reason.name);
    case 'malformed-string': {
      const field = FIELDS[reason.field];
      return w.malformedString(field ? w.fields[field] : reason.field, problemWords(TEXT, reason.problem));
    }
  }
};

const SECOND = 1000;
const UNITS: ReadonlyArray<[Intl.RelativeTimeFormatUnit, number, number]> = [
  // unit, its length in ms, used below this distance — as @workspace/tools-shared/time's `relativeTime` counts
  ['second', SECOND, 60 * SECOND],
  ['minute', 60 * SECOND, 3600 * SECOND],
  ['hour', 3600 * SECOND, 86_400 * SECOND],
  ['day', 86_400 * SECOND, 30 * 86_400 * SECOND],
  ['month', 30 * 86_400 * SECOND, 365 * 86_400 * SECOND],
  ['year', 365 * 86_400 * SECOND, Infinity],
];

/** "in 30 minutes", "59 seconds ago", "now" in the language: the shared `relativeTime`'s steps, written by `Intl`. */
export const relativeWords = (tMs: number, nowMs: number, locale: string): string => {
  const d = tMs - nowMs;
  const a = Math.abs(d);
  if (a < SECOND) return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(0, 'second');
  const [unit, length] = UNITS.find(([, , below]) => a < below)!;
  const value = Math.floor(a / length);
  return new Intl.RelativeTimeFormat(locale, { numeric: 'always' }).format(d < 0 ? -value : value, unit);
};

/** `Valid: expires in 23 years`, `Expired 10 months ago`, … in the language; none when the dates are not RFC 5280's. */
export const validityWords = (
  TEXT: X509Text,
  status: ValidityStatus,
  nowMs: number,
  locale: string,
): string | undefined => {
  switch (status.kind) {
    case 'valid':
      return status.until === null
        ? TEXT.validity.validNoExpiry
        : TEXT.validity.valid(relativeWords(status.until, nowMs, locale));
    case 'expired':
      return TEXT.validity.expired(relativeWords(status.at, nowMs, locale));
    case 'not-yet':
      return TEXT.validity.notYet(relativeWords(status.at, nowMs, locale));
    case 'unknown':
      return undefined;
  }
};

/** The chain line of certificate `index` (0-based); none for the last (the logic's `chainText` is the English). */
export const chainWords = (TEXT: X509Text, links: boolean[], index: number): string | undefined =>
  index >= links.length ? undefined : links[index] ? TEXT.summary.issuedBy(index + 2) : TEXT.summary.notIssuedBy;

/** A size in the tool's language: `703 bytes`, `1.2 KiB`, `1 MiB` (1 KiB = 1 024 bytes), as the logic's `formatSize`. */
export const sizeWords = (TEXT: X509Text, bytes: number, locale: string): string => {
  const tenths = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  // English keeps the logic's bare digits ("1009 bytes"); the other languages group them their way ("1 009 байт").
  const count = new Intl.Locale(locale).language === 'en' ? String(bytes) : new Intl.NumberFormat(locale).format(bytes);
  return bytes < 1024
    ? TEXT.sizes.bytes(bytes, count)
    : bytes < 1024 * 1024
      ? TEXT.sizes.kilobytes(tenths.format(bytes / 1024))
      : TEXT.sizes.megabytes(tenths.format(bytes / (1024 * 1024)));
};
