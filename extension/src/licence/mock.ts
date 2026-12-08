/**
 * DEVTAB_LICENCE_TEST, DEVTAB_MOCK_BACKEND — `LicenceConfig` for development against the mock licence server
 * (`pnpm mock:backend`, scripts/mock-backend; DEVTAB_VARIANT=edition:licensed,licence:mock), never of a store build.
 * The worker talks to the mock on the loopback address with the browser's fetch; the build's CSP allows that one
 * address (manifest.config.ts). The root it trusts is the one the mock generated into .state/mock-backend/roots.json —
 * `virtual:licence-mock-roots` exists only in this variant (extension/vite.config.ts, licenceMockRoots()); the mock's
 * two token keys come from its `GET /v1/keys`, signed by that root.
 */
import { EXAMPLE_SITE_ORIGIN, MOCK_ORIGIN } from './mockOrigin';
import mockRoots from 'virtual:licence-mock-roots';
import type { LicenceConfig } from './config';

export const mock: LicenceConfig = {
  id: 'mock',
  origin: MOCK_ORIGIN,
  roots: mockRoots,
  transport: () => fetch,
  payHosts: ['web.example.invalid'],
  siteUrl: `${EXAMPLE_SITE_ORIGIN}/pro/`,
  testCurrencies: ['XTS'],
  marks: ['DEVTAB_LICENCE_TEST', 'DEVTAB_MOCK_BACKEND'],
};
