/**
 * The onboardings Settings → About can show again (./Introductions.tsx): every `./<id>/entry.ts`, found by itself — a
 * new onboarding is a new folder with its entry, and edits no list. An entry is data and one function: it imports
 * nothing of its onboarding's cards (Settings carries the entries, not the onboardings).
 *
 *   export const entry: OnboardingEntry = {
 *     id: 'projects',
 *     order: 2,
 *     title: () => START_TEXT.places.projects.title,   // the place's name, as the sidebar says it
 *     replay: () => { requestOnboarding('projects'); go(routeHash({ section: 'projects' })); },
 *   };
 */

export interface OnboardingEntry {
  /** The onboarding's id (its record's key). */
  id: string;
  /** Its place in the list. */
  order: number;
  /** What it introduces, in the page's language: the place's name as the sidebar or the menu says it. */
  title(): string;
  /** Shows it again where it belongs — over the section it introduces, which opens if it is not the one shown. */
  replay(): void;
}

const found = import.meta.glob<OnboardingEntry>('./*/entry.ts', { eager: true, import: 'entry' });

/** Every onboarding's entry, in order. */
export const ONBOARDING_ENTRIES: readonly OnboardingEntry[] = Object.values(found).sort(
  (a, b) => a.order - b.order || a.id.localeCompare(b.id),
);
