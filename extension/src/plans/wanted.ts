/**
 * The person asked for the Pro plans somewhere else than the plans part's own button (pro-entry): a «Pro» entry of the
 * sidebar or the toolbar menu, a Pro notice's link — each leads to `#/pro/plans` (PLANS_HASH), and the Pro page
 * (app/sections/ProPage.tsx), reading `plans` in the address, says so here. The plans part takes the wish once and asks for
 * the list as if See plans had been pressed (pro-plans-and-payment §4.9: a click on a «Pro» entry is the person's
 * action). Nothing is kept: a reload asks nothing, as the page takes `plans` off the address at once (`#/pro`).
 */

/** The address every «Pro» entry leads to: the Pro page, asking for the plans (app/route.ts). */
export const PLANS_HASH = '#/pro/plans';
/** The Pro page's own address, what it shows once it has taken the wish. */
export const PRO_HASH = '#/pro';

let wanted = false;
const listeners = new Set<() => void>();

/** The Pro page saw the plans in the address: the plans part asks for the list once. */
export const wantPlans = (): void => {
  wanted = true;
  for (const listener of [...listeners]) listener();
};

/** Takes the wish (true once per `wantPlans`). */
export const takeWantedPlans = (): boolean => {
  const was = wanted;
  wanted = false;
  return was;
};

/** Called after each `wantPlans`; returns the undo. */
export const onPlansWanted = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
