/**
 * `LicenceConfig` of a build against a real licence server (`local`, later `staging`): everything but the id comes
 * from the build's values (extension/build/licenceServers.ts) — the API's origin, the site, the hosts a plan card may
 * link to (the site's first: the texts name it) and the root public keys that sign the API's key list (D85). The browser's fetch, real
 * currencies only, and the marks that keep such a build out of the store (scripts/validate-build.sh, Check 17).
 */
import type { LicenceConfig } from './config';
import type { LicenceServerValues } from 'virtual:licence-server';

export const serverConfig = (id: 'local' | 'staging', server: LicenceServerValues): LicenceConfig => ({
  id,
  origin: server.origin,
  roots: server.roots,
  transport: () => fetch,
  payHosts: server.payHosts,
  siteUrl: `${server.site}/pro/`,
  testCurrencies: [],
  marks: ['DEVTAB_LICENCE_TEST', 'DEVTAB_LICENCE_SERVER'],
});
