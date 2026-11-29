/**
 * `Purchase`: to Settings → Plan — today's way towards buying Pro. A build that follows a licence (edition source
 * `licensed`) has the Plan tab with the licence and the plans, so the action goes there; a build whose edition is fixed
 * (`fixedPro`, `fixedFree`) has no Plan tab, so it leads nowhere and no notice offers it. The request is not kept or
 * sent: the address is the only thing that happens.
 */
import type { Purchase, PurchaseEnvironment, PurchaseFactory } from './purchase';

/** Settings → Plan (app/settings/catalog.ts, area `plan`). */
const PLAN = '#/settings/plan';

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
