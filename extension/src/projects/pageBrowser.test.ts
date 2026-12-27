/** Which browser the page runs in (./pageBrowser.ts), as Chromium's brands and Firefox's user agent say it. */
import { BROWSER_NAMES, browserOf, knownBrowsers } from './pageBrowser';
import { describe, expect, it } from 'vitest';
import type { PageBrowser } from './pageBrowser';

const brands = (...names: string[]) => ({ userAgentData: { brands: names.map(brand => ({ brand })) } });

describe('the browser a page runs in', () => {
  it('a Chromium browser by its own brand, not by the engine’s beside it; one without a brand of its own is Chromium', () => {
    const cases: [string[], PageBrowser][] = [
      [['Not;A=Brand', 'Chromium', 'Google Chrome'], 'chrome'],
      [['Chromium', 'Microsoft Edge', 'Not?A_Brand'], 'edge'],
      [['Brave', 'Chromium', 'Not.A/Brand'], 'brave'],
      [['Vivaldi', 'Chromium'], 'vivaldi'],
      [['Opera', 'Chromium'], 'opera'],
      [['Opera GX', 'Chromium'], 'opera'],
      [['Chromium', 'Not)A;Brand'], 'chromium'],
    ];
    for (const [names, browser] of cases) expect(browserOf(brands(...names)), names.join()).toBe(browser);
  });

  it('Firefox names no brands: by its user agent', () => {
    const userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0';
    expect(browserOf({ userAgent })).toBe('firefox');
  });

  it('neither says one: not known', () => {
    expect(browserOf({})).toBeNull();
    expect(browserOf({ ...brands(), userAgent: 'Mozilla/5.0 Safari/605.1.15' })).toBeNull();
  });

  it('a list of the companion’s: the words known here, each once; a later companion’s is passed over', () => {
    expect(knownBrowsers(['chrome', 'arc', 'firefox', 'chrome', 7, 'toString'])).toEqual(['chrome', 'firefox']);
    for (const said of [undefined, null, 'chrome', {}]) expect(knownBrowsers(said)).toEqual([]);
    expect(knownBrowsers(Object.keys(BROWSER_NAMES))).toHaveLength(7);
  });
});
