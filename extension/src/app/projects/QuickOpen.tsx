/**
 * Quick open (§8.4 «Быстрый переход»): a few letters of a path, the companion's matches, ignored ones dimmed; Enter or
 * a click opens the file.
 *
 * In the one-tree view (project-folders-tree §4.9, `across`) every folder of the project is asked — or only the one Find
 * in files is narrowed to («Only {folder}») — and the matches are one list by the companion's score, each row naming its
 * folder (src/projects/findAcrossFolders.ts).
 */
import { TEXT, printable } from './text';
import { findAcrossFolders } from '@src/projects/findAcrossFolders';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@workspace/ui/dialog';
import { Input } from '@workspace/ui/input';
import { useEffect, useState } from 'react';
import type { Workspace } from './useWorkspace';
import type { FoundInFolder } from '@src/projects/findAcrossFolders';
import type { ReactElement } from 'react';

/** How many matches each folder is asked for, and how many the list keeps. */
const LIMIT = 30;

/** Quick open over a project's folders. */
export interface QuickOpenAcross {
  /** The folders the backend lists, in the project's order. */
  folders: readonly { id: string; name: string }[];
  /** Find in files' «Only {folder}»; null — every folder. */
  only: string | null;
  /** Opens the file in its folder. */
  open(folder: string, path: string): void;
}

export interface QuickOpenProps {
  workspace: Workspace;
  open: boolean;
  onOpenChange(open: boolean): void;
  across?: QuickOpenAcross;
}

export const QuickOpen = ({ workspace, open, onOpenChange, across }: QuickOpenProps): ReactElement => {
  const { backend, project } = workspace;
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<FoundInFolder[] | null>(null);
  const asked = across
    ? across.only !== null && across.folders.some(f => f.id === across.only)
      ? [across.only]
      : across.folders.map(f => f.id)
    : [project.id];
  const key = asked.join(' ');
  const several = asked.length > 1;

  useEffect(() => {
    if (!open) return;
    let live = true;
    const find = (folder: string) => backend.call('files.find', { project: folder, query, limit: LIMIT });
    // One folder: the companion's own order, as it always was; several: merged by score.
    (several
      ? findAcrossFolders(key.split(' '), find, LIMIT)
      : find(key).then(files => files.map(file => ({ ...file, folder: key })))
    ).then(
      files => live && setFound(files),
      () => live && setFound([]),
    );
    return () => {
      live = false;
    };
  }, [backend, key, several, query, open]);

  const choose = (file: FoundInFolder): void => {
    onOpenChange(false);
    setQuery('');
    if (across) across.open(file.folder, file.path);
    else workspace.open(file.path);
  };
  const nameOf = (folder: string): string => printable(across?.folders.find(f => f.id === folder)?.name ?? folder);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="kit-projects-quick" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{TEXT.quickOpenTitle}</DialogTitle>
        </DialogHeader>
        <Input
          aria-label={TEXT.quickOpenPlaceholder}
          placeholder={TEXT.quickOpenPlaceholder}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && found?.[0]) choose(found[0]);
          }}
        />
        <ul className="kit-projects-quick-list">
          {found?.length === 0 && <li className="kit-projects-tree-note">{TEXT.noMatches}</li>}
          {found?.map(file => (
            <li key={`${file.folder}:${file.path}`}>
              <button
                type="button"
                className="kit-projects-row"
                data-ignored={file.ignored ? '' : undefined}
                data-found-folder={across ? file.folder : undefined}
                onClick={() => choose(file)}>
                <span className="kit-projects-row-name">{printable(file.path)}</span>
                {across && <span className="kit-projects-quick-folder">{nameOf(file.folder)}</span>}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
};
