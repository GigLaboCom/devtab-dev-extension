/**
 * The composition root of the Projects section's stand-in — seam `StandIn` (./standIn.ts): what the section shows while
 * no companion is connected. Nothing (./noDemo.ts: no project listed, the connection's state said, scratch files as
 * always, and none of the demo in the build; D36, D48); the other is the demo's invented projects under their «Example»
 * notice (./withDemo.ts) — a build of it without editing this file: `pnpm build:demo` or `pnpm dev:demo`
 * (DEVTAB_VARIANT=projects:withDemo, extension/vite.config.ts), which the e2e checks use (scripts/e2e-check.mjs). The
 * section's root (./behaviors.ts) takes what this one names.
 */
export { noDemo as standIn } from './noDemo';
