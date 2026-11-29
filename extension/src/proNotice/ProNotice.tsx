/**
 * The one component every place draws its Pro notice with: a typed feature and one of its places (./features.ts), and,
 * for the settings search, the setting's title. It asks the list what the place shows in the build's variant of seam
 * `ProNotice` and hands the place's sentence to that variant — or draws nothing where the list says `absent`. A place
 * shows it only where the edition in force leaves the feature out, as it already follows the edition (useHostEdition),
 * so a notice follows a licence's state on an open page with the place.
 *
 * The environment — the variant and the way towards buying Pro (seam `Purchase`) — comes from the shell's composition
 * (`proNoticeEnvironment`, provided over every part); a page drawn without it gets the build's variant and no action.
 */
import { proNotice } from './index';
import { proLine, proShows } from './features';
import { purchase } from '../purchase/index';
import { nowhere } from '../purchase/nowhere';
import { createContext, useContext } from 'react';
import type { Purchase, PurchaseEnvironment } from '../purchase/purchase';
import type { ProFeatureId, ProPlaceId, ProShows } from './features';
import type { ProNoticeVariant } from './notice';
import type { ReactNode } from 'react';

/** What the notices of a page are drawn with. */
export interface ProNoticeEnvironment {
  readonly variant: ProNoticeVariant;
  readonly purchase: Purchase;
}

const Environment = createContext<ProNoticeEnvironment>({
  variant: proNotice,
  purchase: nowhere({ source: { id: 'fixedPro' }, navigate: () => undefined }),
});

/** Gives the parts below it their environment (the shell, over every part; a test, the variant it checks). */
export const ProNoticeProvider = Environment.Provider;

/** The environment of a page: the variant the build's root names, and the way towards buying Pro its root names. */
export const proNoticeEnvironment = (env: PurchaseEnvironment): ProNoticeEnvironment => ({
  variant: proNotice,
  purchase: purchase(env),
});

/** What the place shows in this page's variant (a place that draws a row of its own asks before drawing it). */
export const useProShows = <F extends ProFeatureId>(feature: F, place: ProPlaceId<F>): ProShows =>
  proShows(useContext(Environment).variant.id, feature, place);

export interface ProNoticeProps<F extends ProFeatureId> {
  readonly feature: F;
  readonly place: ProPlaceId<F>;
  /** The setting's title, for a place whose sentence names it (the settings search). */
  readonly title?: string;
}

export const ProNotice = <F extends ProFeatureId>({ feature, place, title }: ProNoticeProps<F>): ReactNode => {
  const { variant, purchase: way } = useContext(Environment);
  const shows = proShows(variant.id, feature, place);
  if (shows === 'absent') return null;
  const { Notice } = variant;
  return <Notice feature={feature} place={place} line={proLine(feature, place, title)} shows={shows} purchase={way} />;
};
