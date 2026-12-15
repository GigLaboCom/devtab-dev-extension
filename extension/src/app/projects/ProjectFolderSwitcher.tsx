/**
 * The folder button of a project with several folders (project-parts §4.3, view (A) «One folder at a time»): on the
 * project's bar after its name, the folder shown — its tree, editor, Commit, Git log, History, Find in files, tiles and
 * terminal are that folder's. Under it, the project's folders in the person's order (the one shown marked), then what
 * is done with folders — «Add a folder…», «Move up» and «Move down» of the folder shown, «Remove {folder} from this
 * project», «New project with {folder}» — as rows the page gives (`items`; project-folders-tree adds «Show all folders
 * in one tree»). Arrows, Home, End, Enter, Escape, as the branches menu's; the command «Switch folder…» opens it.
 * A project with one folder has no button: its bar is as it always was.
 */
import { TEXT, printable } from './text';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/popover';
import { CheckIcon, ChevronDownIcon, FolderIcon } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyHint } from '../shell/sectionKeys';
import type { KeyboardEvent, ReactElement } from 'react';

/** A folder of the project: its id, its name and its path as the backend lists them (none: not listed now). */
export interface FolderSwitcherFolder {
  id: string;
  name: string;
  path: string | null;
}

/** A row under the folders: something done with them. */
export interface FolderMenuItem {
  /** Stable for the place (`add`, `move-up`, …): the row's `data-item`. */
  id: string;
  label: string;
  onSelect(): void;
  disabled?: boolean;
  /** Why it is inactive, said as its title. */
  why?: string;
}

export interface ProjectFolderSwitcherProps {
  /** The project's name: the menu's label. */
  project: string;
  folders: readonly FolderSwitcherFolder[];
  /** The folder shown now. */
  shown: string;
  onChoose(folder: string): void;
  items: readonly FolderMenuItem[];
  /** Bumped by the command «Switch folder…»: the menu opens. */
  opened?: number;
  hint?: KeyHint;
}

type Row = { kind: 'folder'; folder: FolderSwitcherFolder } | { kind: 'item'; item: FolderMenuItem };

export const ProjectFolderSwitcher = ({
  project,
  folders,
  shown,
  onChoose,
  items,
  opened = 0,
  hint,
}: ProjectFolderSwitcherProps): ReactElement => {
  const T = TEXT.projectParts;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const seenOpened = useRef(opened);
  const rows: Row[] = [
    ...folders.map(folder => ({ kind: 'folder' as const, folder })),
    ...items.map(item => ({ kind: 'item' as const, item })),
  ];
  const current = folders.find(f => f.id === shown);
  const shownAt = Math.max(
    0,
    folders.findIndex(f => f.id === shown),
  );
  const show = (next: boolean): void => {
    setOpen(next);
    if (next) setActive(shownAt);
  };
  // The command «Switch folder…».
  useEffect(() => {
    if (opened === seenOpened.current) return;
    seenOpened.current = opened;
    show(true);
    // `show` reads the folder shown now.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);
  const optionId = (index: number): string => `${listId}-${index}`;
  useLayoutEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[id="${optionId(active)}"]`)?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, open]);

  const enabled = (row: Row | undefined): boolean => !!row && (row.kind === 'folder' || !row.item.disabled);
  const run = (index: number): void => {
    const row = rows[index];
    if (!row || !enabled(row)) return;
    setOpen(false);
    if (row.kind === 'folder') {
      if (row.folder.id !== shown) onChoose(row.folder.id);
    } else row.item.onSelect();
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    const count = rows.length;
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
  const name = printable(current?.name ?? shown);
  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="kit-projects-bar-folder"
          data-project-folder-button=""
          data-folder={shown}
          aria-label={T.folderButton(name)}
          aria-haspopup="listbox"
          {...hint}
          title={[T.folderButton(name), hint?.title].filter(Boolean).join('\n')}>
          <FolderIcon aria-hidden="true" />
          <span className="kit-projects-bar-folder-name">{name}</span>
          <ChevronDownIcon aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="kit-projects-entity-folder-menu"
        aria-label={T.folderMenu(printable(project))}
        data-project-folder-menu=""
        onOpenAutoFocus={event => {
          event.preventDefault();
          list.current?.focus();
        }}>
        <div
          ref={list}
          id={listId}
          role="listbox"
          tabIndex={0}
          aria-label={T.folderMenu(printable(project))}
          aria-activedescendant={rows.length > 0 ? optionId(active) : undefined}
          className="kit-command-results kit-palette-results kit-projects-entity-folder-list"
          onKeyDown={onKey}>
          {rows.map((row, index) => {
            const selected = index === active;
            if (row.kind === 'folder') {
              const isShown = row.folder.id === shown;
              return (
                <div
                  key={`folder:${row.folder.id}`}
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  aria-current={isShown ? 'true' : undefined}
                  tabIndex={-1}
                  className="kit-command-result kit-projects-entity-folder-row"
                  data-folder={row.folder.id}
                  data-shown={isShown ? '' : undefined}
                  onMouseDown={e => e.preventDefault()}
                  onMouseMove={() => !selected && setActive(index)}
                  onClick={() => run(index)}
                  onKeyDown={() => undefined}>
                  {isShown ? (
                    <CheckIcon aria-hidden="true" className="kit-command-result-icon" />
                  ) : (
                    <FolderIcon aria-hidden="true" className="kit-command-result-icon" />
                  )}
                  <span className="kit-projects-switcher-name">
                    <span className="kit-command-result-title">{printable(row.folder.name)}</span>
                    {row.folder.path !== null && (
                      <span className="kit-projects-switcher-path" title={printable(row.folder.path)}>
                        {printable(row.folder.path)}
                      </span>
                    )}
                  </span>
                </div>
              );
            }
            const { item } = row;
            return (
              <div
                key={`item:${item.id}`}
                id={optionId(index)}
                role="option"
                aria-selected={selected}
                aria-disabled={item.disabled || undefined}
                tabIndex={-1}
                title={item.disabled ? item.why : undefined}
                className="kit-command-result kit-projects-entity-folder-item"
                data-item={item.id}
                data-first-item={index === folders.length ? '' : undefined}
                onMouseDown={e => e.preventDefault()}
                onMouseMove={() => !selected && setActive(index)}
                onClick={() => run(index)}
                onKeyDown={() => undefined}>
                <span className="kit-command-result-title">{item.label}</span>
                {item.disabled && item.why && <span className="kit-command-result-kind">{item.why}</span>}
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};
