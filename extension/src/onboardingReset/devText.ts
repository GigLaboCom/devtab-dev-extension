/**
 * The words of the development panel (./OnboardingRecords.tsx), for whoever works on the onboardings: English only, in
 * no catalogue — no build people get shows them. scripts/validate-build.sh, Check 24, fails a build that holds one of
 * `DEV_PANEL_MARKERS` (scripts/onboarding-reset-config.mjs reads them). Plain ASCII, so a minified build keeps them byte
 * for byte.
 */
import { AUTO_SHOW_KEY } from '../onboarding/onRequest';
import type { OnboardingRecord } from '../app/onboarding/store';

const two = (n: number): string => String(n).padStart(2, '0');

/** A record's time, the computer's own, to the second: «2026-12-19 14:03:07». */
export const recordTime = (at: number): string => {
  const d = new Date(at);
  const day = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  return `${day} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
};

export const DEV_TEXT = {
  title: 'Onboarding records (development build)',
  // One literal each, not joined: an unminified (development) build would keep the pieces apart and Check 24 would miss
  // the sentence.
  hint: 'Only in development builds. Reset removes the record, so the next visit to the section shows the onboarding by itself; Show the introduction again keeps it.',
  noRecord: 'No record',
  /** How it ended, on which card, in which version and when. */
  record: (r: OnboardingRecord): string =>
    [
      r.outcome,
      `card ${r.card ?? '?'} (step ${r.step + 1})`,
      `version ${r.version || '?'}`,
      r.at ? recordTime(r.at) : 'no time',
    ].join(', '),
  /** A record of an onboarding Introductions does not list (an id no entry has). */
  unlisted: (id: string) => `${id} (not in Introductions)`,
  reset: 'Reset',
  all: 'Every onboarding',
  allHint: 'Removes the records of every onboarding at once, as in a fresh profile.',
  resetAll: 'Reset all',
  autoShow: `Stored switch ${AUTO_SHOW_KEY}`,
  /** `variant`: how this build shows first visits (seam `OnboardingAutoShow`, src/onboarding). */
  autoShowHint: (variant: string) =>
    `Only the onRequest variant reads it (the checks' builds, DEVTAB_VARIANT=onboarding:onRequest): on, a first visit shows the onboarding by itself. This build: ${variant}.`,
} as const;

/** The words only the panel shows (Check 24): whole sentences, so no other page says one by chance. */
export const DEV_PANEL_MARKERS: readonly string[] = [DEV_TEXT.title, DEV_TEXT.hint, DEV_TEXT.allHint];
