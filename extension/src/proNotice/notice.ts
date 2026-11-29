/**
 * Seam `ProNotice` — how a page shows, where the edition in force leaves a feature out, that the feature is part of Pro
 * (docs/replaceable-behaviors.md). Chosen at build time by the composition root (./index.ts): the quiet sentence of
 * today (./quietLine.ts, the default — D40: Free does not scare or push), or the sentence with a small «Pro» button
 * that opens a popover with one action towards buying Pro (./popover.tsx). Which places exist and what each shows in
 * each variant is the one list (./features.ts); a place draws its notice through the one component (./ProNotice.tsx),
 * which resolves the sentence and hands it here. The action is seam `Purchase` (src/purchase), reached through the
 * notices' environment — a variant never knows where it leads.
 */
import type { Purchase } from '../purchase/purchase';
import type { ProFeatureId, ProNoticeVariantId } from './features';
import type { ReactNode } from 'react';

/** What a variant draws a place with: the place's sentence resolved, and what the list says it shows here. */
export interface NoticeProps {
  readonly feature: ProFeatureId;
  readonly place: string;
  /** The place's sentence ('' for a place without one: the place draws its own row, the notice stands beside it). */
  readonly line: string;
  /** `line` — the sentence alone; `notice` — the variant's notice (the quiet variant has only the sentence). */
  readonly shows: 'line' | 'notice';
  /** The way towards buying Pro in this build (`leads` false: nowhere — no action). */
  readonly purchase: Purchase;
}

export interface ProNoticeVariant {
  /** Its name in the list's `whenExcluded` (./features.ts). */
  readonly id: ProNoticeVariantId;
  /** Draws a place's notice; rendered by ./ProNotice.tsx alone, never by a place. */
  readonly Notice: (props: NoticeProps) => ReactNode;
}
