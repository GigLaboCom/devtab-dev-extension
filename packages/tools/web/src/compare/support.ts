/**
 * Why the review editor — the comparison's (compare.ts) and the scratches' (../scratches/scratches.ts) — cannot run in
 * this browser, or null when it can; asked before anything of it loads: a browser without it keeps the page's text and
 * its store button instead of a broken box. The question is the editor's own, the same the extension's editor page asks
 * (packages/review-wasm/lib/support.ts).
 */
export { editorSupport as compareSupport } from '@extension/review-wasm/support';
