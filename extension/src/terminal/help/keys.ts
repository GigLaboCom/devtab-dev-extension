/**
 * How the terminal's help says a key: always from the registry in force (the system's keys and the person's own, as
 * Settings → Shortcuts set them), never a key written by hand. A direct key as everywhere in the product (`⌥⌘D`,
 * `Ctrl+Alt+D`, shared/keyLabels.ts); a key after the prefix as it is typed (`%`, `X`, `Space`, `←`) — the prefix waits
 * for a character, so `⇧5` would be the wrong name for `%`. Several actions of one row (the four directions, tabs 1 to
 * 9) are said once when their keys share the modifiers: `⌥⌘↑/↓`, `⌥⌘1…9`.
 */
import { keyLabel } from '../../shared/keyLabels';
import { hotkeyKeyName } from '@workspace/ui/hotkey-input';
import type { KeyChord } from '../../shared/keys';

/** A key after the prefix as it is typed: the character (upper case with Shift), `Space`, or the key's name. */
export const afterKeyLabel = (chord: KeyChord, mac: boolean): string => {
  if (chord.mod || chord.alt || chord.other || [...chord.key].length > 1) return keyLabel(chord, mac);
  if (chord.key === ' ') return 'Space';
  return chord.shift ? chord.key.toUpperCase() : chord.key;
};

/** A label split into its modifiers and its key (`⌥⌘` + `1`); the key alone when it is not the label's end. */
const split = (label: string, key: string): [string, string] =>
  label.endsWith(key) ? [label.slice(0, label.length - key.length), key] : ['', label];

const DIGITS = '123456789';

/**
 * The labels of several chords said once: `⌥⌘←/→`, `⌥⌘1…9` when they share the modifiers (digits in a run as a
 * range), each label apart otherwise; null when none has a key.
 */
export const joinedKeys = (
  chords: ReadonlyArray<KeyChord | undefined>,
  label: (chord: KeyChord) => string,
): string | null => {
  const present = chords.filter((chord): chord is KeyChord => !!chord);
  if (present.length === 0) return null;
  if (present.length === 1) return label(present[0]!);
  const parts = present.map(chord => split(label(chord), labelKey(chord, label)));
  const mods = parts[0]![0];
  if (!parts.every(([m]) => m === mods)) return parts.map(([m, k]) => m + k).join(' ');
  const keys = parts.map(([, k]) => k);
  const run = keys.join('');
  if (keys.length > 2 && DIGITS.includes(run)) return `${mods}${keys[0]}…${keys[keys.length - 1]}`;
  return `${mods}${keys.join('/')}`;
};

/** The key of a chord as `label` ends with it: the typed character for a key after the prefix, else its name. */
const labelKey = (chord: KeyChord, label: (chord: KeyChord) => string): string => {
  const whole = label(chord);
  const name = hotkeyKeyName(chord);
  return whole.endsWith(name) ? name : [...whole].slice(-1).join('');
};
