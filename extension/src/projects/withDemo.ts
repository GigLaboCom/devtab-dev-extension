/**
 * `StandIn` (./standIn.ts): the demo's invented projects (./demo) under their «Example» notice — the default of the root
 * ./index.ts.
 */
import { demoBackend } from './demo/backend';
import { DemoNotice } from '../app/projects/DemoNotice';
import type { StandIn } from './standIn';

export const withDemo: StandIn = { id: 'withDemo', backend: () => demoBackend(), notice: DemoNotice };
