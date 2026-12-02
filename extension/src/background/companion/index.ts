/**
 * The service worker's side of the companion: the extension's one Native Messaging port (./hub.ts), opened when the
 * worker starts if the person turned the companion on — granted `nativeMessaging`, which only the click «Connect the
 * companion» asks for (the companion's specification §8.3, Р3) and Settings gives back — and otherwise when a page
 * first asks for it after the grant. The open port keeps the worker alive (Chrome 105+); without one the worker may
 * sleep, and the next page that attaches starts it again.
 *
 * At the worker's first run, so a page's port that woke it reaches its listener.
 */
import { createCompanionHub, COMPANION_PORT } from './hub';
import { chromeScratchLanguages } from './languages';
import { canConnectNative, nativeLink } from '@src/projects/companion/link';
import { chromeCompanionInstall } from '@src/projects/companionInstall';
import { createConnection } from '@src/projects/connection';
import { chromePermission } from '@src/projects/permission';
import { APP_PAGE } from '@src/shared/pages';
import type { CompanionHub } from './hub';

export interface CompanionWorkerApi {
  runtime: Pick<typeof chrome.runtime, 'onConnect' | 'getURL' | 'getManifest'>;
  tabs: Pick<typeof chrome.tabs, 'create'>;
  windows: Pick<typeof chrome.windows, 'update' | 'create'>;
}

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

export const startCompanionWorker = (api: CompanionWorkerApi): CompanionHub => {
  const permission = chromePermission(canConnectNative);
  const hub = createCompanionHub({
    connection: keepTrying =>
      createConnection({
        permission,
        openLink: nativeLink,
        extension: api.runtime.getManifest().version,
        install: chromeCompanionInstall(),
        languages: chromeScratchLanguages(() => chrome.storage?.local ?? null),
        keepTrying,
      }),
    openTab: openPage(api),
  });
  api.runtime.onConnect.addListener(port => {
    if (port.name === COMPANION_PORT) hub.attach(port);
  });
  // Turned on before: connect at once, so the companion sees this browser before any page is opened.
  void permission.contains().then(held => {
    if (held) void hub.start();
  });
  return hub;
};
