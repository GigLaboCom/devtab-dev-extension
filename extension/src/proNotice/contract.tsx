/**
 * The contract of seam `ProNotice` (./notice.ts): one suite, run against every variant (./variants.test.tsx runs it on
 * the quiet line and the popover). For every place of the list (./features.ts) the one component draws what the list
 * says the place shows in the variant: nothing where `absent`; the place's sentence, word for word, where `line`; the
 * sentence first where `notice`. Pressing whatever a variant draws never calls `toPurchase` when the build's way
 * leads nowhere, and calls it only with the place's own feature and place when it leads somewhere.
 */
import { PRO_FEATURES, proLine, proShows } from './features';
import { ProNotice, ProNoticeProvider } from './ProNotice';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Purchase, PurchaseRequest, PurchaseResult } from '../purchase/purchase';
import type { ProFeatureId } from './features';
import type { ProNoticeVariant } from './notice';
import type { Mock } from 'vitest';

/** Every place of the list, as [feature, place]. */
export const ALL_PLACES: ReadonlyArray<readonly [ProFeatureId, string]> = (
  Object.keys(PRO_FEATURES) as ProFeatureId[]
).flatMap(feature => Object.keys(PRO_FEATURES[feature].places).map(place => [feature, place] as const));

/** A way towards buying Pro that records what it is asked. */
export const recordingPurchase = (
  leads: boolean,
): Purchase & { readonly asked: Mock<(request: PurchaseRequest) => PurchaseResult> } => {
  const asked = vi.fn<(request: PurchaseRequest) => PurchaseResult>(() => (leads ? 'went' : 'nowhere'));
  return { id: leads ? 'toPlan' : 'nowhere', leads, toPurchase: asked, asked };
};

const TITLE = 'A setting';

const draw = (variant: ProNoticeVariant, purchase: Purchase, feature: ProFeatureId, place: string) =>
  render(
    <ProNoticeProvider value={{ variant, purchase }}>
      <p data-place="">
        {/* The list's types hold a page to its places; the suite walks every one of them. */}
        <ProNotice feature={feature} place={place as never} title={TITLE} />
      </p>
    </ProNoticeProvider>,
  ).container.querySelector('[data-place]')!;

/** Presses every button the notice draws, and every button that pressing it brings up. */
const pressEverything = async (): Promise<void> => {
  const pressed = new Set<Element>();
  for (let round = 0; round < 3; round++)
    for (const button of [...document.querySelectorAll('button')].filter(b => !pressed.has(b))) {
      pressed.add(button);
      await act(async () => fireEvent.click(button));
    }
};

export const proNoticeContract = (variant: ProNoticeVariant): void => {
  describe(`seam ProNotice — ${variant.id}`, () => {
    afterEach(cleanup);

    it.each(ALL_PLACES)('%s · %s: what the list says the place shows', (feature, place) => {
      const shows = proShows(variant.id, feature, place as never);
      const element = draw(variant, recordingPurchase(false), feature, place);
      const line = proLine(feature, place as never, TITLE);
      if (shows === 'absent') return expect(element.childNodes.length).toBe(0);
      if (shows === 'line') {
        expect(element.textContent).toBe(line);
        return expect(element.querySelector('button, a, input, [tabindex]')).toBeNull();
      }
      expect(element.textContent?.startsWith(line)).toBe(true);
    });

    it('where the way leads nowhere, nothing it draws calls toPurchase', async () => {
      const purchase = recordingPurchase(false);
      for (const [feature, place] of ALL_PLACES) {
        draw(variant, purchase, feature, place);
        await pressEverything();
        cleanup();
      }
      expect(purchase.asked).not.toHaveBeenCalled();
    });

    it('where it leads somewhere, toPurchase is asked only with the place’s own feature and place', async () => {
      for (const [feature, place] of ALL_PLACES) {
        const purchase = recordingPurchase(true);
        draw(variant, purchase, feature, place);
        await pressEverything();
        for (const [request] of purchase.asked.mock.calls) expect(request).toEqual({ feature, place });
        cleanup();
      }
    });
  });
};
