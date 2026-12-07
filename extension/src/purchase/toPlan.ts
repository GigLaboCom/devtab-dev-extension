/**
 * `Purchase`: to the Pro page — today's way towards buying Pro. A build that follows a licence (edition source
 * `licensed`) has the Pro page with the plans and the licence, so the action goes there; a build whose edition is fixed
 * (`fixedPro`, `fixedFree`) has no Pro page, so it leads nowhere and no notice offers it. The request is not kept or
 * sent: the address is the only thing that happens.
 */
import { PLANS_HASH } from '../plans/wanted';
import type { Purchase, PurchaseEnvironment, PurchaseFactory } from './purchase';

/** The Pro page asking for the plans (app/route.ts `#/pro/plans`): the plans part asks for the list at once. */
const PLAN = PLANS_HASH;

export const toPlan: PurchaseFactory = Object.assign(
  ({ source, navigate }: PurchaseEnvironment): Purchase => {
    const leads = source.id === 'licensed';
    return {
      id: 'toPlan',
      leads,
      toPurchase: () => {
        if (!leads) return 'nowhere';
        navigate(PLAN);
        return 'went';
      },
    };
  },
  { id: 'toPlan' as const },
);
