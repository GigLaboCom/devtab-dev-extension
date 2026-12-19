/**
 * When the Projects introduction shows (onboarding-projects): by itself at the first visit to the places a person looks
 * around in — once, while it never ended, as the build's seam says —, never by itself elsewhere, again on request (the
 * section's «Show the introduction again», Settings → About's entry); «Set up the companion» on its card opens the
 * companion's onboarding for the projects over it, and the person comes back to the same card, the focus on the button.
 */
import { entry } from './entry';
import { PROJECTS_ONBOARDING } from './id';
import { useProjectsOnboarding } from './useProjectsOnboarding';
import { companionOnboarding, closeCompanionOnboarding } from '../companion/open';
import { OnboardingProvider } from '../context';
import { ONBOARDING_ENTRIES } from '../entries';
import { OnboardingHost } from '../OnboardingHost';
import { memoryOnboardingStore } from '../store';
import { START_TEXT } from '@src/start/text';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { OnboardingStore } from '../store';
import type { ProjectsOnboardingFacts } from './cards';
import type { OnboardingAutoShow } from '@src/onboarding/autoShow';

const FACTS: ProjectsOnboardingFacts = {
  newProject: 'fromOpenTabs',
  readable: true,
  companion: false,
  toolbarMenu: true,
  projectSettings: true,
};
const always: OnboardingAutoShow = { id: 'always', firstVisit: () => Promise.resolve(true) };
const never: OnboardingAutoShow = { id: 'never', firstVisit: () => Promise.resolve(false) };

const Page = ({ here }: { here: boolean }) => {
  const onboarding = useProjectsOnboarding(FACTS, here);
  return (
    <>
      <button type="button" onClick={onboarding.replay}>
        again
      </button>
      {onboarding.frame}
    </>
  );
};

const mount = (here: boolean, store: OnboardingStore = memoryOnboardingStore(), autoShow = always) =>
  render(
    <OnboardingProvider value={{ store, autoShow }}>
      <Page here={here} />
    </OnboardingProvider>,
  );
const dialog = () => document.querySelector(`[role="dialog"][data-onboarding="${PROJECTS_ONBOARDING}"]`);

afterEach(() => {
  cleanup();
  closeCompanionOnboarding();
  window.location.hash = '';
});

describe('the first visit', () => {
  it('shows it by itself on the home or a project’s page, on its first card', async () => {
    mount(true);
    await settle(() => expect(dialog()?.getAttribute('data-card')).toBe('what'));
    expect(dialog()!.querySelectorAll('.kit-onboarding-card')).toHaveLength(4);
  });

  it('not by itself on a page the person came to with something to do', async () => {
    mount(false);
    await idle(5);
    expect(dialog()).toBeNull();
  });

  it('not by itself in a build that shows it only on request', async () => {
    mount(true, memoryOnboardingStore(), never);
    await idle(5);
    expect(dialog()).toBeNull();
  });

  it('once: not again after it ended; written when it ends', async () => {
    const store = memoryOnboardingStore();
    mount(true, store);
    await settle(() => expect(dialog()).not.toBeNull());
    fireEvent.keyDown(dialog()!, { key: 'Escape' });
    await settle(() => expect(dialog()).toBeNull());
    expect((await store.read()).projects).toMatchObject({ outcome: 'skipped', step: 0, card: 'what' });
    cleanup();
    mount(true, store);
    await idle(5);
    expect(dialog()).toBeNull();
  });
});

describe('again', () => {
  it('«Show the introduction again» shows it whatever the record says', async () => {
    const store = memoryOnboardingStore({
      projects: { outcome: 'finished', step: 3, card: 'places', version: '1.0.0', at: 1 },
    });
    mount(false, store);
    await idle(5);
    expect(dialog()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'again' }));
    await settle(() => expect(dialog()?.getAttribute('data-card')).toBe('what'));
  });

  it('Settings → About: its entry, second after the companion’s, named as the sidebar names the section', async () => {
    expect(entry).toMatchObject({ id: PROJECTS_ONBOARDING, order: 2 });
    expect(entry.title()).toBe(START_TEXT.places.projects.title);
    expect(ONBOARDING_ENTRIES.map(e => e.id).indexOf('projects')).toBeGreaterThan(
      ONBOARDING_ENTRIES.map(e => e.id).indexOf('companion'),
    );
    const store = memoryOnboardingStore({
      projects: { outcome: 'skipped', step: 1, card: 'start', version: '1.0.0', at: 1 },
    });
    act(() => entry.replay());
    expect(window.location.hash).toBe('#/projects');
    // Asked for before the section was there: the section shows it as it opens.
    mount(false, store, never);
    await settle(() => expect(dialog()?.getAttribute('data-card')).toBe('what'));
  });
});

describe('the hand-off', () => {
  it('«Set up the companion» on its card opens the companion’s onboarding for the projects over it', async () => {
    const store = memoryOnboardingStore();
    mount(true, store);
    await settle(() => expect(dialog()).not.toBeNull());
    for (let i = 0; i < 4 && dialog()!.getAttribute('data-card') !== 'companion'; i++)
      fireEvent.click(dialog()!.querySelector('[data-onboarding-button="next"]')!);
    fireEvent.click(dialog()!.querySelector('[data-onboarding-action="set-up-companion"]')!);
    expect(companionOnboarding()?.purpose).toBe('projects');
    await idle(5);
    // It stays where the person left it, to go on from there; nothing is written until it really ends.
    expect(dialog()?.getAttribute('data-card')).toBe('companion');
    expect((await store.read()).projects).toBeUndefined();
  });

  it('closing the companion’s onboarding comes back to the same card, the focus on «Set up the companion»', async () => {
    const store = memoryOnboardingStore();
    render(
      <OnboardingProvider value={{ store, autoShow: always }}>
        <Page here />
        <OnboardingHost />
      </OnboardingProvider>,
    );
    await settle(() => expect(dialog()).not.toBeNull());
    for (let i = 0; i < 4 && dialog()!.getAttribute('data-card') !== 'companion'; i++)
      fireEvent.click(dialog()!.querySelector('[data-onboarding-button="next"]')!);
    const button = dialog()!.querySelector<HTMLButtonElement>('[data-companion-set-up]')!;
    button.focus();
    fireEvent.click(button);
    const companion = () => document.querySelector('[role="dialog"][data-onboarding="companion"]');
    await settle(() => expect(companion()).not.toBeNull());
    fireEvent.keyDown(companion()!, { key: 'Escape' });
    await settle(() => expect(companion()).toBeNull());
    expect(dialog()?.getAttribute('data-card')).toBe('companion');
    await settle(() => expect(document.activeElement).toBe(dialog()!.querySelector('[data-companion-set-up]')));
    expect((await store.read()).projects).toBeUndefined();
    // The companion's onboarding wrote its own outcome (finished or skipped, by how many cards it has now).
    expect((await store.read()).companion).toBeDefined();
  });
});
