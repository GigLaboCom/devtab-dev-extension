/**
 * The «Pro» entry (pro-entry; the owner: «ее надо вообще отовсюду показать если не куплена»): a link to the Pro page.
 * Drawn in the sidebar above Settings, in the toolbar over every part and in the start page's corner. What it says:
 * ./proEntryView.ts. Only in a build that follows a licence (`editionSource` `licensed`); elsewhere nothing.
 *
 * Nothing bought: a quiet «Get Pro» leading to `#/pro/plans`, whose press asks for the list at once (src/plans/wanted.ts
 * — a click on a «Pro» entry is the person's action, pro-plans-and-payment §4.9). Otherwise (pro-badge; the owner:
 * «давай бейдж как в индустрии повесим») a status chip leading to `#/pro`, as Raycast, Linear and Setapp show the
 * plan in the corner: «Pro» in the badge's colours; «Trial · N days left» with an accent «Buy»; a warning chip
 * «Pro ended — Renew», «Payment failed — Fix», «Pro paused — Check». The sidebar's item keeps its quiet look.
 */
import { proEntryView } from './proEntryView';
import { SHELL_TEXT } from './text';
import { useLicenceState } from '../useHostEdition';
import { PLANS_HASH, PRO_HASH } from '@src/plans/wanted';
import { SparklesIcon, TriangleAlertIcon } from 'lucide-react';
import type { ProEntryView } from './proEntryView';
import type { HistoryHost } from '@src/history/behaviors';
import type { ReactElement } from 'react';

export interface ProEntryProps {
  readonly host: Pick<HistoryHost, 'licence' | 'onEdition' | 'editionSource'>;
  /** The element's classes: the sidebar's item, the toolbar's or the start page's button. */
  readonly className: string;
  /** The sidebar's item keeps its label in a span of its own (collapsed: icons only). */
  readonly labelClass?: string;
  readonly current?: boolean;
  readonly now?: () => number;
}

/** The chip's words and its call to act (drawn in the accent, or the warning's colour). */
const wordsOf = (view: Exclude<ProEntryView, { kind: 'none' }>): { text: string; act?: string } => {
  const P = SHELL_TEXT.pro;
  switch (view.kind) {
    case 'get':
      return { text: P.get };
    case 'owned':
      return { text: P.owned };
    case 'trial':
      return { text: P.trial(view.days), act: P.buy };
    case 'pastDue':
      return { text: P.pastDue, act: P.fix };
    case 'ended':
      return { text: P.ended, act: P.renew };
    case 'paused':
      return { text: P.paused, act: P.check };
  }
};

const WARN: ReadonlySet<ProEntryView['kind']> = new Set(['pastDue', 'ended', 'paused']);

export const ProEntry = ({
  host,
  className,
  labelClass,
  current,
  now = Date.now,
}: ProEntryProps): ReactElement | null => {
  const state = useLicenceState(host);
  const view = host.editionSource === 'licensed' ? proEntryView(state, now()) : ({ kind: 'none' } as const);
  if (view.kind === 'none') return null;
  const { text, act } = wordsOf(view);
  const Icon = WARN.has(view.kind) ? TriangleAlertIcon : SparklesIcon;
  return (
    <a
      className={`${className} kit-pro-entry`}
      href={view.kind === 'get' ? PLANS_HASH : PRO_HASH}
      title={SHELL_TEXT.pro.label}
      data-pro-entry={view.kind}
      aria-current={current ? 'page' : undefined}>
      <Icon aria-hidden="true" />
      <span className={labelClass}>
        {text}
        {act && (
          <>
            <span className="kit-pro-entry-sep" aria-hidden="true">
              {' · '}
            </span>
            <span className="kit-pro-entry-act">{act}</span>
          </>
        )}
      </span>
    </a>
  );
};
