/**
 * Every word of the Random String tool: one area, `tool-random-string`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is
 * shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a field's message comes as a reason (`fieldWords`), the entropy line and the
 * announcement as numbers (the logic's `entropyLine` and `generatedLine` are the English of the specification). The
 * names of the encodings (Base64, Base64url) and of the alphabets' formats are not translated. The catalogue's
 * `definition` and `history` groups are the words of the definition (title, summary, the history declaration) for a host
 * that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { Encoding, FieldError, Preset, Settings } from '@workspace/tool-logic-random-string';
import type { AutoCopyOutcome, RecordingStatus } from '@workspace/tools-host';

const area = defineArea('tool-random-string', en, code => import(`../locales/${code}.json`));

const limit = (m: Message, max: number) => m({ max });

export const WORDS = wordsOf(
  area,
  {
    result: {
      stringN: (m: Message, n: number) => m({ n: String(n) }),
      copyN: (m: Message, n: number) => m({ n: String(n) }),
    },
    errors: {
      length: limit,
      bytes: limit,
      count: limit,
      totalChars: limit,
      totalBytes: limit,
      customMany: limit,
      customHalf: (m: Message, symbol: string) => m({ symbol }),
      customJoins: (m: Message, symbol: string) => m({ symbol }),
      quoted: (m: Message, text: string) => m({ text }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
  },
  {
    // The names of formats, as the standards write them.
    base64: 'Base64',
    base64url: 'Base64url',
  },
);

/** The tool's words in one language. */
export type RandomStringText = ReturnType<typeof WORDS.in>;

/** What a field's error says, in the tool's language. */
export const fieldWords = (TEXT: RandomStringText, error: FieldError): string => {
  const r = error.reason;
  const e = TEXT.errors;
  switch (r.code) {
    case 'length':
      return e.length(r.max);
    case 'bytes':
      return e.bytes(r.max);
    case 'count':
      return e.count(r.max);
    case 'total-chars':
      return e.totalChars(r.max);
    case 'total-bytes':
      return e.totalBytes(r.max);
    case 'custom-many':
      return e.customMany(r.max);
    case 'custom-empty':
      return e.customEmpty;
    case 'custom-two':
      return e.customTwo;
    case 'custom-space':
      return e.customSpace;
    case 'custom-half':
      return e.customHalf(r.codes ?? e.quoted(r.symbol));
    case 'custom-joins':
      return e.customJoins(r.codes ?? e.quoted(r.symbol));
    case 'random':
      return e.random;
  }
};

export const presetName = (TEXT: RandomStringText, preset: Preset): string => TEXT.presets[preset];

export const encodingName = (TEXT: RandomStringText, encoding: Encoding): string =>
  encoding === 'base64' ? TEXT.base64 : encoding === 'base64url' ? TEXT.base64url : TEXT.encodings[encoding];

/** What the hint says about keeping the strings, in the words of the host's history line for secrets. */
export const keptWords = (TEXT: RandomStringText, status: RecordingStatus): string =>
  status.gate !== 'on'
    ? TEXT.hint.keptOff
    : status.secrets === 'unlocked'
      ? TEXT.hint.keptUnlocked
      : status.secrets === 'locked'
        ? TEXT.hint.keptLocked
        : TEXT.hint.keptNoPassword;

/** The screen reader's one sentence for a batch, with what the automatic copy did (nothing when it is off). */
export const generatedWords = (TEXT: RandomStringText, count: number, copy: AutoCopyOutcome | null): string =>
  copy === null
    ? TEXT.announce.generated(count)
    : copy.ok
      ? TEXT.announce.copied(count)
      : TEXT.announce.notCopied(count);

/** The History list's line for an entry, in the tool's language at the moment it is recorded. No string in it. */
export const generatedLabel = (TEXT: RandomStringText, settings: Settings, bits: number): string => {
  const what = settings.count === 1 ? TEXT.entry.string : TEXT.entry.strings(settings.count);
  const shape =
    settings.mode === 'chars'
      ? `${TEXT.entry.characters(settings.length)} · ${
          settings.preset === 'custom' ? TEXT.entry.customAlphabet : presetName(TEXT, settings.preset)
        }`
      : `${TEXT.entry.bytes(settings.bytes)} · ${encodingName(TEXT, settings.encoding)}`;
  return `${what} · ${shape} · ${TEXT.entry.bits(bits)}`;
};
