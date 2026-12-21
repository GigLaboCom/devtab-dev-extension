/**
 * The popup page under the toolbar button (`ToolbarButton` = the menu, src/toolbar/menuButton.ts): the menu's items,
 * the product's links under it (./links.ts) and the theme. Kept small on purpose — no React, nothing of the main page, no wasm: it opens on every click.
 */
import './popup.css';
import { ALL_PROJECTS_REGISTRY_KEY, allProjectsItem, readAllProjects, tabToProjectItem } from './allProjects';
import { attentionItem } from './attention';
import { menuItems } from './items';
import { mountLinks } from './links';
import { mountLiveMenu } from './menu';
import { companionNotConnectedItem, readMenuReach } from './menuReach';
import { chromeOpenProjectDeps, openProjectFromMenu, openProjectIcons, openProjectItems } from './openProject';
import { menuRowsOf } from './projectFromOpenTabs';
import { mountProjectList } from './projectList';
import { chromeProjectOpenTabMenuDeps, projectOpenTabMenu } from './projectOpenTab';
import { projectsOnOpen } from './projectsOnOpen';
import { projectTabGroupMenu } from './projectTabGroup';
import { chromeProjectMarks } from '../projects/projectMarks';
import { chromeRecentProjects } from '../projects/recentProjects';
import { createDebug } from '@extension/logger';
import { startLanguage } from '@src/i18n/boot';
import { PRODUCT_LINKS } from '@src/shared/productLinks';
import { applyTheme, watchTheme } from '@src/shared/theme/store';
import { afterContentfulPaint } from '@src/start/tileSources';
import { pageOpener } from '@src/toolbar';
import type { AllProjectsProject } from './allProjects';
import type { MenuReach } from './menuReach';
import type { ProjectOpenTabMenu } from './projectOpenTab';
import type { ProjectTabGroupMenu } from './projectTabGroup';

const debug = createDebug('extension:popup');

// The menu is drawn in the page's language: picked first (the choice's copy, or chrome.storage on the first run), its
// words loaded, then the rows.
// Step 25: while terminals need attention, the menu starts with them (asked of the service worker meanwhile).
const waiting = attentionItem({ runtime: chrome.runtime }).catch(error => {
  debug.warn('ask how many terminals wait', error);
  return null;
});
// Saving the tab the menu was opened on to a project (project-add-open-tab §4.4): read meanwhile, only with activeTab
// held; only from «Save this tab to a project…» (popup-open-project). Its log hears its fixed phrases only — never an
// address, a title or an error.
const openTab = projectOpenTabMenu(chromeProjectOpenTabMenuDeps(what => debug.warn(what))).catch(
  (): ProjectOpenTabMenu => ({ items: [] }),
);
// A project's tab group (project-tab-group §4.7): what the menu can do with this tab, asked meanwhile. Its log hears a
// fixed phrase only — never the error, which may name a group or a tab.
const grouping = projectTabGroupMenu({ runtime: chrome.runtime, tabs: chrome.tabs }).catch((): ProjectTabGroupMenu => {
  debug.warn('read project tab groups');
  return { items: [] };
});
// Every project (popup-all-projects §5): the registry and the recent list, read meanwhile — the first are the menu's
// rows to open (popup-open-project), with their marks, and «All projects…» lists them all —, less the ones the worker's
// word on the connection leaves out (./menuReach.ts, projects-offline-hide). Never rejects.
const marks = chromeProjectMarks();
interface Shown {
  /** The projects the menu lists, in its order. */
  projects: AllProjectsProject[];
  reach: MenuReach;
  /** How many there are before any is left out. */
  every: number;
}
const readShown = async (): Promise<Shown> => {
  const [every, reach] = await Promise.all([
    readAllProjects({ area: chrome.storage.local, recent: chromeRecentProjects() }),
    readMenuReach({ local: chrome.storage.local, session: chrome.storage.session }, ALL_PROJECTS_REGISTRY_KEY),
  ]);
  return { projects: every.filter(p => !reach.hidden.has(p.id)), reach, every: every.length };
};
const rowsKey = (shown: Shown): string =>
  [...shown.projects.map(p => p.id + p.name), companionNotConnectedItem(shown.reach) ? '!' : ''].join('\n');
const firstShown = readShown();
const rowIcons = firstShown.then(shown => openProjectIcons(shown.projects, marks));
// None, or no word that the companion is connected (popup-projects-on-open, projects-offline-hide): the service worker
// asks the companion meanwhile, and what changed comes as rows when it comes — the menu is drawn as it is first. Never
// rejects.
const later = firstShown
  .then(async first => {
    if (first.every > 0 && first.reach.reach?.connected) return null;
    const again = await projectsOnOpen({ runtime: chrome.runtime, read: readShown });
    return again && rowsKey(again) !== rowsKey(first) ? again : null;
  })
  .then(async shown => (shown ? { shown, icons: await openProjectIcons(shown.projects, marks) } : null));
/** Opens a project as the menu does (popup-open-project §4.2); a fixed phrase to the log when Chrome refused. */
const open = async (project: string): Promise<void> => {
  if ((await openProjectFromMenu(project, chromeOpenProjectDeps())) === 'failed') debug.warn('open a project');
};
startLanguage({ area: chrome.storage.local, win: window, root: document.documentElement })
  .catch(error => debug.warn('pick the language', error))
  .then(() => Promise.all([waiting, grouping, openTab, firstShown, rowIcons]))
  .then(([first, groups, saving, projects, icons]) => {
    const menu = document.getElementById('menu')!;
    const row = document.getElementById('menu-row') as HTMLTemplateElement;
    const close = (): void => window.close();
    /**
     * The menu's rows with these projects: «New project…» after its own items, then the projects — «Companion not
     * connected» after them in place of the ones left out —, then this tab's.
     */
    const itemsOf = ({ projects: these, reach }: Shown, theirIcons: ReadonlyMap<string, string>) => {
      const rows = openProjectItems(these, theirIcons, open);
      const notConnected = companionNotConnectedItem(reach);
      const lists = {
        projects: these,
        rows: rows.length,
        open,
        ...(saving.saving && { saving: saving.saving }),
        ...(groups.picking && { picking: groups.picking }),
        marks,
        // The list in place of the menu; back, the focus returns to the item that showed it.
        show: (list: Parameters<typeof mountProjectList>[1], item: string) =>
          mountProjectList(
            { menu, frame: document.getElementById('menu-projects') as HTMLTemplateElement, row },
            list,
            menu.querySelector<HTMLElement>(`[data-item="${item}"]`),
            // A fixed phrase only: an error here could name a project or a tab (choosing never rejects anyway).
            { close, onError: () => debug.warn('choose a project') },
          ),
      };
      return menuRowsOf({
        first,
        items: menuItems,
        projects: notConnected ? [...rows, notConnected] : rows,
        all: allProjectsItem(lists),
        tab: tabToProjectItem(lists),
        saving: saving.items,
        groups: groups.items,
      });
    };
    const shown = mountLiveMenu({ list: menu, row }, itemsOf(projects, icons), {
      api: { runtime: chrome.runtime, tabs: chrome.tabs, windows: chrome.windows, opener: pageOpener },
      close,
      onError: error => debug.warn('open a menu item', error),
    });
    // What the worker's answer changed (./projectsOnOpen.ts): the projects it made, its word on the connection — the
    // rows drawn again.
    void later.then(found => found && shown.replace(itemsOf(found.shown, found.icons)));
    // «devtab.dev · GitHub» under the menu, in a build with those links (./links.ts).
    mountLinks(document, menu, PRODUCT_LINKS);
  });

// The menu's records, and what nobody caught here, wait in the session area for the Projects page (src/shared/diagnostics):
// a chunk of its own, asked for only once the rows are painted — asked for at once, it came before the menu's first
// paint and competed with it (as on the main page, src/app/main.tsx).
void afterContentfulPaint()
  .then(() =>
    // A click that closes the menu right after its first paint can close it while the chunk is on its way: the fetch
    // fails, and there is nothing left here to record.
    import('@src/shared/diagnostics/install').catch(() => null),
  )
  .then(m => {
    if (!m) return;
    // When the chunk arrived, for the e2e check of the menu (scripts/e2e-toolbar.mjs): after the first paint.
    globalThis.performance?.mark?.('diagnostics');
    m.installChromeDiagnostics('popup', window, window);
  });

// theme-boot.js painted the copy before the first paint; this follows the real choice and every change.
watchTheme({ area: chrome.storage.local, onChanged: chrome.storage.onChanged, win: window }, ({ theme }) =>
  applyTheme(document.documentElement, theme),
).catch(error => debug.warn('watch the theme', error));
