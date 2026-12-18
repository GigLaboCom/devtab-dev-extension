/**
 * The words of the toolbar menu (items.ts) and of the menu's first item as the build reaches the start page
 * (src/newTab: "New tab" or "Start page"). A small area of its own, `popup`: the popup page opens on every click and
 * carries nothing of the main page — the sections' names are written here again (items.test.ts holds them to the
 * sections' own).
 *
 * The words are the catalogue `popup` (src/i18n/locales/<code>/popup.json, English the source). Only relative imports,
 * and nothing that touches the page at import: manifest.config.ts and the scripts load src/newTab, and with it this
 * module, outside the app.
 */
import en from '../i18n/locales/en/popup.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';

const area = defineArea('popup', en, code => import(`../i18n/locales/${code}/popup.json`));

// Step 25: «Terminals waiting: {count}» (./attention.ts); a project's tab group's items (./projectTabGroup.ts); saving
// the tab the menu was opened on (./projectOpenTab.ts); «New project…» (./projectFromOpenTabs.ts); «All projects…»,
// «Save this tab to a project…» and their list (./allProjects.ts, ./projectList.ts). A project to open is its name
// (./openProject.ts).
export const POPUP_TEXT = textOf(area, {
  terminalsWaiting: (m: Message, count: number) => m({ count }),
  projectTabGroupAdd: (m: Message, project: string) => m({ project }),
  projectTabGroupRemove: (m: Message, project: string) => m({ project }),
  projectOpenTabSave: (m: Message, project: string) => m({ project }),
  projectOpenTabAddAndSave: (m: Message, project: string) => m({ project }),
  projectOpenTabSaved: (m: Message, project: string) => m({ project }),
  projectOpenTabFull: (m: Message, project: string, max: number) => m({ project, max }),
});
