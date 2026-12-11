/**
 * `StandIn` (./standIn.ts): nothing stands in for the companion — the page lists no project until one is connected,
 * and the build holds none of the demo (./demo imports nothing here). The default of the root ./index.ts.
 */
import type { StandIn } from './standIn';

export const noDemo: StandIn = { id: 'noDemo' };
