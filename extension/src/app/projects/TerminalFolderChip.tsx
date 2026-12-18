/**
 * The head of the Terminal view in the one-tree view (project-folders-tree §4.7): the panel shows one folder's terminals
 * at a time — the folder button «Terminal in {folder}» lists the project's folders with how many terminals run in each,
 * and moves the panel to the one chosen (its frame unloads and loads with that folder's layout; the sessions live on
 * with the companion). «+» opens a new shell in the open file's folder (the panel goes there first); its menu, «New
 * terminal in…», in any folder. The panel never follows clicks on files by itself.
 */
import { FolderPick } from './FolderPick';
import { TEXT, printable } from './text';
import { Button } from '@workspace/ui/button';
import { PlusIcon, SquareTerminalIcon } from 'lucide-react';
import type { TreeRootFolder } from './ProjectTreeRoots';
import type { ReactElement } from 'react';

export interface TerminalFolderChipProps {
  folders: readonly TreeRootFolder[];
  /** The folder the panel shows. */
  shown: string;
  /** The open file's folder: where «+» opens a shell. */
  current: string;
  /** How many terminals run in each folder (absent: none said). */
  counts: ReadonlyMap<string, number>;
  onShow(folder: string): void;
  onNew(folder: string): void;
}

export const TerminalFolderChip = ({
  folders,
  shown,
  current,
  counts,
  onShow,
  onNew,
}: TerminalFolderChipProps): ReactElement => {
  const T = TEXT.projectFoldersTree;
  const nameOf = (id: string): string => printable(folders.find(f => f.id === id)?.name ?? id);
  const rows = folders
    .filter(f => f.path !== null)
    .map(f => {
      const n = counts.get(f.id) ?? 0;
      return { id: f.id, label: f.name, ...(n > 0 && { detail: T.sessions(n) }) };
    });
  return (
    <div className="kit-projects-terminal-head" data-terminal-head="">
      <FolderPick
        kind="terminal"
        label={T.terminalIn(nameOf(shown))}
        title={T.terminalIn(nameOf(shown))}
        menu={TEXT.tiles.terminal}
        rows={rows}
        chosen={shown}
        Icon={SquareTerminalIcon}
        onPick={folder => folder !== shown && onShow(folder)}
      />
      <Button
        variant="ghost"
        size="icon-sm"
        data-terminal-new=""
        aria-label={T.newTerminal(nameOf(current))}
        title={T.newTerminal(nameOf(current))}
        onClick={() => onNew(current)}>
        <PlusIcon aria-hidden="true" />
      </Button>
      <FolderPick
        kind="new-terminal"
        label={T.newTerminalIn}
        title={T.newTerminalIn}
        menu={T.newTerminalIn}
        rows={rows.map(({ id, label }) => ({ id, label }))}
        chosen={null}
        Icon={PlusIcon}
        iconOnly
        onPick={onNew}
      />
    </div>
  );
};
