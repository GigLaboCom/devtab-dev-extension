/**
 * A folder button of the one-tree view (project-folders-tree §4.5–§4.7): over the Git log, the History and Find in
 * files, and at the head of the Terminal — what it says (`label`), and under it the project's folders (the one in force
 * marked, a count beside each where one is given), then rows of actions (`items`). The list as the folder button of
 * the one-folder view has it (./ProjectFolderSwitcher.tsx): arrows, Home, End, Enter, Escape.
 */
import { printable } from './text';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/popover';
import { CheckIcon, ChevronDownIcon, FolderIcon } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { KeyboardEvent, ReactElement } from 'react';

/** A row of the list: a folder (or «All folders»), what it says beside it. */
export interface FolderPickRow {
  /** The folder's id, or another id the page knows (`all`). */
  id: string;
  label: string;
  /** Beside the name, quietly (a count of terminals). */
  detail?: string;
}

/** A row under the folders: something done. */
export interface FolderPickItem {
  id: string;
  label: string;
  onSelect(): void;
}

export interface FolderPickProps {
  /** What the button says. */
  label: string;
  /** Its accessible name and tooltip. */
  title: string;
  /** The list's name. */
  menu: string;
  rows: readonly FolderPickRow[];
  /** The row in force (marked). */
  chosen: string | null;
  onPick(id: string): void;
  items?: readonly FolderPickItem[];
  /** The button's icon; a folder's where none is given. */
  Icon?: LucideIcon;
  /** The button's `data-folder-pick`: which button it is (`log`, `history`, `search`, `terminal`, `new-terminal`). */
  kind: string;
  /** Only the icon on the button (its name stays its accessible name). */
  iconOnly?: boolean;
}

type Row = { kind: 'row'; row: FolderPickRow } | { kind: 'item'; item: FolderPickItem };

export const FolderPick = ({
  label,
  title,
  menu,
  rows,
  chosen,
  onPick,
  items = [],
  Icon = FolderIcon,
  kind,
  iconOnly = false,
}: FolderPickProps): ReactElement => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const all: Row[] = [
    ...rows.map(row => ({ kind: 'row' as const, row })),
    ...items.map(item => ({ kind: 'item' as const, item })),
  ];
  const show = (next: boolean): void => {
    setOpen(next);
    if (next)
      setActive(
        Math.max(
          0,
          rows.findIndex(r => r.id === chosen),
        ),
      );
  };
  const optionId = (index: number): string => `${listId}-${index}`;
  useLayoutEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[id="${optionId(active)}"]`)?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, open]);
  const run = (index: number): void => {
    const row = all[index];
    if (!row) return;
    setOpen(false);
    if (row.kind === 'row') onPick(row.row.id);
    else row.item.onSelect();
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    const count = all.length;
    if (!count) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(a => (a + step + count) % count);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      setActive(event.key === 'Home' ? 0 : count - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      run(active);
    }
  };
  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="kit-projects-folder-pick"
          data-folder-pick={kind}
          data-folder={chosen ?? undefined}
          aria-label={title}
          aria-haspopup="listbox"
          title={title}>
          <Icon aria-hidden="true" />
          {!iconOnly && <span className="kit-projects-folder-pick-name">{label}</span>}
          <ChevronDownIcon aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="kit-projects-entity-folder-menu"
        aria-label={menu}
        data-folder-pick-menu={kind}
        onOpenAutoFocus={event => {
          event.preventDefault();
          list.current?.focus();
        }}>
        <div
          ref={list}
          role="listbox"
          tabIndex={0}
          aria-label={menu}
          aria-activedescendant={all.length > 0 ? optionId(active) : undefined}
          className="kit-command-results kit-palette-results kit-projects-entity-folder-list"
          onKeyDown={onKey}>
          {all.map((entry, index) => {
            const selected = index === active;
            if (entry.kind === 'row') {
              const isChosen = entry.row.id === chosen;
              return (
                <div
                  key={`row:${entry.row.id}`}
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  aria-current={isChosen ? 'true' : undefined}
                  tabIndex={-1}
                  className="kit-command-result kit-projects-entity-folder-row"
                  data-folder={entry.row.id}
                  data-shown={isChosen ? '' : undefined}
                  onMouseDown={e => e.preventDefault()}
                  onMouseMove={() => !selected && setActive(index)}
                  onClick={() => run(index)}
                  onKeyDown={() => undefined}>
                  {isChosen ? (
                    <CheckIcon aria-hidden="true" className="kit-command-result-icon" />
                  ) : (
                    <FolderIcon aria-hidden="true" className="kit-command-result-icon" />
                  )}
                  <span className="kit-command-result-title">{printable(entry.row.label)}</span>
                  {entry.row.detail && <span className="kit-command-result-kind">{entry.row.detail}</span>}
                </div>
              );
            }
            return (
              <div
                key={`item:${entry.item.id}`}
                id={optionId(index)}
                role="option"
                aria-selected={selected}
                tabIndex={-1}
                className="kit-command-result kit-projects-entity-folder-item"
                data-item={entry.item.id}
                onMouseDown={e => e.preventDefault()}
                onMouseMove={() => !selected && setActive(index)}
                onClick={() => run(index)}
                onKeyDown={() => undefined}>
                <span className="kit-command-result-title">{entry.item.label}</span>
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};
