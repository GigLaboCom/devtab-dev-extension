/**
 * The product's links of this build — the site, the source on GitHub, where to report a problem, what is new in this
 * version, the stores' pages, the page after removal — from `virtual:product-links`: an input of the build
 * (extension/build/productLinks.ts), never an address in the code. A link the build lacks is absent, and every item
 * that would show it is hidden; a group left with no item is hidden too. Each link opens in a new tab, as it is.
 *
 * The pages take the links as a prop or an argument defaulting to these, so a test gives its own (the tests' stand-in
 * of the module is in vitest.config.ts).
 */
import built from 'virtual:product-links';
import type { ProductLinks } from 'virtual:product-links';

export type { ProductLinks } from 'virtual:product-links';

export const PRODUCT_LINKS: ProductLinks = built;

/** What an `<a>` of a product link carries: a new tab, without the page that opened it. */
export const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** The site's host as a person reads it (`devtab.dev`), or undefined without the link. */
export const siteHost = (links: ProductLinks = PRODUCT_LINKS): string | undefined =>
  links.site ? new URL(links.site).host : undefined;

/** The stores the same package is published in. Their names are never translated. */
export const STORE_NAMES = { chrome: 'Chrome Web Store', edge: 'Microsoft Edge Add-ons' } as const;

export type StoreId = keyof typeof STORE_NAMES;

/** The store the running extension came from, and its pages. */
export interface InstalledStore {
  id: StoreId;
  /** The extension's page in the store (Settings → About). */
  page: string;
  /** Where a review is written: the Chrome Web Store's `/reviews` page; Edge has none of its own, so its page. */
  reviews: string;
}

/** The extension's id a store link names: the last part of its path. */
export const extensionIdOf = (link: string): string | undefined =>
  new URL(link).pathname.split('/').filter(Boolean).at(-1);

/**
 * The store the running extension came from: the one whose link names its id (`chrome.runtime.id`), as the same zip
 * is published in both and each store gives it an id of its own. Undefined for an unpacked, development or check build
 * (another id), and in a build without the stores' links.
 */
export const installedStore = (
  runtimeId: string | undefined,
  links: ProductLinks = PRODUCT_LINKS,
): InstalledStore | undefined => {
  if (!runtimeId) return undefined;
  if (links.store && extensionIdOf(links.store) === runtimeId)
    return { id: 'chrome', page: links.store, reviews: `${links.store.replace(/\/+$/, '')}/reviews` };
  if (links.storeEdge && extensionIdOf(links.storeEdge) === runtimeId)
    return { id: 'edge', page: links.storeEdge, reviews: links.storeEdge };
  return undefined;
};
