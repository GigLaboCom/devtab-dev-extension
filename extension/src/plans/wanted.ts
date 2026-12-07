/**
 * The person asked for the Pro plans somewhere else than the plans part's own button (pro-entry): a «Pro» entry of the
 * sidebar or the toolbar menu, a Pro notice's link, the palette — each leads to `#/settings/plan/plans` (PLANS_HASH),
 * and Settings, reading the plans setting in the address, says so here. The plans part takes the wish once and asks for
 * the list as if See plans had been pressed (pro-plans-and-payment §4.9: a click on a «Pro» entry is the person's
 * action). Nothing is kept: a reload asks nothing, as Settings takes the setting off the address at once.
 */

/** The address every «Pro» entry leads to: Settings → Pro, at the plans. */
export const PLANS_HASH = '#/settings/plan/plans';
/** The plans setting's id in the address (app/settings/catalog.ts). */
export const PLANS_SETTING = 'plans';

let wanted = false;
const listeners = new Set<() => void>();

/** Settings saw the plans in the address: the plans part asks for the list once. */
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
