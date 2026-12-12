/**
 * Stands in for `react-remove-scroll` in the live tools' bundle (vite.config.ts aliases it here), as the extension's
 * src/shared/csp/removeScroll.tsx does there and for the same reason: Radix locks the page's scroll under an open Select
 * list by inserting a `<style>` element, which a page with a strict style policy (the site's: no 'unsafe-inline')
 * refuses. Without the lock the page under an open list can still scroll; nothing else changes.
 */
import type { ReactNode } from 'react';

interface RemoveScrollProps {
  children?: ReactNode;
  // The props Radix passes (`as`, `allowPinchZoom`, `enabled`, `shards`, …) are accepted and ignored.
  [prop: string]: unknown;
}

const RemoveScrollShim = ({ children }: RemoveScrollProps): ReactNode => children;

export const RemoveScroll = Object.assign(RemoveScrollShim, {
  classNames: { fullWidth: 'width-before-scroll-bar', zeroRight: 'right-scroll-bar-position' },
});
