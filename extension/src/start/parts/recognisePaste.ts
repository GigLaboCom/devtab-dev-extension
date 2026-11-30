/**
 * Open a tool for pasted text: text pasted into the empty field goes to the tools' `detect`, and the tool that
 * recognises it opens with it (option, no permission). The tools' `detect` (src/tools/detectors.ts) loads when the page
 * is idle after its first paint, or at the first paste if that comes sooner — the paste then waits for it. Off: pasted
 * text is text in the field, found and searched like typed text.
 */
import { START_TEXT } from '../text';
import type { OptionPart } from '../part';

export const recognisePastePart: OptionPart = {
  id: 'recognisePaste',
  kind: 'option',
  get title() {
    return START_TEXT.parts.recognisePaste.title;
  },
  get description() {
    return START_TEXT.parts.recognisePaste.description;
  },
  defaultOn: true,
  permissions: [],
  loadAt: 'idle',
  provides: ['recognise'],
  load: () => import('./recognisePaste.run'),
};
