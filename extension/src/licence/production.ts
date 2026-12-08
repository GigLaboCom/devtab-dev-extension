/**
 * `LicenceConfig` of the store build. Until the licence server exists it has no address and trusts no root: the
 * service worker asks nobody, nothing can be activated, and the build's CSP stays `connect-src 'self'`. When the
 * server is there, its origin, the site's hosts, its plans page and the PRODUCTION ROOT public key(s) are written here
 * — and a development build (IS_DEV) still gets no origin: it never contacts the production server.
 *
 * `roots` is a placeholder (D85): the owner makes the production root offline (`script/licence-root init` in
 * devtab-dev-web; the ceremony — devtab-dev-docs/licence-keys-runbook.md) and pastes its PUBLIC entry here, the same as
 * contract/licence-v1/production-roots.json of the site. No token key is ever written here: the server's key list,
 * signed by that root, names them.
 */
import type { LicenceConfig } from './config';

export const production: LicenceConfig = {
  id: 'production',
  origin: undefined,
  roots: [],
  transport: () => fetch,
  payHosts: [],
  siteUrl: undefined,
  testCurrencies: [],
};
