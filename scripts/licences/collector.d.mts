import type { LicenceLock } from './notices.mjs';

export interface CollectedNotices {
  readonly lock: LicenceLock;
  readonly textOf: (hash: string) => string;
  /** What stops: the policy, or crates that must be read when cargo cannot list them. */
  readonly problems: string[];
  /** Told, not refused: another licence or text of a package the lock has, an exception nothing needs. */
  readonly warnings: readonly string[];
  readonly notes: readonly string[];
  /** Whether licences/ was written. */
  readonly wrote: boolean;
}
export declare const collectNotices: (options: {
  readonly npm: readonly string[];
  readonly cargo?: boolean;
  readonly force?: boolean;
  readonly write?: boolean;
}) => CollectedNotices;
