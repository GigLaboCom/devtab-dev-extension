/**
 * The composition root of the Pro notices — seam `ProNotice` (./notice.ts): how a page says, where the edition in force
 * leaves a feature out, that it is part of Pro. Today the quiet sentence (./quietLine.ts — D40, the page as it was);
 * the other is the sentence with a «Pro» button and a popover whose action leads towards buying Pro (./popover.tsx,
 * the action itself is seam `Purchase`, src/purchase). A build of it without editing this file:
 * DEVTAB_VARIANT=proNotice:popover (with edition:fixedFree to see it at once; extension/vite.config.ts).
 */
export { quietLine as proNotice } from './quietLine';
