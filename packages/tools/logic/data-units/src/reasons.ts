/**
 * What the logic says about a value or a time, as data a host's words are chosen by (the tool translates it; every
 * `message` is the English sentence, for callers that show it as it is): why a text was refused, the notes beside a
 * reading, and the reading line of an ambiguous prefix.
 */
import type { Shown } from './ratio';
import type { Base } from './units';

/** A character as a message names it: quoted, or — when it cannot be seen — its code point (`U+200B`). */
export interface NamedChar {
  text: string;
  invisible: boolean;
}

/** Why a text was refused. */
export type TextReason =
  | { code: 'too-long'; max: number }
  | { code: 'negative' }
  | { code: 'sign' }
  | { code: 'no-number' }
  | { code: 'leading-mark' }
  | { code: 'trailing-mark' }
  | { code: 'one-decimal' }
  | { code: 'mixed-groups' }
  | { code: 'groups-after-mark' }
  | { code: 'underscore' }
  | { code: 'group-digits'; sample: string }
  | { code: 'exponent-range'; max: number; value: string }
  | { code: 'unexpected-start'; char: NamedChar }
  | { code: 'unexpected-in-unit'; char: NamedChar }
  | { code: 'unexpected-after-unit'; char: NamedChar }
  | { code: 'prefix-only'; written: string; options: [string, string, string] }
  | { code: 'per-other'; stem: string }
  | { code: 'unknown-unit'; written: string }
  | { code: 'time-too-long'; max: number }
  | { code: 'time-negative' }
  | { code: 'time-no-number' }
  | { code: 'clock' }
  | { code: 'clock-range' }
  | { code: 'unit-after' }
  | { code: 'unexpected-duration'; char: NamedChar }
  | { code: 'unknown-time-unit'; word: string }
  | { code: 'twice'; word: string }
  | { code: 'overhead' }
  | { code: 'size-is-rate' }
  | { code: 'rate-is-size' }
  | { code: 'rate-no-unit' }
  | { code: 'zero-rate' }
  | { code: 'zero-time' };

/** A note beside a reading: what was assumed. */
export type Note =
  | { code: 'comma-thousands'; body: string; whole: string; half: string }
  | { code: 'point-decimal'; body: string; half: string; whole: string }
  | { code: 'no-unit' }
  | { code: 'time-no-unit' }
  /** `prefix`: the prefix's name in English (`mega`, `kibi`); `symbol`: the symbol for bytes with it (`MB`, `KiB`). */
  | { code: 'lowercase-b'; written: string; prefix: string; symbol: string };

/** How an ambiguous prefix (K, M, G, lower-case m, g) was read, and what the other reading would give (§5 items 8, 14). */
export interface ReadingInfo {
  written: string;
  /** The reading that counted. */
  reading: 'decimal' | 'binary';
  /** Base units in one of the written unit by that reading, digits only. */
  one: string;
  base: Base;
  rate: boolean;
  /** The number as written. */
  number: string;
  /** The value by the other reading, in the shown form (`text` with groups). */
  other: Shown;
}
