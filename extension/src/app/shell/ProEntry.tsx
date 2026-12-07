/**
 * The «Pro» entry (pro-entry; the owner: «ее надо вообще отовсюду показать если не куплена»): a quiet link to the Pro
 * page (`#/pro`, app/sections/ProPage.tsx), whose press asks for the list at once (src/plans/wanted.ts — a click on a «Pro» entry is the
 * person's action, pro-plans-and-payment §4.9). Drawn in the sidebar above Settings, in the toolbar over every part and
 * in the start page's corner; not a banner, no colour, no popup. What it says: ./proEntryView.ts. Only in a build that
 * follows a licence (`editionSource` `licensed`); elsewhere nothing.
 */
import { proEntryView } from './proEntryView';
import { SHELL_TEXT } from './text';
import { useLicenceState } from '../useHostEdition';
import { PLANS_HASH } from '@src/plans/wanted';
import { SparklesIcon } from 'lucide-react';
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
  const text =
    view.kind === 'get'
      ? SHELL_TEXT.pro.get
      : view.kind === 'owned'
        ? SHELL_TEXT.pro.owned
        : SHELL_TEXT.pro.trial(view.days);
  return (
    <a
      className={`${className} kit-pro-entry`}
      href={PLANS_HASH}
      title={SHELL_TEXT.pro.label}
      data-pro-entry={view.kind}
      aria-current={current ? 'page' : undefined}>
      <SparklesIcon aria-hidden="true" />
      <span className={labelClass}>{text}</span>
    </a>
  );
};
