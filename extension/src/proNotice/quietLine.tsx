/**
 * `ProNotice`: the quiet sentence — the default (D40). Where the edition leaves a feature out the place says its one
 * sentence, in its own element, and — where seam `Purchase` leads somewhere in this build — a small «Pro» link straight
 * to the plans after it (./ProLink.tsx; pro-entry, the owner: «чтобы везде были переходы»). No popover, no colour, no
 * nag. A place the list marks `absent` shows nothing (./ProNotice.tsx does not call this). It imports nothing of the
 * popover variant, so a build of this one carries none of its code or words (build check 20).
 */
import { LineWithLink } from './ProLink';
import type { ProNoticeVariant } from './notice';

export const quietLine: ProNoticeVariant = { id: 'quietLine', Notice: LineWithLink };
