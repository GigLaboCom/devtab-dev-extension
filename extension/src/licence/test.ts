/**
 * DEVTAB_LICENCE_TEST — `LicenceConfig` of the e2e build (DEVTAB_VARIANT=…,licence:test), never of a store build.
 * Its server is a script the test puts into chrome.storage.local (`licenceFakeServer`, src/background/licence/
 * scriptedFetch.ts): the browser's fetch is never called, its address is fake and stays out of the CSP. The one root it
 * trusts is the test root scripts/licence-test-key.mjs made in .state/licence-test/ — `virtual:licence-test-roots`
 * exists only in this variant (extension/vite.config.ts, licenceTestRoots()); the test signs the key list naming its
 * token key in Node, and no private half ever enters a build.
 */
import { EXAMPLE_SITE_ORIGIN } from './mockOrigin';
import { scriptedFetch } from '@src/background/licence/scriptedFetch';
import testRoots from 'virtual:licence-test-roots';
import type { LicenceConfig } from './config';

export const test: LicenceConfig = {
  id: 'test',
  origin: 'https://licence-fake.invalid',
  roots: testRoots,
  transport: ({ local }) => scriptedFetch(local),
  payHosts: ['web.example.invalid'],
  siteUrl: `${EXAMPLE_SITE_ORIGIN}/pro/`,
  testCurrencies: ['XTS'],
  marks: ['DEVTAB_LICENCE_TEST'],
};
