/**
 * The main page — also the browser's New Tab page when the build overrides it (src/newTab), and the options page. On the
 * start route it is the start page alone (the field and the tiles, sections/StartPage.tsx), in the first chunk; every
 * other route is the shell (the side navigation, the theme picker and the current part, Shell.tsx), loaded on first use
 * so a new tab never waits for it — or, when the address asks for it (`?bare`: the options page in Chrome's dialog), the
 * part without the shell. The frame is @workspace/dna/ui.css (`kit-*`); the start page's seams come from
 * src/start/behaviors.ts.
 */
import { addressLeavingOptions, isBare, isNewTabLoad, routeHash, useRoute } from './route';
import { StartPage } from './sections/StartPage';
import { useHeldPermissions, useLateNewTabChoice, useRecordVisit, useStartState } from './useStart';
import { useTheme } from './useTheme';
import product from '../../product.json';
import { whenTextReady } from '@src/i18n/text';
import { isNewTabPage } from '@src/newTab/override';
import { showTabIcon, tabGroupProject, tabProject, titleText } from '@src/projects/tabProject';
import { optionalPermissionNames } from '@src/start/part';
import { START_TEXT } from '@src/start/text';
import { afterFirstPaint } from '@src/start/tileSources';
import { catalogueEntry } from '@src/tools/catalogue';
import { lazy, Suspense, useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import type { Route } from './route';
import type { PlansChoice } from './settings/PlansPart';
import type { PermissionsApi } from './useStart';
import type { ThemeDeps } from './useTheme';
import type { ProHost } from '@src/edition/proHost';
import type { HistoryHost } from '@src/history/behaviors';
import type { StartBehaviors } from '@src/start/behaviors';
import type { ReviewAsk } from '@src/start/reviewAsk';
import type { StartStoreDeps } from '@src/start/store';
import type { WhatsNewArea } from '@src/start/whatsNew';
import type { ReactElement } from 'react';

// A lazy part waits for its words in the page's language, so it never shows English first.
const Shell = lazy(() =>
  import('./Shell').then(async m => {
    await whenTextReady();
    return m;
  }),
);
const Bare = lazy(() =>
  import('./Shell').then(async m => {
    await whenTextReady();
    return { default: m.Bare };
  }),
);

let memoryHistory: Promise<HistoryHost> | undefined;
/** The default when the page is given no history: one in memory, nothing kept (a test, a host without storage). */
const inMemoryHistory = (): Promise<HistoryHost> =>
  (memoryHistory ??= Promise.all([import('@src/history/behaviors'), import('@src/tools/registry')]).then(([m, r]) =>
    m.memoryHistoryHost(r.TOOLS),
  ));

export interface AppDeps {
  theme: ThemeDeps;
  start: StartStoreDeps;
  permissions: PermissionsApi;
  behaviors: StartBehaviors;
  /** The tool history (src/history/behaviors.ts), loaded with the shell; absent: an in-memory one. */
  history?: () => Promise<HistoryHost>;
  /** The licence's state for the start page's «Pro» entry, in a build that follows a licence; absent: no entry. */
  pro?: () => Promise<ProHost>;
  /** The Pro plans for Settings → Pro (src/plans), loaded only when that block draws them; absent: no plans part. */
  plans?: () => Promise<PlansChoice>;
  /** The mark of an update and the version that runs, for the start page's line after an update; absent: no line. */
  news?: { area: WhatsNewArea; version: string };
  /**
   * The one ask for a review (src/start/reviewAsk.ts): every route counts the day as a day of use, after the first
   * paint; the start page shows the line when it is due. Absent: nothing counted, no line.
   */
  review?: ReviewAsk;
}

/**
 * The tab's title: Chrome's own wording on a new tab (the start page at the address a new tab opens, where a new tab is
 * ours), the part's name elsewhere — the start page opened by its address included. A project's tab (`project`: the
 * tab's project, src/projects/tabProject.ts) says the project first, then the file open in it, as text; so does the
 * start page in a project's tab group (`project`: its group's, project-tab-group), before what it says without one.
 */
export const titleOf = (route: Route, newTab: boolean, project?: { name: string } | null): string => {
  if (route.section === 'start') {
    const page = newTab ? START_TEXT.tab.newTab : START_TEXT.tab.title(START_TEXT.places.start, product.name);
    return project ? START_TEXT.tab.projectStart(titleText(project.name), page) : page;
  }
  if (project && route.section === 'projects' && route.project) {
    const name = titleText(project.name);
    const file = route.path?.split('/').at(-1);
    return file
      ? START_TEXT.tab.projectFile(name, titleText(file), product.name)
      : START_TEXT.tab.project(name, product.name);
  }
  const part =
    route.section === 'tools'
      ? (catalogueEntry(route.tool)?.title ?? START_TEXT.places.tools.title)
      : START_TEXT.places[route.section].title;
  return START_TEXT.tab.title(part, product.name);
};

export const App = ({ deps }: { deps: AppDeps }): ReactElement => {
  const route = useRoute();
  const hash = routeHash(route);
  const [pref, setPref] = useTheme(deps.theme);
  const start = useStartState(deps.start);
  const held = useHeldPermissions(deps.permissions, optionalPermissionNames(deps.behaviors.parts));
  useLateNewTabChoice(deps.start, deps.behaviors, start);
  // A project or a file in «Projects» is remembered as the section.
  useRecordVisit(deps.start, route.section === 'projects' ? routeHash({ section: 'projects' }) : hash, route);
  // The tab's project, only for the address that names it: the project of the address before never shows for a frame.
  // On the start route, the project of the tab group the tab stands in (project-tab-group), if any.
  const tab = useSyncExternalStore(tabProject.subscribe, tabProject.current);
  const grouped = useSyncExternalStore(tabGroupProject.subscribe, tabGroupProject.current);
  const project =
    route.section === 'start' ? grouped : tab && route.section === 'projects' && tab.id === route.project ? tab : null;
  // Before the first paint, so a tab opened on a route never shows the static "New Tab" of index.html.
  useLayoutEffect(() => {
    document.title = titleOf(route, isNewTabPage(deps.behaviors.newTab) && isNewTabLoad(window.location), project);
    const left = addressLeavingOptions(window.location, route);
    if (left) window.history.replaceState(window.history.state, '', left);
    // A former address of Settings' Pro tab (`#/settings/plan…`) shows the Pro page: its own address is written back.
    else if (route.section === 'pro' && window.location.hash !== hash)
      window.history.replaceState(window.history.state, '', hash);
  }, [route, hash, deps.behaviors.newTab, project]);
  // The tab's icon: the project's mark while it is a project's, the extension's once it was and is no more.
  const icon = project?.icon ?? null;
  useEffect(() => showTabIcon(document, icon), [icon]);
  // A day of use for the ask for a review: once a page, on whatever route it opened, after the first paint.
  const review = deps.review;
  useEffect(() => {
    if (!review) return;
    afterFirstPaint()
      .then(() => review.visit())
      .catch(() => undefined);
  }, [review]);

  if (route.section === 'start')
    return (
      <StartPage
        newTab={isNewTabPage(deps.behaviors.newTab)}
        state={start.state}
        held={held}
        parts={deps.behaviors.parts}
        code={deps.behaviors.code}
        keys={deps.start}
        {...(deps.pro && { pro: deps.pro })}
        {...(deps.news && { news: deps.news })}
        {...(deps.review && { review: deps.review })}
      />
    );
  const Frame = isBare(window.location.search) ? Bare : Shell;
  return (
    <Suspense fallback={null}>
      <Frame
        route={route}
        history={deps.history ?? inMemoryHistory}
        theme={{ pref, onChange: setPref }}
        settings={{
          state: start.state,
          held,
          parts: deps.behaviors.parts,
          store: deps.start,
          permissions: deps.permissions,
          newTab: deps.behaviors.newTab,
          ...(deps.plans && { plans: deps.plans }),
        }}
      />
    </Suspense>
  );
};
