/**
 * Every word of the Password Hash tool: one area, `tool-password-hash`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool
 * is shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into
 * the context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of a field, a password, a salt or a hash comes as a reason (`fieldWords`,
 * `passwordWords`, `saltWords`, `hashErrorWords`), a warning as its kind and algorithm (`weaknessWords`), a failure of
 * the work as a code; what a read hash holds, the cost of the parameters and the summary are worded here from the numbers
 * (the logic's `describe`, `paramsText`, `costLine`, `RECOMMENDATION_LINES` are the English of the specification).
 * Names of algorithms and formats (Argon2, bcrypt, scrypt, PBKDF2, PHC is worded, `$2b$`, passlib, Django, libsodium),
 * hex and Base64, KiB and MiB in the languages where they are written so, are not translated. The catalogue's
 * `definition` and `history` groups are the words of the definition (title, summary, the history declaration) for a
 * host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { ALGORITHM_NAMES, scryptMemory } from '@workspace/tool-logic-password-hash';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type {
  FailureReason,
  FieldError,
  Format,
  HashReason,
  ParsedHash,
  Params,
  PasswordReason,
  SaltReason,
  UnreadableProblem,
  Weakness,
} from '@workspace/tool-logic-password-hash';
import type { RecordingStatus } from '@workspace/tools-host';

const area = defineArea('tool-password-hash', en, code => import(`../locales/${code}.json`));

const range = (m: Message, min: number, max: number) => m({ min, max });

export const WORDS = wordsOf(
  area,
  {
    run: {
      hashingFor: (m: Message, seconds: number) => m({ seconds: String(seconds) }),
      verifyingFor: (m: Message, seconds: number) => m({ seconds: String(seconds) }),
      limits: (m: Message, message: string) => m({ message }),
    },
    read: {
      version19: (m: Message, name: string) => m({ name }),
    },
    params: {
      argon2: (m: Message, memory: number, size: string, iterations: number, parallelism: number) =>
        m({ memory: String(memory), size, iterations: String(iterations), parallelism: String(parallelism) }),
      bcrypt: (m: Message, cost: number, rounds: number) => m({ cost: String(cost), count: rounds }),
      scrypt: (m: Message, logN: number, n: string, r: number, p: number, size: string) =>
        m({ logN: String(logN), n, r: String(r), p: String(p), size }),
    },
    units: {
      kib: (m: Message, value: string) => m({ value }),
      mib: (m: Message, value: string) => m({ value }),
      gib: (m: Message, value: string) => m({ value }),
    },
    cost: {
      memory: (m: Message, size: string) => m({ size }),
      scrypt: (m: Message, n: string, size: string) => m({ n, size }),
    },
    summary: {
      argon2: (m: Message, memory: number, iterations: number, parallelism: number) =>
        m({ memory: String(memory), iterations: String(iterations), parallelism: String(parallelism) }),
      bcrypt: (m: Message, cost: number) => m({ cost: String(cost) }),
      scrypt: (m: Message, logN: number, r: number, p: number) => m({ logN: String(logN), r: String(r), p: String(p) }),
      seconds: (m: Message, value: string) => m({ value }),
    },
    errors: {
      passwordTooLong: (m: Message, max: number) => m({ max }),
      secretTooLong: (m: Message, max: number) => m({ max }),
      rangeMemory: range,
      rangeIterations: range,
      rangeParallelism: range,
      rangeCost: range,
      rangeLogN: range,
      rangeBlockSize: range,
      argon2Work: (m: Message, max: number) => m({ max }),
      scryptMemory: (m: Message, needs: string, allows: string) => m({ needs, allows }),
      scryptWork: (m: Message, max: number) => m({ max }),
      notHex: (m: Message, position: number, char: string) => m({ position: String(position), char }),
      hexOdd: (m: Message, digits: number) => m({ digits: String(digits) }),
      saltBase64: (m: Message, position: number, detail: string) => m({ position: String(position), detail }),
      saltTooLong: (m: Message, max: number) => m({ max }),
    },
    hashErrors: {
      unsupported: (m: Message, name: string) => m({ name }),
      unsupportedOutdated: (m: Message, name: string) => m({ name }),
      plainDigest: (m: Message, digest: string) => m({ digest }),
      unreadable: (m: Message, kind: string, problem: string) => m({ kind, problem }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
    entry: {
      argon2: (m: Message, memory: number, iterations: number, parallelism: number) =>
        m({ memory: String(memory), iterations: String(iterations), parallelism: String(parallelism) }),
      bcrypt: (m: Message, cost: number) => m({ cost: String(cost) }),
      scrypt: (m: Message, logN: number, r: number, p: number) => m({ logN: String(logN), r: String(r), p: String(p) }),
    },
  },
  {
    // The names of formats and of the notation of a hash: never translated.
    modularCrypt: 'Modular crypt',
    hex: 'Hex',
    base64: 'Base64',
    placeholder: '$2b$10$… or $argon2id$v=19$…',
  },
);

/** The tool's words in one language. */
export type PasswordHashText = ReturnType<typeof WORDS.in>;

const PBKDF2_NAMES = {
  'pbkdf2-sha256': 'PBKDF2-HMAC-SHA256',
  'pbkdf2-sha512': 'PBKDF2-HMAC-SHA512',
  'pbkdf2-sha1': 'PBKDF2-HMAC-SHA1',
} as const;

const num = (n: number, locale: LocaleCode): string => formatNumber(n, undefined, locale);

/** Bytes as KiB, MiB or GiB (base 1,024), at most one decimal, in the language's notation. */
export const memoryWords = (TEXT: PasswordHashText, locale: LocaleCode, bytes: number): string => {
  const one = (n: number): string => formatNumber(n, { maximumFractionDigits: 1 }, locale);
  if (bytes >= 2 ** 30) return TEXT.units.gib(one(bytes / 2 ** 30));
  if (bytes >= 2 ** 20) return TEXT.units.mib(one(bytes / 2 ** 20));
  return TEXT.units.kib(one(bytes / 1024));
};

/** What a field's error says, in the tool's language. */
export const fieldWords = (TEXT: PasswordHashText, locale: LocaleCode, error: FieldError): string => {
  const r = error.reason;
  const e = TEXT.errors;
  switch (r.code) {
    case 'range':
      switch (r.name) {
        case 'memory':
          return e.rangeMemory(r.min, r.max);
        case 'iterations':
          return e.rangeIterations(r.min, r.max);
        case 'parallelism':
          return e.rangeParallelism(r.min, r.max);
        case 'cost':
          return e.rangeCost(r.min, r.max);
        case 'logN':
          return e.rangeLogN(r.min, r.max);
        case 'blockSize':
          return e.rangeBlockSize(r.min, r.max);
      }
      break;
    case 'lanes':
      return e.lanes;
    case 'argon2-work':
      return e.argon2Work(r.max);
    case 'scrypt-memory':
      return e.scryptMemory(memoryWords(TEXT, locale, r.needs), memoryWords(TEXT, locale, r.allows));
    case 'scrypt-work':
      return e.scryptWork(r.max);
  }
  return error.message;
};

/** What a note or an error under the password says. */
export const passwordWords = (TEXT: PasswordHashText, reason: PasswordReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'too-long':
      return e.passwordTooLong(reason.max);
    case 'nul-first':
      return e.nulFirst;
    case 'nul-note':
      return e.nulNote;
    case 'long-for-bcrypt':
      return e.longForBcrypt(reason.bytes);
    case 'edge-space':
      return e.edgeSpace;
  }
};

/** Why a salt was refused. */
export const saltWords = (TEXT: PasswordHashText, reason: SaltReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'enter-salt':
      return e.enterSalt;
    case 'text-only':
      return e.textOnly;
    case 'hex-odd':
      return e.hexOdd(reason.digits);
    case 'not-hex':
      return e.notHex(reason.position, reason.char);
    case 'base64':
      return e.saltBase64(reason.position, reason.detail);
    case 'too-long':
      return e.saltTooLong(reason.max);
    case 'bcrypt-size':
      return e.bcryptSize(reason.bytes);
    case 'argon2-size':
      return e.argon2Size(reason.bytes);
  }
};

const PROBLEM_WORDS: Readonly<Record<UnreadableProblem, (t: PasswordHashText) => string>> = {
  'bcrypt-length': t => t.problems.bcryptLength,
  'bcrypt-cost-digits': t => t.problems.bcryptCostDigits,
  'bcrypt-cost-range': t => t.problems.bcryptCostRange,
  'bcrypt-alphabet': t => t.problems.bcryptAlphabet,
  'argon2-version': t => t.problems.argon2Version,
  'argon2-params': t => t.problems.argon2Params,
  'param-not-positive': t => t.problems.paramNotPositive,
  'argon2-end': t => t.problems.argon2End,
  'salt-base64': t => t.problems.saltBase64,
  'salt-short': t => t.problems.saltShort,
  'hash-base64': t => t.problems.hashBase64,
  'hash-short': t => t.problems.hashShort,
  'scrypt-shape': t => t.problems.scryptShape,
  'scrypt-params': t => t.problems.scryptParams,
  'end-hash': t => t.problems.endHash,
  'settings-short': t => t.problems.settingsShort,
  'settings-chars': t => t.problems.settingsChars,
  'crypt-base64': t => t.problems.cryptBase64,
  'scrypt-django-shape': t => t.problems.scryptDjangoShape,
  'n-power-of-2': t => t.problems.nPowerOf2,
  'pbkdf2-shape': t => t.problems.pbkdf2Shape,
  'iterations-not-positive': t => t.problems.iterationsNotPositive,
  'pbkdf2-django-shape': t => t.problems.pbkdf2DjangoShape,
};

/** Why a hash cannot be read. */
export const hashErrorWords = (TEXT: PasswordHashText, reason: HashReason): string => {
  const e = TEXT.hashErrors;
  switch (reason.code) {
    case 'empty':
      return e.empty;
    case 'unknown':
      return e.unknown;
    case 'unsupported':
      return reason.outdated ? e.unsupportedOutdated(reason.name) : e.unsupported(reason.name);
    case 'argon2-v16':
      return e.argon2V16;
    case 'argon2-key-id':
      return e.argon2KeyId;
    case 'bcrypt-2x':
      return e.bcrypt2x;
    case 'plain-digest':
      return e.plainDigest(reason.digest);
    case 'unreadable':
      return e.unreadable(e.kinds[reason.kind], PROBLEM_WORDS[reason.problem](TEXT));
  }
};

/** What a warning about the parameters or the salt says. */
export const weaknessWords = (TEXT: PasswordHashText, weakness: Weakness): string => {
  const w = TEXT.weaknesses;
  switch (weakness.kind) {
    case 'short-salt':
      return w.shortSalt;
    case 'supplementary':
      return w.argon2i;
    case 'not-for-passwords':
      return w.argon2d;
    case 'legacy':
      return w.pbkdf2Sha1;
    case 'below':
      switch (weakness.algorithm) {
        case 'argon2id':
          return w.belowArgon2id;
        case 'argon2i':
          return w.belowArgon2i;
        case 'bcrypt':
          return w.belowBcrypt;
        case 'scrypt':
          return w.belowScrypt;
        case 'pbkdf2-sha256':
          return w.belowPbkdf2Sha256;
        case 'pbkdf2-sha512':
          return w.belowPbkdf2Sha512;
      }
  }
  return weakness.message;
};

/** The name of a format as the list draws it: the notation stays, the plain words are the language's. */
export const formatName = (TEXT: PasswordHashText, format: Format): string => {
  switch (format) {
    case 'htpasswd':
      return TEXT.formats.htpasswd;
    case 'phc':
      return TEXT.formats.phc;
    case 'bcrypt-2b':
      return '$2b$';
    case 'bcrypt-2y':
      return '$2y$';
    case 'bcrypt-2a':
      return '$2a$';
    case 'scrypt-passlib':
      return '$scrypt$ (passlib)';
    case 'scrypt-7':
      return '$7$ (libsodium)';
    default:
      return format.includes('passlib') ? 'passlib' : 'Django';
  }
};

/** The format of a read hash, as Verify names it. */
const readFormat = (TEXT: PasswordHashText, format: Format): string => {
  switch (format) {
    case 'bcrypt-2a':
    case 'bcrypt-2b':
    case 'bcrypt-2y':
      return TEXT.modularCrypt;
    case 'htpasswd':
      return TEXT.formats.htpasswd;
    case 'phc':
      return TEXT.formats.phc;
    case 'scrypt-7':
      return 'libsodium ($7$)';
    case 'scrypt-passlib':
    case 'pbkdf2-passlib':
      return 'passlib';
    default:
      return 'Django';
  }
};

/** What Verify shows of a read hash before checking it, in the tool's language. */
export const describeWords = (
  TEXT: PasswordHashText,
  locale: LocaleCode,
  hash: ParsedHash,
): Array<{ key: string; name: string; value: string }> => {
  const p = hash.params;
  const algorithm =
    p.algorithm === 'bcrypt'
      ? `bcrypt (${hash.prefix ?? '$2b$'})`
      : p.algorithm === 'scrypt'
        ? 'scrypt'
        : p.algorithm.startsWith('pbkdf2')
          ? PBKDF2_NAMES[p.algorithm as keyof typeof PBKDF2_NAMES]
          : TEXT.read.version19(ALGORITHM_NAMES[p.algorithm]);
  const format = readFormat(TEXT, hash.format);
  const R = TEXT.read;
  return [
    { key: 'Algorithm', name: R.algorithm, value: algorithm },
    { key: 'Format', name: R.format, value: format },
    ...(hash.user !== undefined ? [{ key: 'User', name: R.user, value: hash.user }] : []),
    { key: 'Parameters', name: R.parameters, value: paramsWords(TEXT, locale, p) },
    {
      key: 'Salt',
      name: R.salt,
      value: hash.saltIsText ? R.saltChars(hash.salt.length) : R.bytes(hash.salt.length),
    },
    { key: 'Hash', name: R.hash, value: R.bytes(hash.digest.length) },
  ];
};

/** The parameters in words, for Verify's `Parameters`. */
export const paramsWords = (TEXT: PasswordHashText, locale: LocaleCode, p: Params): string => {
  switch (p.algorithm) {
    case 'argon2id':
    case 'argon2i':
    case 'argon2d':
      return TEXT.params.argon2(p.memory, memoryWords(TEXT, locale, p.memory * 1024), p.iterations, p.parallelism);
    case 'bcrypt':
      return TEXT.params.bcrypt(p.cost, 2 ** p.cost);
    case 'scrypt':
      return TEXT.params.scrypt(p.logN, num(2 ** p.logN, locale), p.r, p.p, memoryWords(TEXT, locale, scryptMemory(p)));
    default:
      return TEXT.params.pbkdf2(p.iterations);
  }
};

/** The line under Hash's parameters: what they cost. Empty when a field is not a number. */
export const costWords = (TEXT: PasswordHashText, locale: LocaleCode, p: Params): string => {
  switch (p.algorithm) {
    case 'argon2id':
    case 'argon2i':
    case 'argon2d':
      return Number.isFinite(p.memory) ? TEXT.cost.memory(memoryWords(TEXT, locale, p.memory * 1024)) : '';
    case 'bcrypt':
      return Number.isInteger(p.cost) && p.cost <= 31 ? TEXT.cost.rounds(2 ** p.cost) : '';
    case 'scrypt':
      return Number.isInteger(p.logN) && Number.isInteger(p.r) && p.logN <= 40
        ? TEXT.cost.scrypt(num(2 ** p.logN, locale), memoryWords(TEXT, locale, scryptMemory(p)))
        : '';
    default:
      return '';
  }
};

/** What a finished Hash was made with, as data: the page words it where it is drawn. */
export interface Summary {
  params: Params;
  /** A random salt, or the person's own. */
  random: boolean;
  /** A text salt (characters) or bytes. */
  text: boolean;
  saltLength: number;
  keyed: boolean;
  ms: number;
}

const seconds = (TEXT: PasswordHashText, locale: LocaleCode, ms: number): string =>
  TEXT.summary.seconds(
    formatNumber(
      ms / 1000,
      { minimumFractionDigits: ms < 10_000 ? 2 : 1, maximumFractionDigits: ms < 10_000 ? 2 : 1 },
      locale,
    ),
  );

/** `Argon2id · m=65536 KiB, t=3, p=4 · random 16-byte salt · 0.42 s`, in the tool's language. */
export const summaryWords = (TEXT: PasswordHashText, locale: LocaleCode, s: Summary): string => {
  const S = TEXT.summary;
  const p = s.params;
  const params =
    p.algorithm === 'argon2id' || p.algorithm === 'argon2i' || p.algorithm === 'argon2d'
      ? S.argon2(p.memory, p.iterations, p.parallelism)
      : p.algorithm === 'bcrypt'
        ? S.bcrypt(p.cost)
        : p.algorithm === 'scrypt'
          ? S.scrypt(p.logN, p.r, p.p)
          : S.pbkdf2(p.iterations);
  const salt = s.random
    ? s.text
      ? S.saltRandomChars(s.saltLength)
      : S.saltRandomBytes(s.saltLength)
    : s.text
      ? S.saltOwnChars(s.saltLength)
      : S.saltOwnBytes(s.saltLength);
  return [
    ALGORITHM_NAMES[p.algorithm],
    params,
    salt,
    ...(s.keyed ? [S.withKey] : []),
    seconds(TEXT, locale, s.ms),
  ].join(' · ');
};

/** The History list's line for a hash made, in the tool's language at the moment it is recorded. */
export const hashedLabel = (TEXT: PasswordHashText, p: Params): string => {
  const E = TEXT.entry;
  const short =
    p.algorithm === 'argon2id' || p.algorithm === 'argon2i' || p.algorithm === 'argon2d'
      ? E.argon2(p.memory, p.iterations, p.parallelism)
      : p.algorithm === 'bcrypt'
        ? E.bcrypt(p.cost)
        : p.algorithm === 'scrypt'
          ? E.scrypt(p.logN, p.r, p.p)
          : E.pbkdf2(p.iterations);
  return `${ALGORITHM_NAMES[p.algorithm]} · ${short}`;
};

export const verifiedLabel = (TEXT: PasswordHashText, p: Params, match: boolean): string =>
  `${hashedLabel(TEXT, p)} · ${match ? TEXT.entry.matches : TEXT.entry.doesNotMatch}`;

/** What the history keeps now, said plainly, after what is always true. */
export const keptWords = (TEXT: PasswordHashText, status: RecordingStatus): string =>
  `${TEXT.kept.always} ${
    status.gate !== 'on'
      ? TEXT.kept.off
      : status.secrets === 'unlocked'
        ? TEXT.kept.unlocked
        : status.secrets === 'locked'
          ? TEXT.kept.locked
          : TEXT.kept.noPassword
  }`;

/** Why the work failed. */
export const failureWords = (TEXT: PasswordHashText, reason: FailureReason | undefined): string =>
  reason?.code === 'no-memory' ? TEXT.run.noMemory : TEXT.run.couldNot;
