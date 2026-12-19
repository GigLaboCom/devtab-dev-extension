/**
 * The companion's onboarding (docs: tasks/onboarding.md, A). For now its first card only; the steps that follow the
 * connection's state come next.
 */
import { OnboardingFrame } from '../OnboardingFrame';
import { ONBOARDING_TEXT } from '../text';
import type { OnboardingCard } from '../OnboardingFrame';
import type { CompanionPurpose } from './open';
import type { ReactElement } from 'react';

export interface CompanionOnboardingProps {
  purpose: CompanionPurpose;
  /** After the outcome is written: the host stops drawing it. */
  onClose(): void;
}

export const CompanionOnboarding = ({ purpose, onClose }: CompanionOnboardingProps): ReactElement => {
  const T = ONBOARDING_TEXT.companion;
  const cards: OnboardingCard[] = [
    {
      id: 'what',
      title: T.what.title,
      body: (
        <>
          <p>{T.what.body}</p>
          <p className="kit-onboarding-note">{T.what.local}</p>
        </>
      ),
    },
  ];
  return (
    <div data-companion-purpose={purpose}>
      <OnboardingFrame id="companion" cards={cards} onFinish={onClose} onSkip={onClose} />
    </div>
  );
};

export default CompanionOnboarding;
