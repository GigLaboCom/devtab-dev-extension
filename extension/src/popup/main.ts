/**
 * The popup page under the toolbar button (`ToolbarButton` = the menu, src/toolbar/menuButton.ts): the menu's items
 * and the theme. Kept small on purpose — no React, nothing of the main page, no wasm: it opens on every click.
 */
import './popup.css';
import { ALL_PROJECTS_ITEM, allProjectsItem, readAllProjects } from './allProjects';
import { attentionItem } from './attention';
import { menuItems } from './items';
import { mountMenu } from './menu';
import { menuRowsOf } from './projectFromOpenTabs';
import { mountProjectList } from './projectList';
import { chromeProjectOpenTabMenuDeps, projectOpenTabMenu } from './projectOpenTab';
import { projectTabGroupMenu } from './projectTabGroup';
import { chromeProjectMarks } from '../projects/projectMarks';
import { chromeRecentProjects } from '../projects/recentProjects';
import { createDebug } from '@extension/logger';
import { startLanguage } from '@src/i18n/boot';
import { applyTheme, watchTheme } from '@src/shared/theme/store';
import { afterContentfulPaint } from '@src/start/tileSources';
import { pageOpener } from '@src/toolbar';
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
// held; its rows go last. Its log hears its fixed phrases only — never an address, a title or an error.
const openTab = projectOpenTabMenu(chromeProjectOpenTabMenuDeps(what => debug.warn(what))).catch(
  (): ProjectOpenTabMenu => ({ items: [] }),
);
// A project's tab group (project-tab-group §4.7): what the menu offers on this tab, asked meanwhile; at the menu's end.
// Its items wait for the seam above (`alsoAdd`: their words are read when they are drawn). Its log hears a fixed phrase
// only — never the error, which may name a group or a tab.
const grouping = openTab
  .then(({ alsoAdd }) =>
    projectTabGroupMenu({ runtime: chrome.runtime, tabs: chrome.tabs, ...(alsoAdd && { alsoAdd }) }),
  )
  .catch((): ProjectTabGroupMenu => {
    debug.warn('read project tab groups');
    return { items: [] };
  });
// Every project (popup-all-projects §5): the registry and the recent list, read meanwhile — «All projects…» goes last
// when one of them has no row of what the menu does on this tab. Never rejects.
const everyProject = readAllProjects({ area: chrome.storage.local, recent: chromeRecentProjects() });
startLanguage({ area: chrome.storage.local, win: window, root: document.documentElement })
  .catch(error => debug.warn('pick the language', error))
  .then(() => Promise.all([waiting, grouping, openTab, everyProject]))
  .then(([first, groups, saving, projects]) => {
    const menu = document.getElementById('menu')!;
    const row = document.getElementById('menu-row') as HTMLTemplateElement;
    const close = (): void => window.close();
    const all = allProjectsItem({
      projects,
      ...(saving.saving && { saving: saving.saving, savingRows: saving.projects ?? [] }),
      ...(groups.picking && { picking: groups.picking }),
      marks: chromeProjectMarks(),
      // The list in place of the menu; back, the focus returns to «All projects…».
      show: list =>
        mountProjectList(
          { menu, frame: document.getElementById('menu-projects') as HTMLTemplateElement, row },
          list,
          menu.querySelector<HTMLElement>(`[data-item="${ALL_PROJECTS_ITEM}"]`),
          // A fixed phrase only: an error here could name a project or a tab (choosing never rejects anyway).
          { close, onError: () => debug.warn('choose a project') },
        ),
    });
    mountMenu(
      { list: menu, row },
      // «New project…» (project-from-open-tabs) after the menu's own items, before the ones about this tab.
      menuRowsOf({ first, items: menuItems, groups: groups.items, saving: saving.items, all }),
      {
        api: { runtime: chrome.runtime, tabs: chrome.tabs, windows: chrome.windows, opener: pageOpener },
        close,
        onError: error => debug.warn('open a menu item', error),
      },
    );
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
