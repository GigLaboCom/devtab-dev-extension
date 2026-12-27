/**
 * Which browser this page runs in, in the companion's words (`PageBrowser`, the contract's `profile.setBrowser`): the
 * brands Chromium names in `navigator.userAgentData`, Firefox by its user agent; null when neither says one. A Chromium
 * browser without a brand of its own there is `chromium`. Only a word for people: it tells one browser profile of the
 * companion from another (./profiles.ts); nothing the page does depends on it.
 *
 * The companion's list of browsers is read by the same words (`knownBrowsers`): one of a later companion is passed over.
 */
import type { PageBrowser } from './api/types.gen';

export type { PageBrowser } from './api/types.gen';

/** The browsers by the names people know them by: names, never translated. */
export const BROWSER_NAMES: Readonly<Record<PageBrowser, string>> = {
  chrome: 'Chrome',
  edge: 'Edge',
  brave: 'Brave',
  vivaldi: 'Vivaldi',
  opera: 'Opera',
  chromium: 'Chromium',
  firefox: 'Firefox',
};

/** The words of a list that are browsers this page knows, each once. */
export const knownBrowsers = (said: unknown): PageBrowser[] =>
  Array.isArray(said)
    ? [...new Set(said)].filter(
        (word): word is PageBrowser => typeof word === 'string' && Object.hasOwn(BROWSER_NAMES, word),
      )
    : [];

/** What of `navigator` says the browser. */
export interface BrowserSigns {
  userAgentData?: { brands?: readonly { brand: string }[] } | undefined;
  userAgent?: string;
}

/** The brands, the browser's own before the engine's, which every Chromium browser names too. */
const BRANDS: readonly (readonly [string, PageBrowser])[] = [
  ['Microsoft Edge', 'edge'],
  ['Brave', 'brave'],
  ['Vivaldi', 'vivaldi'],
  ['Opera', 'opera'],
  ['Google Chrome', 'chrome'],
  ['Chromium', 'chromium'],
];

export const browserOf = (signs: BrowserSigns): PageBrowser | null => {
  const brands = signs.userAgentData?.brands?.map(b => b.brand) ?? [];
  for (const [brand, browser] of BRANDS) if (brands.some(b => b.startsWith(brand))) return browser;
  return /\bFirefox\/\d/.test(signs.userAgent ?? '') ? 'firefox' : null;
};

export const pageBrowser = (): PageBrowser | null =>
  typeof navigator === 'undefined' ? null : browserOf(navigator as BrowserSigns);
