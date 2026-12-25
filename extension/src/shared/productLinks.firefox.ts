/**
 * The stores in Firefox (./productLinks.ts, extension/build/firefox.ts): one, addons.mozilla.org. The build's `store`
 * link is the add-on's page there (`CEB_LINK_STORE_FIREFOX`), absent until it is published: then nothing asks for a
 * review and Settings → About has no store line. An add-on's id is not in its page's address, as the Chrome stores'
 * is, and is the same however it was installed: a build that has the link is the published one.
 */
import { PRODUCT_LINKS } from './productLinks';
import type { InstalledStore, ProductLinks } from './productLinks';

export { EXTERNAL, extensionIdOf, PRODUCT_LINKS, siteHost } from './productLinks';
export type { InstalledStore, ProductLinks, StoreId } from './productLinks';

/** `chrome` is the store of the build's `store` link: here Mozilla's. */
export const STORE_NAMES = { chrome: 'Firefox Add-ons', edge: 'Microsoft Edge Add-ons' } as const;

export const installedStore = (
  runtimeId: string | undefined,
  links: ProductLinks = PRODUCT_LINKS,
): InstalledStore | undefined =>
  runtimeId && links.store
    ? { id: 'chrome', page: links.store, reviews: `${links.store.replace(/\/+$/, '')}/reviews/` }
    : undefined;
