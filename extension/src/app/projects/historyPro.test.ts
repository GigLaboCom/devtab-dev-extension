/** The one line about Pro in the History panel (./historyPro.ts): never more than one, in its order. */
import { panelPro } from './historyPro';
import { describe, expect, it } from 'vitest';
import type { PanelPro } from './historyPro';

describe('the History panel’s line about Pro', () => {
  it('one line about Pro at a time: what the person asked for, then the junction shown, then restoring', () => {
    const answers: Array<[boolean, boolean, boolean, PanelPro]> = [];
    for (const labelsAsked of [false, true])
      for (const junctionShown of [false, true])
        for (const restoreMissing of [false, true])
          answers.push([
            labelsAsked,
            junctionShown,
            restoreMissing,
            panelPro({ labelsAsked, junctionShown, restoreMissing }),
          ]);
    expect(answers).toEqual([
      [false, false, false, null],
      [false, false, true, 'restore'],
      [false, true, false, 'renames'],
      [false, true, true, 'renames'],
      [true, false, false, 'labels'],
      [true, false, true, 'labels'],
      [true, true, false, 'labels'],
      [true, true, true, 'labels'],
    ]);
  });
});
