/**
 * The Projects introduction's cards (onboarding-projects): three to five, in their order, each only where what it
 * says is true here — and every place a card names is the place the product has, by the words the product names it
 * with (the toolbar menu's items, a project's menu, «Add a folder…», Settings → Projects & Companion, the demo's
 * «Reset the examples»). The actions leave the introduction the way the frame records it and do their work: «New
 * project…» opens the page «New project», the path Settings; «Set up the companion» opens the companion's onboarding
 * over the introduction, which stays on its card.
 */
import { NEW_PROJECT_HASH, PROJECT_SETTINGS_HASH, projectsOnboardingCards } from './cards';
import { PROJECTS_ONBOARDING } from './id';
import { PROJECTS_ONBOARDING_TEXT as T } from './text';
import { setLocale } from '../../../i18n/text';
import { DemoNotice } from '../../projects/DemoNotice';
import { DEMO_TEXT } from '../../projects/demoText';
import { TEXT } from '../../projects/text';
import { parseRoute } from '../../route';
import { SETTINGS_AREAS, SETTINGS_BLOCKS } from '../../settings/catalog';
import { SETTINGS_TEXT } from '../../settings/settingsText';
import { OnboardingProvider } from '../context';
import { OnboardingFrame } from '../OnboardingFrame';
import { memoryOnboardingStore } from '../store';
import { ONBOARDING_TEXT } from '../text';
import { ALL_PROJECTS_ITEM, allProjectsItem } from '@src/popup/allProjects';
import { POPUP_OPEN_PROJECT_ROWS } from '@src/popup/openProject';
import { projectFromOpenTabsItem } from '@src/popup/projectFromOpenTabs';
import { POPUP_TEXT } from '@src/popup/text';
import { demoIntroduction } from '@src/projects/withDemo';
import { START_TEXT } from '@src/start/text';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OnboardingStore } from '../store';
import type { ProjectsOnboardingFacts } from './cards';
import type { AllProjectsMenuDeps } from '@src/popup/allProjects';

const FACTS: ProjectsOnboardingFacts = {
  newProject: 'fromOpenTabs',
  readable: true,
  companion: false,
  toolbarMenu: true,
  projectSettings: true,
};
const DEMO: ProjectsOnboardingFacts = { ...FACTS, standIn: { introduction: demoIntroduction, resetShown: true } };
const NO_DEPS = { setUpCompanion: () => undefined, go: () => undefined };
const ids = (facts: ProjectsOnboardingFacts): string[] => projectsOnboardingCards(facts, NO_DEPS).map(c => c.id);

/** The frame with the cards, over a store of its own; `go` and `setUpCompanion` recorded. */
const show = (facts: ProjectsOnboardingFacts, store: OnboardingStore = memoryOnboardingStore()) => {
  const go = vi.fn();
  const setUpCompanion = vi.fn();
  render(
    <OnboardingProvider value={{ store }}>
      <OnboardingFrame id={PROJECTS_ONBOARDING} cards={projectsOnboardingCards(facts, { go, setUpCompanion })} />
    </OnboardingProvider>,
  );
  const dialog = () => screen.getByRole('dialog');
  const card = () => dialog().getAttribute('data-card');
  const next = () => fireEvent.click(dialog().querySelector('[data-onboarding-button="next"]')!);
  const reach = (id: string) => {
    for (let i = 0; i < 5 && card() !== id; i++) next();
    expect(card()).toBe(id);
  };
  const current = () => dialog().querySelector<HTMLElement>('[data-current]')!;
  return { go, setUpCompanion, store, dialog, card, reach, current };
};

afterEach(async () => {
  cleanup();
  await setLocale('en');
});

describe('which cards, in which order', () => {
  it('four in a build without the demo: what a project is, «New project…», the companion, where things are', () => {
    expect(ids(FACTS)).toEqual(['what', 'start', 'companion', 'places']);
  });

  it('five with the demo: its own card second', () => {
    expect(ids(DEMO)).toEqual(['what', 'examples', 'start', 'companion', 'places']);
  });

  it('three where the section makes no project without a folder: no «New project…» card', () => {
    expect(ids({ ...FACTS, newProject: null })).toEqual(['what', 'companion', 'places']);
  });

  it('never fewer than three nor more than five', () => {
    for (const newProject of ['fromOpenTabs', 'plain', null] as const)
      for (const standIn of [undefined, DEMO.standIn])
        for (const companion of [false, true]) {
          const n = ids({ ...FACTS, newProject, companion, ...(standIn && { standIn }) }).length;
          expect(n).toBeGreaterThanOrEqual(3);
          expect(n).toBeLessThanOrEqual(5);
        }
  });
});

describe('every place a card names is there, by its own words', () => {
  it('«New project…»: the section’s own words; its address is the page «New project»', () => {
    const { reach, current } = show(FACTS);
    reach('start');
    expect(current().textContent).toContain(`“${TEXT.projectEntity.newProjectMenu}”`);
    const button = current().querySelector('[data-onboarding-action="new-project"]')!;
    expect(button.textContent).toBe(TEXT.projectEntity.newProjectMenu);
    expect(parseRoute(NEW_PROJECT_HASH)).toMatchObject({ section: 'projects', newProject: true });
  });

  it('from what is open, or by a name only where the page «New project» takes nothing open', () => {
    const { reach, current } = show({ ...FACTS, newProject: 'plain' });
    reach('start');
    expect(current().textContent).toContain(T.start.plain(TEXT.projectEntity.newProjectMenu));
  });

  it('the toolbar menu’s «New project…» and «All projects…», by the menu’s words; the second when there are many', () => {
    const { reach, current } = show(FACTS);
    reach('places');
    const line = current().querySelector('[data-onboarding-line="menu"]')!.textContent!;
    expect(line).toBe(T.places.menu(POPUP_TEXT.projectFromOpenTabsNew, POPUP_TEXT.allProjects));
    expect(projectFromOpenTabsItem().title).toBe(POPUP_TEXT.projectFromOpenTabsNew);
    const projects = Array.from({ length: POPUP_OPEN_PROJECT_ROWS + 1 }, (_, i) => ({ id: `e_${i}`, name: `P${i}` }));
    const deps = { projects, rows: POPUP_OPEN_PROJECT_ROWS } as unknown as AllProjectsMenuDeps;
    const item = allProjectsItem(deps);
    expect(item?.id).toBe(ALL_PROJECTS_ITEM);
    expect(item?.title).toBe(POPUP_TEXT.allProjects);
    expect(allProjectsItem({ ...deps, projects: projects.slice(1) })).toBeNull();
  });

  it('without the toolbar’s menu (a build whose button opens a new tab) no line names it', () => {
    const { reach, current } = show({ ...FACTS, toolbarMenu: false });
    reach('places');
    expect(current().querySelector('[data-onboarding-line="menu"]')).toBeNull();
  });

  it('«Project settings…» by the project menu’s words, only where a project has that menu', () => {
    const { reach, current } = show(FACTS);
    reach('places');
    expect(current().querySelector('[data-onboarding-line="settings"]')!.textContent).toBe(
      T.places.settings(TEXT.projectSettings.menu),
    );
    cleanup();
    const other = show({ ...FACTS, projectSettings: false });
    other.reach('places');
    expect(other.current().querySelector('[data-onboarding-line="settings"]')).toBeNull();
  });

  it('Settings → Projects & Companion: the tab’s words and address, a tab that has the projects’ defaults', () => {
    const { reach, current } = show(FACTS);
    reach('places');
    const path = current().querySelector<HTMLAnchorElement>('[data-onboarding-path]')!;
    expect(path.textContent).toBe(`${START_TEXT.places.settings.title} → ${SETTINGS_TEXT.areas.projects}`);
    expect(path.getAttribute('href')).toBe(PROJECT_SETTINGS_HASH);
    expect(parseRoute(PROJECT_SETTINGS_HASH)).toMatchObject({ section: 'settings', area: 'projects' });
    expect(SETTINGS_AREAS).toContain('projects');
    expect(SETTINGS_BLOCKS.some(b => b.id === 'project-defaults' && b.area === 'projects')).toBe(true);
  });

  it('the companion connected: «Add a folder…» by the list’s words, and no «Set up the companion»', () => {
    const { reach, current } = show({ ...FACTS, companion: true });
    reach('companion');
    expect(current().querySelector('[data-onboarding-line="connected"]')!.textContent).toBe(
      T.companion.connected(TEXT.addProject),
    );
    expect(current().querySelector('[data-onboarding-action]')).toBeNull();
  });

  it('the demo’s card names «Reset the examples» as its notice’s button says it, only while the notice offers it', () => {
    const { reach, current } = show(DEMO);
    reach('examples');
    expect(current().textContent).toContain(DEMO_TEXT.introduction.body);
    expect(current().querySelector('[data-onboarding-line="reset"]')!.textContent).toContain(`“${DEMO_TEXT.reset}”`);
    cleanup();
    render(<DemoNotice demo state="no-permission" onReset={() => Promise.resolve(true)} />);
    expect(document.querySelector('[data-reset-examples]')!.textContent).toBe(DEMO_TEXT.reset);
    cleanup();
    const away = show({ ...DEMO, standIn: { introduction: demoIntroduction, resetShown: false } });
    away.reach('examples');
    expect(away.current().querySelector('[data-onboarding-line="reset"]')).toBeNull();
  });
});

describe('the actions leave it the way the frame records, then do their work', () => {
  it('«New project…» goes to the page «New project»: skipped on its card', async () => {
    const store = memoryOnboardingStore();
    const { reach, current, go } = show(FACTS, store);
    reach('start');
    fireEvent.click(current().querySelector('[data-onboarding-action="new-project"]')!);
    expect(go).toHaveBeenCalledWith(NEW_PROJECT_HASH);
    await settle(async () =>
      expect((await store.read()).projects).toMatchObject({ outcome: 'skipped', card: 'start' }),
    );
  });

  it('«New project…» does nothing while the registry cannot be read, and says why', () => {
    const { reach, current, go } = show({ ...FACTS, readable: false });
    reach('start');
    const button = current().querySelector<HTMLButtonElement>('[data-onboarding-action="new-project"]')!;
    expect(button.disabled).toBe(true);
    expect(button.title).toBe(TEXT.projectEntity.unreadable);
    fireEvent.click(button);
    expect(go).not.toHaveBeenCalled();
  });

  it('«Set up the companion» opens the companion’s onboarding and stays on its card: nothing recorded', async () => {
    const store = memoryOnboardingStore();
    const { reach, current, card, setUpCompanion } = show(FACTS, store);
    reach('companion');
    const button = current().querySelector('[data-onboarding-action="set-up-companion"]')!;
    expect(button.textContent).toBe(ONBOARDING_TEXT.companion.setUp);
    expect(button.hasAttribute('data-companion-set-up')).toBe(true);
    fireEvent.click(button);
    expect(setUpCompanion).toHaveBeenCalledTimes(1);
    await idle(5);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(card()).toBe('companion');
    expect((await store.read()).projects).toBeUndefined();
  });

  it('the path goes to Settings: finished, it is the last card', async () => {
    const store = memoryOnboardingStore();
    const { reach, current, go } = show(FACTS, store);
    reach('places');
    fireEvent.click(current().querySelector('[data-onboarding-path]')!, { button: 0 });
    expect(go).toHaveBeenCalledWith(PROJECT_SETTINGS_HASH);
    await settle(async () =>
      expect((await store.read()).projects).toMatchObject({ outcome: 'finished', card: 'places', step: 3 }),
    );
  });
});

describe('in another language', () => {
  it('Russian: its own words, the places by the keys the menu says them with', async () => {
    await act(() => setLocale('ru'));
    const { dialog, reach, current } = show(DEMO);
    expect(dialog().querySelector('[data-current] [data-onboarding-title]')!.textContent).toBe(
      'Проект — это одна работа',
    );
    reach('start');
    expect(current().textContent).toContain(`«${TEXT.projectEntity.newProjectMenu}»`);
    reach('places');
    expect(current().textContent).toContain(`${START_TEXT.places.settings.title} → ${SETTINGS_TEXT.areas.projects}`);
    expect(START_TEXT.places.settings.title).toBe('Настройки');
  });
});
