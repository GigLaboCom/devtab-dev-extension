/**
 * `StandIn` (./standIn.ts): the demo's invented projects (./demo) under their «Example» notice. Built without editing the
 * root ./index.ts: `DEVTAB_VARIANT=projects:withDemo` (`pnpm build:demo`, `pnpm dev:demo`; extension/vite.config.ts).
 */
import { demoBackend } from './demo/backend';
import { DemoNotice } from '../app/projects/DemoNotice';
import type { StandIn } from './standIn';

export const withDemo: StandIn = { id: 'withDemo', backend: () => demoBackend(), notice: DemoNotice };
