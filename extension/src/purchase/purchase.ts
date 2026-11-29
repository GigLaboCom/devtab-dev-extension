/**
 * Seam `Purchase` — the one method that will lead a person to buying Pro (docs/replaceable-behaviors.md). The action of
 * a Pro notice (seam `ProNotice`, src/proNotice) calls `toPurchase` and knows nothing of where it leads: this seam is
 * the only place that does. It is told what the person wanted — the feature and the place they pressed it at — so a
 * later purchase flow can carry it; today's implementations keep it to themselves: no network, no storage, no
 * analytics.
 *
 * `leads` says, before anything is pressed, whether the action goes anywhere in this build: a notice offers the action
 * only when it does. Which implementation stands behind the seam is the composition root's (./index.ts), chosen at
 * build time (DEVTAB_VARIANT=purchase:<variant>).
 */
import type { EditionSource } from '../edition/source';
import type { ProFeatureId } from '../proNotice/features';

/** What the person wanted when they pressed the action. */
export interface PurchaseRequest {
  readonly feature: ProFeatureId;
  /** The place of the notice (a place of the feature in src/proNotice/features.ts). */
  readonly place: string;
}

/** `went` — the page moved towards buying; `nowhere` — this build has nowhere to go. */
export type PurchaseResult = 'went' | 'nowhere';

export interface Purchase {
  /** For reports and tests. */
  readonly id: PurchaseFactory['id'];
  /** Whether the action leads anywhere in this build; false: no notice offers it. */
  readonly leads: boolean;
  toPurchase(request: PurchaseRequest): PurchaseResult;
}

/** What an implementation may use: which edition source the build follows, and how the page moves. */
export interface PurchaseEnvironment {
  readonly source: Pick<EditionSource, 'id'>;
  /** Goes to an address of this page (src/app/route.ts `go`). */
  readonly navigate: (hash: string) => void;
}

/** What a composition root names: a way to build the method of a page, with its name for reports. */
export type PurchaseFactory = ((env: PurchaseEnvironment) => Purchase) & { readonly id: 'toPlan' | 'nowhere' };
