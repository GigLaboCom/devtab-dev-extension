/**
 * What the onboardings of a page share: the store their outcomes go to (./store.ts), the seam that says whether a
 * first visit shows one by itself (src/onboarding) and where a card's Copy writes. The page's own by default; a test or another host gives its own
 * through `OnboardingProvider`.
 */
import { pageOnboardingStore } from './store';
import { autoShow as builtAutoShow } from '@src/onboarding';
import { createContext, createElement, useContext } from 'react';
import type { OnboardingStore } from './store';
import type { OnboardingAutoShow } from '@src/onboarding/autoShow';
import type { ReactElement, ReactNode } from 'react';

export interface OnboardingEnvironment {
  store: OnboardingStore;
  autoShow: OnboardingAutoShow;
  /** Where a card's Copy writes; the page's clipboard (`navigator.clipboard`) when absent. */
  copy?: (text: string) => Promise<void>;
}

const Environment = createContext<Partial<OnboardingEnvironment>>({});

export const OnboardingProvider = ({
  value,
  children,
}: {
  value: Partial<OnboardingEnvironment>;
  children: ReactNode;
}): ReactElement => createElement(Environment.Provider, { value }, children);

/** The store and the seam in force: the provider's, else the page's store and the build's root. */
export const useOnboardingEnvironment = (): OnboardingEnvironment => {
  const given = useContext(Environment);
  return {
    store: given.store ?? pageOnboardingStore(),
    autoShow: given.autoShow ?? builtAutoShow,
    ...(given.copy && { copy: given.copy }),
  };
};
