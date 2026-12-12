/**
 * «Previous change» and «Next change» over a comparison: two buttons (↑, ↓) in the bar of a diff — a project's file
 * beside HEAD or an older version, and «Compare code» — that bring the editor's hunk before or after the one shown last
 * into view (`viewer/reveal-hunk`, the module's own `reveal_hunk`). They are the same actions as the keys of the
 * shortcuts registry (`projects:previous-change`, `projects:next-change`): the tooltip names the key the person has for
 * them now. Past the last change the next one is the first again, and before the first the previous is the last, as
 * the IDEs' diff viewers do and the keys always have here; with no change both are greyed, and the count says so.
 *
 * `changeStep` is the arithmetic, shared with the keys: which hunk comes next from the one shown last (-1: none yet).
 */
import { EDITOR_TEXT } from './text';
import { ariaKeys, keyLabel } from '@src/shared/keyLabels';
import { Button } from '@workspace/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@workspace/ui/tooltip';
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { ReactElement } from 'react';

/** The registry's commands the buttons are (shortcuts/actions.ts). */
export const NEXT_CHANGE = 'projects:next-change';
export const PREVIOUS_CHANGE = 'projects:previous-change';

/** The hunk to reveal after `current` (-1: none revealed yet), `by` one forwards or backwards, over `count` hunks. */
export const changeStep = (current: number, by: 1 | -1, count: number): number => {
  if (count <= 0) return -1;
  if (current < 0 || current >= count) return by > 0 ? 0 : count - 1;
  return (current + by + count) % count;
};

export interface ChangeNavProps {
  /** How many changes the comparison shown has. */
  count: number;
  /** The section's keys: the tooltip names the key each button has now. */
  keys?: SectionKeys | undefined;
  /** Whether the editor shows a comparison now (before it has: greyed without a word). */
  ready: boolean;
  onStep(by: 1 | -1): void;
  /** Says how many changes there are, or that there are none, before the buttons. */
  counted?: boolean;
}

export const ChangeNav = ({ count, keys, ready, onStep, counted = false }: ChangeNavProps): ReactElement => {
  const T = EDITOR_TEXT.changes;
  const enabled = ready && count > 0;
  const why = ready && count === 0 ? T.none : null;
  const button = (by: 1 | -1): ReactElement => {
    const id = by > 0 ? NEXT_CHANGE : PREVIOUS_CHANGE;
    const label = by > 0 ? T.next : T.previous;
    const chord = keys?.keyOf(id) ?? null;
    const Icon = by > 0 ? ArrowDownIcon : ArrowUpIcon;
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            data-change-step={by > 0 ? 'next' : 'previous'}
            aria-label={label}
            aria-disabled={enabled ? undefined : true}
            {...(chord && enabled && { 'aria-keyshortcuts': ariaKeys(chord, keys!.mac) })}
            onClick={() => enabled && onStep(by)}>
            <Icon aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {why ?? label}
          {!why && chord && <kbd className="cn-kbd">{keyLabel(chord, keys!.mac)}</kbd>}
        </TooltipContent>
      </Tooltip>
    );
  };
  return (
    <TooltipProvider>
      <span className="kit-change-nav" role="group" aria-label={T.label} data-changes={ready ? count : undefined}>
        {counted && ready && (
          <span className="kit-change-nav-count" role="status">
            {count === 0 ? T.none : T.count(count)}
          </span>
        )}
        {button(-1)}
        {button(1)}
      </span>
    </TooltipProvider>
  );
};
