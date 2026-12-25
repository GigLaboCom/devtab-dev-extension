/**
 * The product's links in Firefox's background page (./productLinks.ts, extension/build/firefox.ts): the page after
 * removal is opened at its plain address. Chrome's gets the version and the system with it; an add-on for Firefox says
 * in its manifest what it sends out of the browser, a version and a system are such data («technical and interaction
 * data», asked for separately), and this one says it sends none.
 */
import { startProductLinks as start } from './productLinks';
import type { ProductLinksWorkerApi } from './productLinks';
import type { ProductLinks } from '@src/shared/productLinks';

export type { ProductLinksWorkerApi } from './productLinks';

export const uninstallAddress = (link: string): string => new URL(link).href;

export const startProductLinks = (
  api: ProductLinksWorkerApi,
  links: ProductLinks,
  warn: (what: string, error: unknown) => void,
): void => {
  const { uninstall, ...rest } = links;
  if (uninstall)
    Promise.resolve(uninstallAddress(uninstall))
      .then(address => api.runtime.setUninstallURL(address))
      .catch(e => warn('set the uninstall page', e));
  start(api, rest, warn);
};
