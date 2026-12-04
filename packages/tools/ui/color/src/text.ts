/**
 * Every word of the Color tool: one area, `tool-color`, its catalogues in ../locales/<code>.json — English, the source,
 * ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a colour refused comes with a reason (`parseWords`), a bare hex with what was read, the
 * gamut and the blending of the contrast as facts — worded here, and the ratio numbered by Intl. The names of the
 * notations (HEX, RGB, HSL, HWB, LAB, LCH, OKLAB, OKLCH, Display P3), the CSS names of colours and the WCAG levels
 * (AA, AAA) stay as the standards write them. The catalogue's `definition` and `history` groups are the words of the
 * definition (title, summary, the history declaration) for a host that lists the tool in another language; the
 * definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { Contrast, Formats, ParseColorResult } from '@workspace/tool-logic-color';

const area = defineArea('tool-color', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(
  area,
  {
    table: { nearest: (m: Message, name: string) => m({ name }) },
    swatch: {
      plain: (m: Message, hex: string) => m({ hex }),
      split: (m: Message, written: string, hex: string) => m({ written, hex }),
      sample: (m: Message, foreground: string, background: string) => m({ foreground, background }),
    },
    messages: {
      gamutP3: (m: Message, hex: string, clipped: string) => m({ hex, clipped }),
      gamutOut: (m: Message, hex: string, clipped: string) => m({ hex, clipped }),
      foregroundBlended: (m: Message, color: string) => m({ color }),
      backgroundBlended: (m: Message, color: string) => m({ color }),
      readAs: (m: Message, hex: string) => m({ hex }),
    },
    errors: {
      tooLong: (m: Message, max: number) => m({ max: String(max) }),
      pageKeyword: (m: Message, keyword: string) => m({ keyword }),
    },
    restore: { opened: (m: Message, label: string) => m({ label }) },
    checks: { ratio: (m: Message, value: string) => m({ value }) },
    entry: { on: (m: Message, color: string, background: string) => m({ color, background }) },
  },
  // A sample of what to type: never translated.
  { placeholder: '#ff8800, rgb(…), oklch(…)' },
);

/** The tool's words in one language. */
export type ColorText = ReturnType<typeof WORDS.in>;

/** What a field says under it, in the host's language: why a text is not a colour, or how a bare hex was read; null: nothing. */
export const parseWords = (
  TEXT: ColorText,
  parsed: ParseColorResult,
): { tone: 'error' | 'note'; text: string } | null => {
  if (parsed.ok)
    return parsed.readAs !== undefined ? { tone: 'note', text: TEXT.messages.readAs(parsed.readAs) } : null;
  if (!('reason' in parsed)) return null;
  const e = TEXT.errors;
  const { reason } = parsed;
  const text =
    reason.code === 'too-long'
      ? e.tooLong(reason.max)
      : reason.code === 'page-keyword'
        ? e.pageKeyword(reason.keyword)
        : reason.code === 'unsupported'
          ? e.unsupported
          : e.notAColour;
  return { tone: 'error', text };
};

/** Where a colour outside sRGB stands, and what the formats show instead (§5.3). */
export const gamutWords = (TEXT: ColorText, f: Formats): string => {
  // `clippedHex` is there whenever the colour is outside sRGB (§5.4).
  const clipped = f.clippedHex ?? f.hex;
  return f.inP3 ? TEXT.messages.gamutP3(f.hex, clipped) : TEXT.messages.gamutOut(f.hex, clipped);
};

/** The contrast ratio as the language writes it, floored to two decimals as the logic does: «4,54:1». */
export const ratioWords = (TEXT: ColorText, ratio: Contrast, code: LocaleCode): string =>
  TEXT.checks.ratio(
    formatNumber(Number.parseFloat(ratio.shown), { minimumFractionDigits: 2, maximumFractionDigits: 2 }, code),
  );
