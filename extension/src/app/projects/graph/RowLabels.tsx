/**
 * A row's labels in the commit cell, right after its graph: the plaques that fit (./fitLabels.ts) of the groups the
 * seam made (./labels.ts) — each a flag in the colour of its kind (two flags for a plaque of more than one ref) and its
 * text, the current branch's in bold — and `+N` for the rest. Every plaque's tooltip names its refs in full, one a line;
 * the badge's names the first `TOOLTIP_REFS` of the hidden ones. A row's name for a screen reader gets `labelsName`.
 */
import { LABEL_ICON_PX, fitLabels } from './fitLabels';
import { inLabelOrder } from './labels';
import { TEXT, printable } from '../text';
import { formatList } from '@src/i18n/format';
import type { LabelGroup } from './labels';
import type { GraphRef, GraphRefKind } from './types';
import type { ReactElement } from 'react';

/** Hidden refs the badge's tooltip names; the rest it counts. */
export const TOOLTIP_REFS = 10;

const COLOURS: Record<GraphRefKind, string> = {
  head: 'var(--kit-ref-detached)',
  local: 'var(--kit-ref-local)',
  remote: 'var(--kit-ref-remote)',
  tag: 'var(--kit-ref-tag)',
};

/** The flag of a plaque: one in its kind's colour, or two — the colours of its first two refs. */
const Flag = ({ refs }: { refs: readonly GraphRef[] }): ReactElement => {
  const [first, second] = refs;
  return (
    <svg
      className="kit-projects-log-graph-flag"
      width={LABEL_ICON_PX}
      height={LABEL_ICON_PX}
      viewBox="0 0 12 12"
      aria-hidden="true"
      data-flags={second ? 2 : 1}>
      {second ? (
        <>
          <path d="M1 1h1v10H1zM2 1.5h5L5.5 3.5 7 5.5H2z" fill={COLOURS[first!.kind]} />
          <path d="M5.5 5h1v6h-1zM6.5 5.5H11L9.5 7.5 11 9.5H6.5z" fill={COLOURS[second.kind]} />
        </>
      ) : (
        <path d="M2 1h1.25v10H2zM3.25 1.5H10L8 4l2 2.5H3.25z" fill={COLOURS[first!.kind]} />
      )}
    </svg>
  );
};

/** One name a line: the tooltip of a plaque. */
const namesTitle = (refs: readonly GraphRef[]): string => refs.map(ref => printable(ref.name)).join('\n');

/** The badge's tooltip: the hidden refs in the order of labels, at most `TOOLTIP_REFS`, and how many more. */
export const moreTitle = (hidden: readonly GraphRef[], more: number): string => {
  const names = inLabelOrder(hidden)
    .slice(0, TOOLTIP_REFS)
    .map(ref => printable(ref.name));
  const rest = more - names.length;
  return [...names, ...(rest > 0 ? [TEXT.log.labelMoreTail(rest)] : [])].join('\n');
};

/** What a row's name adds for its labels: its branches and its tags, every name in full, in the order of labels. */
export const labelsName = (refs: readonly GraphRef[]): string => {
  const sorted = inLabelOrder(refs);
  const list = (kinds: readonly GraphRefKind[]): string =>
    formatList(
      sorted.filter(ref => kinds.includes(ref.kind)).map(ref => printable(ref.name)),
      { type: 'unit', style: 'short' },
    );
  const branches = list(['local', 'remote']);
  const tags = list(['tag']);
  return (branches ? TEXT.log.rowBranches(branches) : '') + (tags ? TEXT.log.rowTags(tags) : '');
};

export interface RowLabelsProps {
  groups: readonly LabelGroup[];
  refsMore: number;
  /** The room for them, px. */
  width: number;
  measure(text: string): number;
}

export const RowLabels = ({ groups, refsMore, width, measure }: RowLabelsProps): ReactElement | null => {
  if (!groups.length && refsMore === 0) return null;
  const { shown, more } = fitLabels(groups, refsMore, width, measure);
  const hidden = groups.slice(shown.length).flatMap(group => group.refs);
  return (
    <span className="kit-projects-log-graph-labels" style={{ maxWidth: width }}>
      {shown.map(group => (
        <span
          key={`${group.kind}:${group.refs.map(ref => ref.name).join('\n')}`}
          className="kit-projects-log-graph-label"
          data-kind={group.kind}
          title={group.kind === 'detached' ? TEXT.log.labelDetached : namesTitle(group.refs)}>
          <Flag refs={group.refs} />
          <span className="kit-projects-log-graph-label-text">{printable(group.text)}</span>
        </span>
      ))}
      {more > 0 && (
        <span className="kit-projects-log-graph-more" title={moreTitle(hidden, more)}>
          {TEXT.log.labelMore(more)}
        </span>
      )}
    </span>
  );
};
