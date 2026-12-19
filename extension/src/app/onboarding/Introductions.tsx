/**
 * Settings → About → Introductions: each onboarding (./entries.ts) in a row of its own, named after what it introduces,
 * with «Show the introduction again». It shows over the section it introduces — Projects or Terminal open first — or,
 * for the companion, over Settings.
 */
import { ONBOARDING_ENTRIES } from './entries';
import { ONBOARDING_TEXT } from './text';
import { Button } from '@workspace/ui/button';
import type { OnboardingEntry } from './entries';
import type { ReactElement } from 'react';

export const Introductions = ({
  entries = ONBOARDING_ENTRIES,
}: {
  entries?: readonly OnboardingEntry[];
}): ReactElement | null => {
  if (entries.length === 0) return null;
  const T = ONBOARDING_TEXT;
  return (
    <div data-setting="about-introductions">
      <h3 className="kit-settings-subtitle">{T.introductions}</h3>
      <p className="kit-settings-hint kit-settings-intro">{T.introductionsHint}</p>
      {entries.map(entry => (
        <div key={entry.id} className="kit-settings-row" data-introduction={entry.id}>
          <div className="kit-settings-text">
            <span className="kit-settings-label" id={`settings-introduction-${entry.id}`}>
              {entry.title()}
            </span>
          </div>
          <div className="kit-settings-controls">
            <Button
              variant="outline"
              size="sm"
              aria-describedby={`settings-introduction-${entry.id}`}
              onClick={() => entry.replay()}>
              {T.replay}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
};
