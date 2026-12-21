/**
 * Seam `StandIn` — what the Projects section shows while no companion is connected: no permission, not installed,
 * not running, another API version, or before the first answer. Chosen at build time by the root ./index.ts:
 *
 *   withDemo  the demo's invented projects (./demo) under their «Example» notice (../app/projects/DemoNotice.tsx), with
 *             their card in the section's introduction (onboarding-projects), so
 *             the section can be seen without a companion (`DEVTAB_VARIANT=projects:withDemo`,
 *             extension/vite.config.ts: development, the e2e checks, the promotion pictures)
 *   noDemo    the default — nothing: the page lists no project, says the connection's state in one sentence with the action that
 *             moves it forward, and keeps what needs no companion (scratch files). The build holds none of the demo:
 *             nothing imports it (checked by scripts/validate-build.sh)
 *
 * The stand-in's projects are projects like any (demo-projects, D100): in the registry by their ids, with their marks,
 * links, memory and tab groups kept as every project's. Only their folders are the stand-in's (`folders`): it shows them
 * while no companion is connected; with one connected their projects stay, by their parts.
 */
import type { ConnectionState, ProjectBackend } from './backend';
import type { ComponentType } from 'react';

/** What a stand-in's notice is told. */
export interface StandInNoticeProps {
  /** Whether what the page shows now is the demo's (false once the companion is connected). */
  demo: boolean;
  state: ConnectionState;
  /**
   * «Reset the examples» (demo-projects §4.9): the stand-in's projects and their records go and the page starts again;
   * false — a write was refused, nothing reloads. Absent: not offered.
   */
  onReset?: () => Promise<boolean>;
}

/** The folders a stand-in shows, and its words for them while the companion is connected and it gives way. */
export interface StandInFolders {
  /** Whether this folder is one of the stand-in's (its projects'): it lists it, never the companion. */
  has(folder: string): boolean;
  /**
   * All of them: the toolbar menu reads them from a record the Projects page writes (projects-offline-hide), so it never
   * leaves out a stand-in's project while the companion is not connected, and names none of the stand-in.
   */
  readonly ids: readonly string[];
  /** The list's group of their projects while the companion is connected. */
  group(): string;
  /** Their second line in the list and the switcher then. */
  line(): string;
  /** Said on such a project's page then, where its folder's parts would be. */
  note(): string;
}

/**
 * The stand-in's card in the Projects introduction (onboarding-projects): what its projects are, in its words, so that
 * the introduction tells the truth about them and a build without the stand-in carries none of it.
 */
export interface StandInIntroduction {
  title(): string;
  body(): string;
  /** Said while its notice offers its reset, with that button's name as the notice says it. */
  reset(): string;
}

export interface StandIn {
  readonly id: string;
  /** A new backend for one page, shown while no companion is connected; absent: none — the page lists no project. */
  readonly backend?: () => ProjectBackend;
  /** What stands above that backend's projects on the section's home; absent: nothing. */
  readonly notice?: ComponentType<StandInNoticeProps>;
  /** The folders that backend shows (demo-projects, D100); absent: none — every folder is the companion's. */
  readonly folders?: StandInFolders;
  /** Its card in the section's introduction; absent: none. */
  readonly introduction?: StandInIntroduction;
}
