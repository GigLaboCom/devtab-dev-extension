/**
 * The limits of the scratches (./store.ts says what they bound), apart: plain numbers with no import, so a page that only
 * states them — the product site's scratches page, through the bundle's manifest (packages/tools/web, scratches.ts) —
 * takes nothing else.
 */

/** The most scratches kept: the companion's `maxScratches` on disk, so the copy holds every one of them. */
export const SCRATCH_MAX_COUNT = 200;
/** The longest text of one scratch kept, in UTF-16 units (what the editor and JavaScript count). */
export const SCRATCH_MAX_CHARS = 262_144;
