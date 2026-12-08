/**
 * The «Pro» badge (pro-badge; the owner: «давай бейдж как в индустрии повесим — "Pro is active in this browser" не видно
 * же ничего»): a small pill in the accent colour after the product's name — in the sidebar's head, on the start page's
 * title — while Pro is in force (a trial too; ./proEntryView.ts `wearsBadge`), as Raycast, JetBrains, Arc and
 * 1Password mark a paid app. It reads «Pro» (drawn in capitals by the style), so the name it follows reads «DevTab.Dev
 * Pro» to a screen reader. Only in a build that follows a licence; nothing elsewhere and nothing while the state is read.
 */
import { proEntryView, wearsBadge } from './proEntryView';
import { SHELL_TEXT } from './text';
import { useLicenceState } from '../useHostEdition';
import type { HistoryHost } from '@src/history/behaviors';
import type { ReactElement } from 'react';

export interface ProBadgeProps {
  readonly host: Pick<HistoryHost, 'licence' | 'onEdition' | 'editionSource'>;
  /** Extra classes: the collapsed sidebar's copy. */
  readonly className?: string;
  /** A copy beside the name (the collapsed sidebar's): hidden from screen readers, the name's own badge speaks. */
  readonly decorative?: boolean;
  readonly now?: () => number;
}

export const ProBadge = ({ host, className, decorative, now = Date.now }: ProBadgeProps): ReactElement | null => {
  const state = useLicenceState(host);
  if (host.editionSource !== 'licensed' || !wearsBadge(proEntryView(state, now()))) return null;
  return (
    <span
      className={className ? `kit-pro-badge ${className}` : 'kit-pro-badge'}
      data-pro-badge=""
      aria-hidden={decorative ? 'true' : undefined}>
      {/* A space before the word for the accessible name: «DevTab.Dev Pro», not «DevTab.DevPro». */}
      <span className="sr-only"> </span>
      {SHELL_TEXT.pro.owned}
    </span>
  );
};
