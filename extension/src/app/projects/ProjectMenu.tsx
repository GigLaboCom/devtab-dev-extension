/**
 * A project's menu «⋯» on its bar (project-entity §8.4): what is done to the project itself, apart from its parts — here
 * «Rename…» and «Use the folder’s name»; project-parts adds its folders' items, project-settings «Project settings…»,
 * each a row of `items`. On the kit's dropdown menu (the keys, Escape and the focus back to the button are Radix's).
 *
 * `ProjectNameField` is the bar's name while it is renamed: the name selected, Enter or leaving the field keeps it,
 * Escape gives the old one back; an empty name is not kept.
 */
import { TEXT } from './text';
import { Button } from '@workspace/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@workspace/ui/dropdown-menu';
import { Input } from '@workspace/ui/input';
import { EllipsisIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ReactElement } from 'react';

/** One row of the menu. */
export interface ProjectMenuItem {
  /** Stable for the place (`rename`, `folder-name`): the row's `data-item`. */
  id: string;
  label: string;
  onSelect(): void;
  disabled?: boolean;
  /** The action takes the focus itself (a field it shows): the menu does not give it back to its button. */
  takesFocus?: boolean;
}

export const ProjectMenu = ({ items }: { items: readonly ProjectMenuItem[] }): ReactElement | null => {
  // An action that takes the focus runs once the menu has closed: a field it shows is not pulled back into the menu.
  const pending = useRef<(() => void) | null>(null);
  if (items.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={TEXT.projectEntity.actions}
          title={TEXT.projectEntity.actions}
          data-project-menu="">
          <EllipsisIcon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="kit-projects-entity-menu"
        onCloseAutoFocus={event => {
          const run = pending.current;
          if (!run) return;
          pending.current = null;
          event.preventDefault();
          run();
        }}>
        {items.map(item => (
          <DropdownMenuItem
            key={item.id}
            data-item={item.id}
            disabled={item.disabled}
            onSelect={() => {
              if (item.takesFocus) pending.current = item.onSelect;
              else item.onSelect();
            }}>
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/**
 * The items of this task: «Rename…» — for every project the registry keeps; «Use the folder’s name» — for a project with
 * folders whose name the person gave, while the first folder's name is known (the companion lists it).
 */
export const projectEntityMenuItems = ({
  entity,
  folderName,
  onRename,
  onFolderName,
}: {
  entity: Pick<ProjectEntity, 'named' | 'folders'>;
  /** The first folder's name as the companion lists it; null — not known now. */
  folderName: string | null;
  onRename(): void;
  onFolderName(): void;
}): ProjectMenuItem[] => [
  { id: 'rename', label: TEXT.projectEntity.rename, onSelect: onRename, takesFocus: true },
  ...(entity.folders.length > 0 && entity.named && folderName !== null
    ? [{ id: 'folder-name', label: TEXT.projectEntity.folderName, onSelect: onFolderName }]
    : []),
];

/** The bar's name as a field while the project is renamed: `onDone(name)` — kept; `onDone(null)` — given back. */
export const ProjectNameField = ({
  name,
  onDone,
}: {
  name: string;
  onDone(name: string | null): void;
}): ReactElement => {
  const field = useRef<HTMLInputElement | null>(null);
  // Enter, Escape or leaving the field ends it once: the blur as the field goes is no second answer; a blur before the
  // field ever had the focus is none either.
  const ended = useRef(false);
  const focused = useRef(false);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const end = (value: string | null): void => {
    if (ended.current) return;
    ended.current = true;
    onDone(value === null || value.trim() === '' || value === name ? null : value);
  };
  return (
    <Input
      ref={field}
      className="kit-projects-bar-name"
      aria-label={TEXT.projectEntity.name}
      data-project-name-field=""
      defaultValue={name}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={e => focused.current && end(e.currentTarget.value)}
      onKeyDown={e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          end(e.currentTarget.value);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          end(null);
        }
      }}
    />
  );
};
