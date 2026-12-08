/** Modules only the licence variants of the build make (extension/vite.config.ts); without the variant they do not resolve. */
declare module 'virtual:licence-test-roots' {
  import type { PublicKeyEntry } from '@extension/licence';

  /** licenceTestRoots(): .state/licence-test/roots.json — the e2e build's test root (`kid` root-test-…). */
  const testRoots: readonly PublicKeyEntry[];
  export default testRoots;
}

declare module 'virtual:licence-mock-roots' {
  import type { PublicKeyEntry } from '@extension/licence';

  /** licenceMockRoots(): .state/mock-backend/roots.json — the development mock's root (`kid` root-mock-…). */
  const mockRoots: readonly PublicKeyEntry[];
  export default mockRoots;
}

declare module 'virtual:licence-server' {
  import type { PublicKeyEntry } from '@extension/licence';

  /** licenceServerModule(): the values of a real server's configuration (extension/build/licenceServers.ts). */
  export interface LicenceServerValues {
    readonly origin: string;
    readonly site: string;
    readonly payHosts: readonly string[];
    /** The root public keys that sign the server's key list. */
    readonly roots: readonly PublicKeyEntry[];
  }
  const server: LicenceServerValues;
  export default server;
}
