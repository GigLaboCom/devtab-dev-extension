/**
 * The Commit view's changes, their own menu (D65): a right click on a changed file, Shift+F10 or the menu key offers
 * what an editor's changes list offers — Show diff, Open file (not for a deleted one), and in a project that commits
 * Discard changes… on that file alone: the panel's own question (./RollbackDialog.tsx) with that one path, whatever is
 * checked (inactive on a file that holds secrets). A folder's row, a group's title and the space around keep Chrome's menu.
 */
import { TEXT } from './text';
import { useContextMenu } from '@workspace/ui/context-menu';
import { useEffect, useState } from 'react';
import type { StatusFile } from '@src/projects/types';
import type { ContextMenu, ContextMenuEntry } from '@workspace/ui/context-menu';

export interface StatusMenuProps {
  files: readonly StatusFile[];
  /** Nothing is written from this view (read only, or no commit offered): no Discard changes…. */
  readOnly: boolean;
  /** Whether the companion offers discarding (`git.rollback`): inactive, with why, where it does not. */
  discards: boolean;
  /** Whether the panel's question is open: the file the menu asked about is forgotten when it closes. */
  asking: boolean;
  onShowDiff(file: StatusFile): void;
  onOpen(path: string): void;
  /** «Discard changes…» chosen: the panel opens its question; `only` names the file. */
  onDiscard(): void;
}

export interface StatusMenu extends ContextMenu {
  /** The file the menu's «Discard changes…» is about while the question is open; null: the panel's own choice. */
  only: string | null;
}

export const useStatusMenu = ({
  files,
  readOnly,
  discards,
  asking,
  onShowDiff,
  onOpen,
  onDiscard,
}: StatusMenuProps): StatusMenu => {
  const [only, setOnly] = useState<string | null>(null);
  useEffect(() => {
    if (!asking) setOnly(null);
  }, [asking]);
  const menu = useContextMenu(target => {
    const path = target.closest<HTMLElement>('[data-path]')?.dataset.path;
    const file = files.find(f => f.path === path);
    if (!file) return null;
    const gone = file.change === 'deleted';
    const entries: ContextMenuEntry[] = [
      { id: 'show-diff', label: TEXT.showDiff, onSelect: () => onShowDiff(file) },
      {
        id: 'open-file',
        label: TEXT.menu.openFile,
        onSelect: () => onOpen(file.path),
        disabled: gone,
        title: gone ? TEXT.menu.fileDeleted : undefined,
      },
    ];
    // A secret is never discarded from the page (D65 p. 4).
    const secret = file.secret === true;
    if (!readOnly)
      entries.push('separator', {
        id: 'discard',
        label: TEXT.rollback,
        destructive: true,
        disabled: !discards || secret,
        title: secret ? TEXT.secretChangeTitle : discards ? undefined : TEXT.notOffered,
        onSelect: () => {
          setOnly(file.path);
          onDiscard();
        },
      });
    return entries;
  }, TEXT.menu.changes);
  return { ...menu, only };
};
