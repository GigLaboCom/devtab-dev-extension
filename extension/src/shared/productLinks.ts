/**
 * The product's links of this build — the site, the source on GitHub, where to report a problem, what is new in this
 * version, the store's page, the page after removal — from `virtual:product-links`: an input of the build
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
