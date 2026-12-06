/**
 * The key after the prefix: when two of them are one (the registry refuses a second action the same key), and which
 * action a pressed key names. A key that types a character is that character (`x`, `X`, `&`, `%`, Space), so it
 * follows the layout: compared by the typed character first, then by the physical key's character on a US layout (a
 * Russian layout's «с» is `c`). A named key (an arrow) goes by its name and Shift; a key with a modifier (Alt+1) by
 * its physical key and modifiers.
 */
import { physicalCharacter } from './layout';
import { chordOf, sameChord } from '../../shared/keys';
import type { KeyChord } from '../../shared/keys';

type Pressed = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'> & {
  altGraph?: boolean;
};

const single = (key: string): boolean => [...key].length === 1;
/** The character a key after the prefix stands for: the key, upper case with Shift. */
const characterOf = (chord: KeyChord): string =>
  chord.shift && single(chord.key) ? chord.key.toUpperCase() : chord.key;
const modified = (chord: KeyChord): boolean => chord.mod || !!chord.alt || !!chord.other;

export const sameAfter = (a: KeyChord, b: KeyChord): boolean => {
  if (modified(a) || modified(b)) return sameChord(a, b);
  if (!single(a.key) || !single(b.key)) return a.key === b.key && a.shift === b.shift;
  return characterOf(a) === characterOf(b);
};

/** The action a key pressed while the prefix waits names, or undefined. */
export const afterAction = (event: Pressed, after: ReadonlyMap<string, KeyChord>, mac: boolean): string | undefined => {
  const pressed = chordOf(event, mac);
  const entries = [...after];
  if (modified(pressed) && !event.altGraph) return entries.find(([, chord]) => sameChord(chord, pressed))?.[0];
  const plain = entries.filter(([, chord]) => !modified(chord));
  if (!single(event.key)) return plain.find(([, chord]) => sameAfter(chord, pressed))?.[0];
  const typed = plain.find(([, chord]) => single(chord.key) && characterOf(chord) === event.key);
  if (typed) return typed[0];
  const us = physicalCharacter(event.code, event.shiftKey);
  if (us === null) return undefined;
  return plain.find(
    ([, chord]) =>
      single(chord.key) &&
      (characterOf(chord) === us || (!!chord.code && physicalCharacter(chord.code, chord.shift) === us)),
  )?.[0];
};
