/**
 * What the service worker does with the product's links (src/shared/productLinks.ts, an input of the build):
 *
 * - the page Chrome opens after the extension is removed — `runtime.setUninstallURL` with the link, the version that
 *   runs and the operating system, `?v=1.2.3&os=mac` ({@link uninstallAddress}). The site's form sends both along with
 *   the answers if the person sends them, and the site counts the page's views by system; nothing else of the person or
 *   of this installation. At every start of the worker, so the address of the version that runs is the one set. Without
 *   the link, no call;
 * - the mark of an update for the start page's line «Updated to {version} — what's new» (src/start/whatsNew.ts): when
 *   Chrome says the extension was updated (`onInstalled`, reason `update`), never after the first installation, an
 *   update of Chrome or a reload (an `update` from the same version). Without the link to what is new, no mark;
 * - the start of the count for the start page's one ask for a review (src/start/reviewAsk.ts): when Chrome says the
 *   extension was installed or updated, if the count has not started yet — so a person who had it before starts with
 *   the update that brings the ask, never back-dated. Only in the store the running extension came from (its id is the
 *   last part of a store link's path, `installedStore`): another build counts nothing.
 *
 * The listeners are added at the script's first run, so the event that woke the worker reaches them. No new permission:
 * none needs one.
 */
import { installedStore } from '@src/shared/productLinks';
import { startReviewAsk } from '@src/start/reviewAsk';
import { markUpdate } from '@src/start/whatsNew';
import type { ProductLinks } from '@src/shared/productLinks';
import type { WhatsNewArea } from '@src/start/whatsNew';

export interface ProductLinksWorkerApi {
  runtime: {
    /** A promise in MV3 Chrome, though @types/chrome says void: awaited either way. */
    setUninstallURL(url: string): Promise<void> | void;
    /** Chrome's own word for the system; it needs no permission. */
    getPlatformInfo(): Promise<{ os: string }>;
    getManifest(): { version: string };
    /** The running extension's id: which store it came from. */
    id: string;
    onInstalled: { addListener(listener: (details: { reason: string; previousVersion?: string }) => void): void };
  };
  area: WhatsNewArea;
  /** The clock of the review's count (ms since the epoch); Date.now when not given. */
  now?: () => number;
}

/** The systems the site's page after removal takes (its src/lib/systems.ts), in Chrome's own words. */
const SYSTEMS: ReadonlySet<string> = new Set(['mac', 'win', 'linux', 'cros']);

/**
 * The page after removal with the version that runs: the build's link (a plain https address, no query: the build
 * refuses one, build/productLinks.ts) with `v` added, and `os` when it is one of the systems the site knows,
 * `https://devtab.dev/uninstalled/?v=1.2.3&os=mac`.
 */
export const uninstallAddress = (link: string, version: string, os?: string): string => {
  const url = new URL(link);
  url.searchParams.set('v', version);
  if (os && SYSTEMS.has(os)) url.searchParams.set('os', os);
  return url.href;
};

/** Chrome's word for the system, or undefined when it does not say: the page is set without it then. */
const systemOf = async (runtime: ProductLinksWorkerApi['runtime']): Promise<string | undefined> => {
  try {
    return (await runtime.getPlatformInfo()).os;
  } catch {
    return undefined;
  }
};

export const startProductLinks = (
  api: ProductLinksWorkerApi,
  links: ProductLinks,
  warn: (what: string, error: unknown) => void,
): void => {
  const uninstall = links.uninstall;
  if (uninstall)
    systemOf(api.runtime)
      .then(os => api.runtime.setUninstallURL(uninstallAddress(uninstall, api.runtime.getManifest().version, os)))
      .catch(e => warn('set the uninstall page', e));
  if (links.release)
    api.runtime.onInstalled.addListener(({ reason, previousVersion }) => {
      const version = api.runtime.getManifest().version;
      // A reload — chrome.runtime.reload(), the restart for the companion's port (./companion/restart.ts), or ↻ on
      // chrome://extensions — is said as an update from the same version: nothing new to tell.
      if (reason !== 'update' || previousVersion === version) return;
      markUpdate(api.area, version).catch(e => warn('mark the update', e));
    });
  if (installedStore(api.runtime.id, links))
    api.runtime.onInstalled.addListener(({ reason }) => {
      if (reason !== 'install' && reason !== 'update') return;
      startReviewAsk(api.area, (api.now ?? Date.now)()).catch(e => warn('start the count for a review', e));
    });
};
