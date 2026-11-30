/**
 * Fuzzy matching: the field also finds our places from letters in order and from a typo (option, no permission). Its
 * matcher (src/shared/fuzzy.ts) loads after the first paint; until then, and with this off, the field matches strictly
 * — names that start with or contain what is typed (src/shared/finder.ts).
 */
import { START_TEXT } from '../text';
import type { OptionPart } from '../part';

export const fuzzyMatchingPart: OptionPart = {
  id: 'fuzzyMatching',
  kind: 'option',
  get title() {
    return START_TEXT.parts.fuzzyMatching.title;
  },
  get description() {
    return START_TEXT.parts.fuzzyMatching.description;
  },
  defaultOn: true,
  permissions: [],
  loadAt: 'idle',
  provides: ['matcher'],
  load: () => import('./fuzzyMatching.run'),
};
