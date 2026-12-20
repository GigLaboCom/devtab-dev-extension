/**
 * What the service worker does with the product's links (src/shared/productLinks.ts, an input of the build):
 *
 * - the page Chrome opens after the extension is removed — `runtime.setUninstallURL` with the link and the version that
 *   runs, `?v=1.2.3` ({@link uninstallAddress}), which the site's form sends along with the answers if the person
 *   sends them; nothing of the person or of this installation. At every start of the worker, so the address of the
 *   version that runs is the one set. Without the link, no call;
 * - the mark of an update for the start page's line «Updated to {version} — what's new» (src/start/whatsNew.ts): when
 *   Chrome says the extension was updated (`onInstalled`, reason `update`), never after the first installation, an
 *   update of Chrome or a reload (an `update` from the same version). Without the link to what is new, no mark.
 *
 * The listener is added at the script's first run, so the event that woke the worker reaches it. No new permission:
 * both need none.
 */
import { markUpdate } from '@src/start/whatsNew';
import type { ProductLinks } from '@src/shared/productLinks';
import type { WhatsNewArea } from '@src/start/whatsNew';

export interface ProductLinksWorkerApi {
  runtime: {
    /** A promise in MV3 Chrome, though @types/chrome says void: awaited either way. */
    setUninstallURL(url: string): Promise<void> | void;
    getManifest(): { version: string };
    onInstalled: { addListener(listener: (details: { reason: string; previousVersion?: string }) => void): void };
  };
  area: WhatsNewArea;
}

/**
 * The page after removal with the version that runs: the build's link (a plain https address, no query: the build
 * refuses one, build/productLinks.ts) with `v` added, `https://devtab.dev/uninstalled/?v=1.2.3`.
 */
export const uninstallAddress = (link: string, version: string): string => {
  const url = new URL(link);
  url.searchParams.set('v', version);
  return url.href;
};

export const startProductLinks = (
  api: ProductLinksWorkerApi,
  links: ProductLinks,
  warn: (what: string, error: unknown) => void,
): void => {
  const uninstall = links.uninstall;
  if (uninstall)
    Promise.resolve()
      .then(() => api.runtime.setUninstallURL(uninstallAddress(uninstall, api.runtime.getManifest().version)))
      .catch(e => warn('set the uninstall page', e));
  if (links.release)
    api.runtime.onInstalled.addListener(({ reason, previousVersion }) => {
      const version = api.runtime.getManifest().version;
      // A reload — chrome.runtime.reload(), the restart for the companion's port (./companion/restart.ts), or ↻ on
      // chrome://extensions — is said as an update from the same version: nothing new to tell.
      if (reason !== 'update' || previousVersion === version) return;
      markUpdate(api.area, version).catch(e => warn('mark the update', e));
    });
};
