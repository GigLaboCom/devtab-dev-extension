/**
 * `ProNotice`: the quiet sentence — the default, and the page as it was before the seam (D40). Where the edition leaves
 * a feature out the place says its one sentence, in its own element, and nothing else: no button, no popover, no
 * action. A place the list marks `absent` shows nothing (./ProNotice.tsx does not call this). It imports nothing of the
 * popover variant, so a build of this one carries none of its code or words (build check 20).
 */
import type { NoticeProps, ProNoticeVariant } from './notice';

const QuietLine = ({ line }: NoticeProps): string => line;

export const quietLine: ProNoticeVariant = { id: 'quietLine', Notice: QuietLine };
