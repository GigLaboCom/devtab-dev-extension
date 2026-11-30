/**
 * Every word of the QR Code tool: one area, `tool-qr`, its catalogues in ../locales/<code>.json — English, the source,
 * ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a text that does not fit comes as a reason (`buildWords`), the notes under the Wi-Fi
 * password as reasons (`wifiNoteWords`), the information line as numbers (`infoWords`), a refused image as a code
 * (`problemWords`). Wi-Fi, SVG, PNG, ISO/IEC 18004, the security types WPA/WEP and the characters of the Wi-Fi string
 * are never translated. The catalogue's `definition` and `history` groups are the words of the definition (title,
 * summary, the history declaration) for a host that lists the tool in another language; the definition itself stays
 * English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { ReadProblem } from './reader';
import type { Message } from '@workspace/i18n/text';
import type {
  BuildReason,
  BuildResult,
  BuiltQr,
  Level,
  Mode,
  WifiNoteReason,
  WifiSecurity,
} from '@workspace/tool-logic-qr';
import type { RecordingStatus } from '@workspace/tools-host';

const area = defineArea('tool-qr', en, code => import(`../locales/${code}.json`));

const tooLong = (m: Message, units: string, level: string, limit: string) => m({ units, level, limit });

export const WORDS = wordsOf(
  area,
  {
    make: {
      pxPerModule: (m: Message, px: number) => m({ px: String(px) }),
    },
    info: {
      version: (m: Message, version: number) => m({ version: String(version) }),
      level: (m: Message, level: string) => m({ level }),
    },
    errors: {
      tooLongNumeric: tooLong,
      tooLongAlphanumeric: tooLong,
      tooLongByte: tooLong,
    },
    notes: {
      wepHex: (m: Message, digits: number) => m({ digits: String(digits) }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
      openedRead: (m: Message, label: string) => m({ label }),
    },
    entry: {
      wifi: (m: Message, name: string, level: string) => m({ name, level }),
      text: (m: Message, text: string, level: string) => m({ text, level }),
      read: (m: Message, text: string) => m({ text }),
    },
  },
  {
    // Names of a network type and of the standard: never translated.
    wifi: 'Wi-Fi',
    securityTypes: { wpa: 'WPA/WPA2/WPA3', wep: 'WEP' },
  },
);

/** The tool's words in one language. */
export type QrText = ReturnType<typeof WORDS.in>;

/** The units of a text in a code: bytes in byte mode, characters in the others. */
const unitsWords = (TEXT: QrText, mode: Mode, n: number): string =>
  mode === 'byte' ? TEXT.info.bytes(n) : TEXT.info.characters(n);

/** `Version 2 · 25 × 25 modules · level M · 20 bytes (byte mode)`, in the tool's language. */
export const infoWords = (TEXT: QrText, result: BuiltQr, level: Level): string =>
  [
    TEXT.info.version(result.version),
    TEXT.info.modules(result.size),
    TEXT.info.level(level),
    `${unitsWords(TEXT, result.mode, result.units)} (${TEXT.info[result.mode]})`,
  ].join(' · ');

/** Why a text does not make a code, in the tool's language; the English message as it came when there is no reason. */
export const buildWords = (TEXT: QrText, failed: Extract<BuildResult, { message: string }>): string => {
  const reason: BuildReason | undefined = failed.reason;
  if (!reason) return failed.message;
  const said =
    reason.mode === 'numeric'
      ? TEXT.errors.tooLongNumeric
      : reason.mode === 'alphanumeric'
        ? TEXT.errors.tooLongAlphanumeric
        : TEXT.errors.tooLongByte;
  return said(unitsWords(TEXT, reason.mode, reason.units), reason.level, unitsWords(TEXT, reason.mode, reason.limit));
};

export const wifiNoteWords = (TEXT: QrText, note: WifiNoteReason): string => {
  switch (note.code) {
    case 'no-password':
      return TEXT.notes.noPassword;
    case 'wpa-raw-key':
      return TEXT.notes.wpaRawKey;
    case 'wpa-length':
      return TEXT.notes.wpaLength;
    case 'wep-hex':
      return TEXT.notes.wepHex(note.digits);
  }
};

/** The name of a security type as the list draws it. */
export const securityName = (TEXT: QrText, security: WifiSecurity): string =>
  security === 'none' ? TEXT.securities.none : TEXT.securityTypes[security];

/** Why an image was refused or not read, in the tool's language. */
export const problemWords = (TEXT: QrText, problem: ReadProblem): string => TEXT.problems[problem];

/** What the history does with secrets now, said under the Wi-Fi form and under a secret code read. */
export const keptWords = (TEXT: QrText, status: RecordingStatus): string | null =>
  status.gate !== 'on'
    ? null
    : status.secrets === 'unlocked'
      ? TEXT.kept.unlocked
      : status.secrets === 'locked'
        ? TEXT.kept.locked
        : TEXT.kept.noPassword;
