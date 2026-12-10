export interface LicenceEntry {
  readonly integrity: string;
  readonly licence: string;
  readonly use?: readonly string[];
  readonly texts: readonly string[];
}
export interface LicencePart {
  readonly fingerprint: string;
  readonly packages: Readonly<Record<string, LicenceEntry>>;
}
export interface LicenceLock {
  readonly npm: LicencePart;
  readonly rust: LicencePart;
}
export declare const NPM_NOTICES: string;
export declare const RUST_NOTICES: string;
export declare const readLock: () => LicenceLock;
export declare const renderNotices: (part: 'npm' | 'rust', lock: LicenceLock, keys?: readonly string[]) => string;
