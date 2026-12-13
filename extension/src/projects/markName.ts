/**
 * The rule a label's name follows (a mark of kind `user` in a project's history), as the companion checks it before it
 * keeps one: without the white space around it, 1 to `limits.maxMarkNameChars` characters, no control character (a
 * line end, a tab) and none that is invisible or turns the direction of text (S13: the companion's `deceptive`). The
 * same name twice is allowed. The page says the problem before it sends anything and the demo answers by it; the
 * companion has the last word.
 */

/** What is wrong with a name, in a word: the page's sentence for it is chosen by it. */
export type MarkNameProblem = 'empty' | 'too-long' | 'characters';

/** The longest name where the companion does not announce one (`limits.maxMarkNameChars` of its documentation). */
export const MARK_NAME_CHARS = 100;

/** What file systems ignore (the companion's `ignorable`: zero-width, format, variation selectors, BOM), U+2028, U+2029. */
const IGNORED: ReadonlyArray<readonly [number, number]> = [
  [0xad, 0xad],
  [0x34f, 0x34f],
  [0x61c, 0x61c],
  [0x115f, 0x1160],
  [0x17b4, 0x17b5],
  [0x180b, 0x180f],
  [0x200b, 0x200f],
  [0x2028, 0x2029],
  [0x202a, 0x202e],
  [0x2060, 0x206f],
  [0x3164, 0x3164],
  [0xfe00, 0xfe0f],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
  [0x1bca0, 0x1bca3],
  [0x1d173, 0x1d17a],
  [0xe0000, 0xe0fff],
];
const CONTROL = /\p{Cc}/u;
/** A control character, or one a file system ignores (S13: the companion's `deceptive`). */
const deceptive = (char: string): boolean => {
  const code = char.codePointAt(0)!;
  return CONTROL.test(char) || IGNORED.some(([from, to]) => code >= from && code <= to);
};

const SPACE = /^\p{White_Space}$/u;

/** A name as the companion keeps it: without the white space around it (Unicode's `White_Space`, as Rust's `trim`). */
export const trimmedMarkName = (name: string): string => {
  let start = 0;
  let end = name.length;
  while (start < end && SPACE.test(name[start]!)) start++;
  while (end > start && SPACE.test(name[end - 1]!)) end--;
  return name.slice(start, end);
};

/** The problem of a name, or null when the companion takes it. */
export const markNameProblem = (name: string, most: number = MARK_NAME_CHARS): MarkNameProblem | null => {
  const kept = trimmedMarkName(name);
  if (kept.length === 0) return 'empty';
  if ([...kept].length > most) return 'too-long';
  if ([...kept].some(deceptive)) return 'characters';
  return null;
};
