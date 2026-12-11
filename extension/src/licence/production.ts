/**
 * `LicenceConfig` of the store build: the licence server behind the site's own address (D86: the API answers under
 * `/api`), the site's plans page, and the site as the one host a plan card may link to. The build's CSP allows the
 * server's origin and the manifest lets the site's pages message the service worker (build/licenceOrigin.ts).
 *
 * `roots` are the production roots' PUBLIC keys (D85), the same as contract/licence-v1/production-roots.json of the
 * site; their private halves stay offline. No token key is ever written here: the server's key list, signed by a
 * root, names them.
 */
import type { LicenceConfig } from './config';

export const production: LicenceConfig = {
  id: 'production',
  origin: 'https://devtab.dev/api',
  roots: [
    {
      jwk: {
        crv: 'P-256',
        kty: 'EC',
        x: '4EN2giOpHGUCi1latDA6cbGiP7xGNCuAMFW3kPiAXa8',
        y: 'ZjM2RuIx4AxxkIr-zf9cVsG8Fdm2YL3WWmK9m2kIt1c',
      },
      kid: 'root-1',
    },
    {
      jwk: {
        crv: 'P-256',
        kty: 'EC',
        x: 'i_LwcgYgog0VvpqIw__lzUVPJ7dy9IYwoEaH_bZ4xl0',
        y: '_m7cmIt2jHeD5fWcHWgzRd3FWttDlXfykid0Zm2tYm8',
      },
      kid: 'root-2',
    },
  ],
  transport: () => fetch,
  payHosts: ['devtab.dev'],
  siteUrl: 'https://devtab.dev/pro/',
  testCurrencies: [],
};
