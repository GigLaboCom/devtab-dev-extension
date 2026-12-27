/**
 * The service worker's side of the companion: the extension's one Native Messaging port (./hub.ts), opened when the
 * worker starts if the person turned the companion on — granted `nativeMessaging`, which only the click «Connect the
 * companion» asks for (the companion's specification §8.3, Р3) and Settings gives back — and otherwise when a page
 * first asks for it after the grant. The open port keeps the worker alive (Chrome 105+); without one the worker may
 * sleep, and the next page that attaches starts it again. Granted while the worker runs, the port's function is not
 * there until the worker starts again: the extension restarts and opens its pages again (./restart.ts).
 *
 * At the worker's first run, so a page's port that woke it reaches its listener.
 */
import { createCompanionHub, COMPANION_PORT } from './hub';
import { chromeScratchLanguages } from './languages';
import { createExtensionRestart } from './restart';
import { canConnectNative, nativeLink, systemMayAsk } from '@src/projects/companion/link';
import { chromeCompanionInstall } from '@src/projects/companionInstall';
import { createConnection } from '@src/projects/connection';
import { chromeOpenFilesSettings } from '@src/projects/openFiles/settings';
import { pageBrowser } from '@src/projects/pageBrowser';
import { chromePermission } from '@src/projects/permission';
import { chromeProfileName } from '@src/projects/profileName';
import { APP_PAGE } from '@src/shared/pages';
import type { TabRegistry } from '../tabs/registry';
import type { CompanionHub, OpenPlacement } from './hub';
import type { OpenFilesSettingsStore } from '@src/projects/openFiles/settings';

export interface CompanionWorkerApi {
  runtime: Pick<typeof chrome.runtime, 'onConnect' | 'getURL' | 'getManifest' | 'reload'>;
  tabs: Pick<typeof chrome.tabs, 'create' | 'update' | 'query'>;
  windows: Pick<typeof chrome.windows, 'update' | 'create'>;
  storage: { local: chrome.storage.StorageArea; session?: chrome.storage.StorageArea };
}

/**
 * Where a file or a scratch the companion opens goes (D63): the setting «Open files and scratches in» (the same store
 * Settings and the Projects page write), the register's tab used last, and that tab and its window brought forward —
 * `tabs.update {active}` and `windows.update {focused}` need no permission.
 */
export const chromePlacement = (
  api: Pick<CompanionWorkerApi, 'tabs' | 'windows'>,
  tabs: Pick<TabRegistry, 'lastActive' | 'show'>,
  settings: OpenFilesSettingsStore = chromeOpenFilesSettings(),
): OpenPlacement => ({
  settings: () => settings.get(),
  lastActive: () => tabs.lastActive(),
  show: (tabId, hash) => tabs.show(tabId, hash),
  async bringForward(tabId, windowId) {
    try {
      await api.tabs.update(tabId, { active: true });
      await api.windows.update(windowId, { focused: true });
    } catch {
      // asked; the browser or the system said no (macOS lets only the active application hand activation over)
    }
  },
});

/** Opens a page of ours at `hash` and brings its window forward; a browser with no window gets a new one. */
const openPage =
  (api: CompanionWorkerApi) =>
  async (hash: string): Promise<void> => {
    const url = `${api.runtime.getURL(APP_PAGE)}${hash}`;
    try {
      const tab = await api.tabs.create({ url, active: true });
      await api.windows.update(tab.windowId, { focused: true });
    } catch {
      try {
        await api.windows.create({ url, focused: true });
      } catch {
        // Nothing opened: the companion keeps the opening for a while (`openFile.pending`), and a page claims it then.
      }
    }
  };

export const startCompanionWorker = (
  api: CompanionWorkerApi,
  tabs?: TabRegistry,
  warn?: (what: string, error: unknown) => void,
): CompanionHub => {
  const permission = chromePermission(canConnectNative);
  // Granted while this worker runs: Chrome gives `connectNative` only to a worker started after the grant, so the
  // extension starts again and opens its pages again (./restart.ts); the pages it wrote down come back at this start.
  const restart = createExtensionRestart({
    runtime: { reload: () => api.runtime.reload(), getURL: path => api.runtime.getURL(path) },
    tabs: {
      query: info => api.tabs.query(info),
      create: properties => api.tabs.create(properties),
      update: (tabId, properties) => api.tabs.update(tabId, properties),
    },
    windows: {
      create: properties => api.windows.create(properties) as Promise<chrome.windows.Window>,
      update: (windowId, properties) => api.windows.update(windowId, properties),
    },
    local: api.storage.local,
    ...(api.storage.session && { session: api.storage.session }),
    ...(tabs && { registry: tabs }),
    usable: canConnectNative,
    held: () => permission.contains(),
    ...(warn && { warn }),
  });
  void restart.reopen();
  const hub = createCompanionHub({
    connection: keepTrying =>
      createConnection({
        permission,
        openLink: nativeLink,
        systemMayAsk: systemMayAsk(),
        extension: api.runtime.getManifest().version,
        install: chromeCompanionInstall(),
        languages: chromeScratchLanguages(() => chrome.storage?.local ?? null),
        profileName: chromeProfileName(),
        browser: pageBrowser(),
        reload: () => restart.restart(),
        keepTrying,
      }),
    openTab: openPage(api),
    ...(tabs && { place: chromePlacement(api, tabs) }),
  });
  api.runtime.onConnect.addListener(port => {
    if (port.name === COMPANION_PORT) hub.attach(port);
  });
  // Turned on before: connect at once, so the companion sees this browser before any page is opened. Not turned on: the
  // connection settles at once on «no permission» without a port, so the toolbar menu hears that the companion is not
  // connected (../companionReach.ts).
  void hub.start();
  return hub;
};
