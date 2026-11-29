/**
 * The composition root of the Projects section's stand-in — seam `StandIn` (./standIn.ts): what the section shows while
 * no companion is connected. Today the demo's invented projects under their «Example» notice (./withDemo.ts); the
 * other is nothing (./noDemo.ts: no project listed, the connection's state said, scratch files as always, and none of
 * the demo in the build). A build of it without editing this file: `pnpm build:no-demo` or `pnpm dev:no-demo`
 * (DEVTAB_VARIANT=projects:noDemo, extension/vite.config.ts). The section's root (./behaviors.ts) takes what this one
 * names. The release turns the demo off by this line (the companion's specification §13, the release step).
 */
export { withDemo as standIn } from './withDemo';
