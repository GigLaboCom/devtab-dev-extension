/**
 * Where the companion's onboarding is drawn: over whatever section the main page shows, mounted once by the shell
 * (../Shell.tsx, the shell and the bare frame). Its code is a chunk of its own, loaded the first time it opens
 * (./companion/open.ts asks), so the shell does not carry it.
 */
import { closeCompanionOnboarding, companionOnboarding, onCompanionOnboarding } from './companion/open';
import { whenTextReady } from '@src/i18n/text';
import { lazy, Suspense, useSyncExternalStore } from 'react';
import type { ReactElement } from 'react';

const CompanionOnboarding = lazy(() =>
  import('./companion/CompanionOnboarding').then(async m => {
    await whenTextReady();
    return m;
  }),
);

export const OnboardingHost = (): ReactElement | null => {
  const open = useSyncExternalStore(onCompanionOnboarding, companionOnboarding);
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <CompanionOnboarding key={open.at} purpose={open.purpose} onClose={closeCompanionOnboarding} />
    </Suspense>
  );
};
