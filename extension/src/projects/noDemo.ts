/**
 * `StandIn` (./standIn.ts): nothing stands in for the companion — the page lists no project until one is connected,
 * and the build holds none of the demo (./demo imports nothing here). Built without editing the root ./index.ts:
 * `DEVTAB_VARIANT=projects:noDemo` (`pnpm build:no-demo`, `pnpm dev:no-demo`; extension/vite.config.ts).
 */
import type { StandIn } from './standIn';

export const noDemo: StandIn = { id: 'noDemo' };
