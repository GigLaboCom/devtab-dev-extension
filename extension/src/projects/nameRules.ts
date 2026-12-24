/**
 * The rule of the names the companion keeps for a person — a scratch's (./scratch/store.ts) and a browser profile's
 * (./profileName.ts), the same for both (devtab-companion-api `judge_name`): 1 to a limit of characters; no control,
 * invisible or bidirectional character, none of `/ \ : * ? " < > |`; no space or dot at either end. The page checks
 * before it sends a name; the companion has the last word.
 */

/**
 * What such a name may not hold: the companion's `/ \ : * ? " < > |`, control characters (Unicode's Cc) and the line
 * and paragraph separators.
 */
// eslint-disable-next-line no-control-regex
export const NOT_IN_A_NAME = /[\\/:*?"<>|\u0000-\u001f\u007f-\u009f\u2028\u2029]/gu;

/**
 * The characters some file systems ignore in names and that would hide what a name says: zero-width and format
 * characters, the bidirectional marks and overrides (U+202E shows `exe.txt` as `txt.exe`), variation selectors, the byte
 * order mark — the companion's `ignorable` list (devtab-companion-api, `open.rs`).
 */
export const INVISIBLE =
  // The variation selectors and the grapheme joiner combine with what precedes them: here each is one to drop.
  // eslint-disable-next-line no-misleading-character-class
  /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\u{1bca0}-\u{1bca3}\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}]/gu;

/** Spaces (Unicode's White_Space) and dots at either end of a name. */
export const ENDS = /^[\s\u0085.]+|[\s\u0085.]+$/gu;

/** What is wrong with a name, in a word: the page's sentence for it is chosen by it. */
export type NameProblem = 'empty' | 'long' | 'character' | 'ends';

/** Why a name is one the companion refuses, or null when it keeps it; `max` in characters as it counts them. */
export const nameProblem = (name: string, max: number): NameProblem | null => {
  const count = [...name].length;
  if (count === 0) return 'empty';
  if (count > max) return 'long';
  if (name.replace(NOT_IN_A_NAME, '') !== name || name.replace(INVISIBLE, '') !== name) return 'character';
  if (/^[\s\u0085.]|[\s\u0085.]$/u.test(name)) return 'ends';
  return null;
};
