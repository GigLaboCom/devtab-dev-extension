/**
 * Seam `StandIn` — what the Projects section shows while no companion is connected: no permission, not installed,
 * not running, another API version, or before the first answer. Chosen at build time by the root ./index.ts:
 *
 *   withDemo  the demo's invented projects (./demo) under their «Example» notice (../app/projects/DemoNotice.tsx), so
 *             the section can be seen without a companion (`DEVTAB_VARIANT=projects:withDemo`,
 *             extension/vite.config.ts: development, the e2e checks, the promotion pictures)
 *   noDemo    the default — nothing: the page lists no project, says the connection's state in one sentence with the action that
 *             moves it forward, and keeps what needs no companion (scratch files). The build holds none of the demo:
 *             nothing imports it (checked by scripts/validate-build.sh)
 *
 * With a companion connected both are the same: the stand-in is not used.
 */
import type { ConnectionState, ProjectBackend } from './backend';
import type { ComponentType } from 'react';

/** What a stand-in's notice is told. */
export interface StandInNoticeProps {
  /** Whether what the page shows now is the demo's (false once the companion is connected). */
  demo: boolean;
  state: ConnectionState;
}

export interface StandIn {
  readonly id: string;
  /** A new backend for one page, shown while no companion is connected; absent: none — the page lists no project. */
  readonly backend?: () => ProjectBackend;
  /** What stands above that backend's projects on the section's home; absent: nothing. */
  readonly notice?: ComponentType<StandInNoticeProps>;
}
