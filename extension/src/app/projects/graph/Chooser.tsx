/**
 * The choice at a merge or a fork (→ to a parent, ← to a child, when there are several): a popover at the chosen row
 * (@workspace/ui/popover), a list of the commits in the order of the parents or from the top. An item is its number
 * (1 … 9; none after), the short hash, the subject and who and when; a commit the page does not hold yet says
 * «Loading…» until it comes. A digit chooses its item, ↑ ↓ Home End move, Enter or a click chooses, Escape closes; the
 * keyboard goes back to the table either way.
 */
import { ROW_HEIGHT_PX } from './viewport';
import { byLine } from '../commitParts';
import { TEXT, printable } from '../text';
import { physicalCharacter } from '@workspace/ui/keys';
import { Popover, PopoverAnchor, PopoverContent, PopoverHeader, PopoverTitle } from '@workspace/ui/popover';
import { useEffect, useId, useRef } from 'react';
import type { RowSource } from './geometry';
import type { KeyboardEvent, ReactElement, SyntheticEvent } from 'react';

/** Items numbered for their digit. */
const NUMBERED = 9;

export interface ChooserProps {
  title: string;
  /** The commits offered, by row, in their order. */
  rows: readonly number[];
  source: RowSource;
  /** The row it stands at. */
  at: number;
  /** The item the keys are on. */
  active: number;
  onActive(index: number): void;
  onChoose(row: number): void;
  /** Escape, a press outside: closed without a choice. */
  onClose(): void;
}

/** Keys and presses in the list are its own: the table under it (its React parent) does not take them too. */
const own = (event: SyntheticEvent): void => event.stopPropagation();

export const Chooser = ({
  title,
  rows,
  source,
  at,
  active,
  onActive,
  onChoose,
  onClose,
}: ChooserProps): ReactElement => {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => {
    document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the ids follow `id`, which never changes
  }, [active]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    own(event);
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // The digit typed, or the digits' row by its place: a French layout writes «&» on the 1 key.
    const place = event.shiftKey ? null : physicalCharacter(event.code, false);
    const digit = Number([event.key, place].find(c => c !== null && /^[1-9]$/.test(c)) ?? 0);
    const last = rows.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
    };
    if (digit && digit <= Math.min(NUMBERED, rows.length)) {
      event.preventDefault();
      onChoose(rows[digit - 1]!);
    } else if (event.key in moves) {
      event.preventDefault();
      onActive(moves[event.key]!);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (rows[active] !== undefined) onChoose(rows[active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <Popover open onOpenChange={open => !open && onClose()}>
      <PopoverAnchor asChild>
        <div
          className="kit-projects-log-graph-anchor"
          style={{ transform: `translateY(${at * ROW_HEIGHT_PX}px)`, height: ROW_HEIGHT_PX }}
        />
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="kit-projects-log-graph-chooser w-110"
        onOpenAutoFocus={event => {
          event.preventDefault();
          list.current?.focus();
        }}
        // The table takes the keyboard back itself.
        onCloseAutoFocus={event => event.preventDefault()}
        onClick={own}
        onContextMenu={own}
        onMouseMove={own}>
        <PopoverHeader>
          <PopoverTitle id={`${id}-title`}>{title}</PopoverTitle>
        </PopoverHeader>
        <div
          ref={list}
          role="listbox"
          tabIndex={0}
          className="kit-projects-log-graph-options"
          aria-labelledby={`${id}-title`}
          aria-activedescendant={rows.length ? optionId(active) : undefined}
          onKeyDown={onKeyDown}
          // A click on an item, taken by the list (its items take no focus: the list is the one stop of the keyboard).
          onClick={event => {
            const option =
              event.target instanceof Element ? event.target.closest<HTMLElement>('[role="option"]') : null;
            if (option) onChoose(Number(option.dataset.row));
          }}>
          {rows.map((row, index) => {
            const commit = source.get(row);
            return (
              <div
                key={row}
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                className="kit-projects-log-graph-option"
                data-row={row}>
                <span className="kit-projects-log-graph-option-number">{index < NUMBERED ? index + 1 : ''}</span>
                {commit ? (
                  <>
                    <span className="kit-projects-log-graph-option-short">{commit.short}</span>
                    <span className="kit-projects-log-graph-option-summary">{printable(commit.summary)}</span>
                    <span className="kit-projects-log-graph-option-meta">{byLine(commit)}</span>
                  </>
                ) : (
                  <span className="kit-projects-log-graph-option-summary">{TEXT.log.loading}</span>
                )}
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};
