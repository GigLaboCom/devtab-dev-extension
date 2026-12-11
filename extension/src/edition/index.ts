/**
 * The composition root of the edition: the one place that says which edition is in force — seam `EditionSource`
 * (./source.ts). The licence decides (./licensed.ts): Pro while a signed licence is in force, else the free version.
 * Two fixed sources choose at build time instead — Pro (./fixedPro.ts) and the free version (./fixedFree.ts). The host (src/history/behaviors.ts) turns the source's state
 * into an `Edition` (./inForce.ts) — what stands behind the tools' saved parameters (seam `ParameterStorage`, D23), the
 * tool history (D25) and automatic copying (D24), each edition naming its own (./pro.ts, ./free.ts) — and follows it.
 * A build of a fixed one needs no edit here: DEVTAB_VARIANT=edition:fixedPro, or edition:fixedFree
 * (extension/vite.config.ts).
 */
export { licensed as editionSource } from './licensed';
