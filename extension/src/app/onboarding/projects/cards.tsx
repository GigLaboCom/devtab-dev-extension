/**
 * The cards of the Projects introduction (onboarding-projects; the task's section B), as data for the one frame
 * (../OnboardingFrame.tsx). One thought a card, one real action in all of them, and nothing a card says that the page
 * does not do: each card is built from the facts of this page and this build, and a card or a line whose place is not
 * there is not drawn (cards.test.tsx holds every one to what it names).
 *
 *   what       a project is one piece of work: links, a tab group, folders — parts added and taken away (D99)
 *   examples   the stand-in's own card (the demo's, D100): its projects are invented, what is kept, its reset while
 *              its notice offers it — only in a build with one (src/projects/standIn.ts `introduction`)
 *   start      «New project…» from what is open (project-from-open-tabs), or by a name where the page makes projects
 *              without what is open; its button is the introduction's one real action: it leaves the introduction for
 *              the page «New project» — only where the section makes projects (the edition's `projectWithoutFolder`)
 *   companion  folders, files and git come with the companion: «Set up the companion» opens the companion's
 *              onboarding with the purpose `projects` over this one, which stays on this card and goes on from it
 *              when the companion's closes (nothing recorded meanwhile); once the companion is connected, «Add a
 *              folder…» instead
 *   places     where things are: the toolbar button's menu («New project…», the projects, «All projects…»; only with
 *              the menu, src/toolbar), «Project settings…» in a project's menu (only where the edition gives projects
 *              their own settings), and Settings → Projects & Companion, a path to it
 *
 * A place is named by the key the menu or the page names it with (POPUP_TEXT, TEXT, SETTINGS_TEXT, START_TEXT).
 */
import { PROJECTS_ONBOARDING_TEXT as T } from './text';
import { TEXT } from '../../projects/text';
import { go, routeHash } from '../../route';
import { SETTINGS_TEXT } from '../../settings/settingsText';
import { richText } from '../../start/richText';
import { OnboardingPath, useOnboardingControls } from '../OnboardingFrame';
import { ONBOARDING_TEXT } from '../text';
import { POPUP_TEXT } from '@src/popup/text';
import { START_TEXT } from '@src/start/text';
import { Button } from '@workspace/ui/button';
import type { OnboardingCard } from '../OnboardingFrame';
import type { StandInIntroduction } from '@src/projects/standIn';
import type { ReactElement, ReactNode } from 'react';

/** What the cards are made from: this page's and this build's facts. */
export interface ProjectsOnboardingFacts {
  /**
   * How «New project…» starts a project here: from what is open (`fromOpenTabs`), by a name only (`plain`), or not at
   * all (null — the edition does not make projects without a folder, or the page has no registry).
   */
  newProject: 'fromOpenTabs' | 'plain' | null;
  /** Whether the registry can be read now; when not, «New project…» says why and does nothing. */
  readable: boolean;
  /** Whether the companion stands behind the page now (connected, or winning its port back). */
  companion: boolean;
  /** The stand-in's card, and whether its notice offers its reset now; absent: a build without one. */
  standIn?: { introduction: StandInIntroduction; resetShown: boolean };
  /** Whether the toolbar button opens its menu (src/toolbar); without it there is no menu to name. */
  toolbarMenu: boolean;
  /** Whether a project's menu has «Project settings…» (the edition's `projectOwnSettings` and the page's store). */
  projectSettings: boolean;
}

export interface ProjectsOnboardingDeps {
  /** The companion's onboarding for the projects (`openCompanionOnboarding('projects')`). */
  setUpCompanion(): void;
  /** Where an address goes; the page's router by default (tests give their own). */
  go?: (hash: string) => void;
}

/** The page «New project», as the section's own button opens it. */
export const NEW_PROJECT_HASH = routeHash({ section: 'projects', newProject: true });
/** Settings → Projects & Companion. */
export const PROJECT_SETTINGS_HASH = routeHash({ section: 'settings', area: 'projects' });

/** A button that leaves the introduction and then does its work: the frame writes where it was left. */
const LeaveButton = ({
  onLeave,
  children,
  disabled,
  why,
  name,
}: {
  onLeave(): void;
  children: ReactNode;
  disabled?: boolean;
  /** Why it does nothing now (its title), while it does nothing. */
  why?: string;
  /** Its `data-onboarding-action`. */
  name: string;
}): ReactElement => {
  const controls = useOnboardingControls();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={disabled}
      title={disabled ? why : undefined}
      data-onboarding-action={name}
      onClick={() => {
        controls?.leave();
        onLeave();
      }}>
      {children}
    </Button>
  );
};

/** The cards in their order, each only where what it says is true here. */
export const projectsOnboardingCards = (
  facts: ProjectsOnboardingFacts,
  deps: ProjectsOnboardingDeps,
): OnboardingCard[] => {
  const goTo = deps.go ?? go;
  const cards: OnboardingCard[] = [{ id: 'what', title: T.what.title, body: <p>{T.what.body}</p> }];

  if (facts.standIn) {
    const { introduction, resetShown } = facts.standIn;
    cards.push({
      id: 'examples',
      title: introduction.title(),
      body: (
        <>
          <p>{introduction.body()}</p>
          {resetShown && <p data-onboarding-line="reset">{introduction.reset()}</p>}
        </>
      ),
    });
  }

  if (facts.newProject) {
    const name = TEXT.projectEntity.newProjectMenu;
    cards.push({
      id: 'start',
      title: T.start.title,
      body: <p>{facts.newProject === 'fromOpenTabs' ? T.start.body(name) : T.start.plain(name)}</p>,
      action: (
        <LeaveButton
          name="new-project"
          disabled={!facts.readable}
          why={TEXT.projectEntity.unreadable}
          onLeave={() => goTo(NEW_PROJECT_HASH)}>
          {name}
        </LeaveButton>
      ),
    });
  }

  cards.push({
    id: 'companion',
    title: T.companion.title,
    body: (
      <>
        <p>{T.companion.body}</p>
        {facts.companion && <p data-onboarding-line="connected">{T.companion.connected(TEXT.addProject)}</p>}
      </>
    ),
    ...(!facts.companion && {
      action: (
        // Not a way out: the companion's onboarding opens over this card, and the person comes back to it.
        <Button
          size="sm"
          variant="outline"
          data-onboarding-action="set-up-companion"
          data-companion-set-up=""
          onClick={deps.setUpCompanion}>
          {ONBOARDING_TEXT.companion.setUp}
        </Button>
      ),
    }),
  });

  const settingsPath = (
    <OnboardingPath to={PROJECT_SETTINGS_HASH} onGo={goTo}>
      {START_TEXT.places.settings.title} → {SETTINGS_TEXT.areas.projects}
    </OnboardingPath>
  );
  cards.push({
    id: 'places',
    title: T.places.title,
    body: (
      <>
        {facts.toolbarMenu && (
          <p data-onboarding-line="menu">{T.places.menu(POPUP_TEXT.projectFromOpenTabsNew, POPUP_TEXT.allProjects)}</p>
        )}
        {facts.projectSettings && <p data-onboarding-line="settings">{T.places.settings(TEXT.projectSettings.menu)}</p>}
        <p data-onboarding-line="defaults">{richText(T.places.defaults(), { path: settingsPath })}</p>
      </>
    ),
  });
  return cards;
};
