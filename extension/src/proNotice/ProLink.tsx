/**
 * The «Pro» link of a Pro notice (pro-entry; the owner: «чтобы везде были переходы»): after the place's sentence, a
 * small real button with the plan's word that calls seam `Purchase` with the feature and the place — today Settings →
 * Pro at the plans, whose list the press asks for (src/plans/wanted.ts). Only where the way leads somewhere in this
 * build (`purchase.leads`); elsewhere the sentence stays alone. Quiet: a link's look, no colour of its own, no popup.
 * Shared by both variants (./quietLine.tsx, ./popover.tsx); it carries no popover words.
 */
import { proPlansLink } from './features';
import type { NoticeProps } from './notice';
import type { ReactNode } from 'react';

export const ProLink = ({ feature, place, purchase }: Omit<NoticeProps, 'line' | 'shows'>): ReactNode =>
  purchase.leads ? (
    <button
      type="button"
      className="kit-pro-link"
      aria-label={`Pro: ${proPlansLink()}`}
      title={proPlansLink()}
      data-pro-link={feature}
      data-pro-place={place}
      onClick={() => purchase.toPurchase({ feature, place })}>
      Pro
    </button>
  ) : null;

/** The place's sentence, then the link (a place without a sentence: the link alone, beside its own row). */
export const LineWithLink = (props: NoticeProps): ReactNode =>
  props.purchase.leads ? (
    <>
      {props.line}
      {props.line && ' '}
      <ProLink feature={props.feature} place={props.place} purchase={props.purchase} />
    </>
  ) : (
    props.line
  );
