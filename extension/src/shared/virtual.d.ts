/** The product's links of the build (extension/vite.config.ts, productLinksModule(); extension/build/productLinks.ts). */
declare module 'virtual:product-links' {
  /** Each link the build has, an https address checked by the build; a link it lacks is absent. */
  export interface ProductLinks {
    readonly site?: string;
    readonly source?: string;
    readonly sourceCompanion?: string;
    readonly sourceSite?: string;
    readonly issues?: string;
    /** What is new in this version: its version already in the address. */
    readonly release?: string;
    /** The extension's page in the Chrome Web Store; its id is the last part of the path. */
    readonly store?: string;
    /** The same extension's page in Microsoft Edge Add-ons; its id is the last part of the path. */
    readonly storeEdge?: string;
    readonly uninstall?: string;
    /** The companion's install script, for `curl -fsSL <it> | sh` (src/shared/companionInstall.tsx). */
    readonly installScript?: string;
  }
  const links: ProductLinks;
  export default links;
}
