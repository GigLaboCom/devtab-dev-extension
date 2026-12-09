/**
 * DEVTAB_LICENCE_TEST, DEVTAB_LICENCE_SERVER — `LicenceConfig` for development against the REAL licence server on
 * this machine: the site's API (`script/api-dev` in devtab-dev-web) reached through its site's dev server
 * (http://127.0.0.1:4321/api, which proxies to the API, as the ingress does in production, D86) and the site
 * (http://127.0.0.1:4321); DEVTAB_VARIANT=edition:licensed,licence:local, `pnpm build:local-licence`. Never of a store
 * build. Addresses, pay hosts and the local TEST root that signs the API's key list are values of the build (extension/build/licenceServers.ts,
 * `virtual:licence-server`); a later `licence:staging` is the same line with its own entry there.
 */
import { serverConfig } from './server';
import server from 'virtual:licence-server';

export const local = serverConfig('local', server);
