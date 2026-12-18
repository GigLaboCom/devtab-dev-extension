/**
 * The Commit view of the one-tree view (project-folders-tree §4.6): the changes by repository — every folder of the
 * project is a repository of its own (the companion adds only «the folder of a git repository») — a group each, its
 * header the folder's name, branch and number of changes. One group is open: the current folder's, or the one the person
 * opened with its header (it is the folder the Commit acts on, not the editor's); in it, the Commit view of that folder
 * as the one-folder view has it (./CommitPanel.tsx: the checks, the message, «Commit», «Commit and Push», «Push»). A
 * commit in one repository does not stand in another's way: each folder runs its own git (one operation per folder).
 *
 * The numbers: a live folder's (an expanded root, the open file's) follow its events; the others' are read once as the
 * view opens and again with «Refresh» — a collapsed root holds no status of its own.
 */
import { TEXT, printable } from './text';
import { Button } from '@workspace/ui/button';
import { ChevronDownIcon, ChevronRightIcon, RefreshCwIcon } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { TreeRootFolder } from './ProjectTreeRoots';
import type { Workspace } from './useWorkspace';
import type { ProjectBackend } from '@src/projects/backend';
import type { ReactElement, ReactNode } from 'react';

export interface CommitGroupsProps {
  backend: ProjectBackend;
  folders: readonly TreeRootFolder[];
  /** The live folders' workspaces. */
  spaces: ReadonlyMap<string, Workspace>;
  /** The group open: the folder Commit acts on. */
  open: string;
  onOpen(folder: string): void;
  /** Bumped when the connection comes back: the numbers are read again. */
  generation: number;
  /** The open group's Commit view, for its folder's workspace. */
  panel(workspace: Workspace): ReactNode;
}

/** A group's numbers as read once: its branch and its changes (null — not read, or not readable). */
type Read = { branch: string | null; changes: number } | null;

export const CommitGroups = ({
  backend,
  folders,
  spaces,
  open,
  onOpen,
  generation,
  panel,
}: CommitGroupsProps): ReactElement => {
  const T = TEXT.projectFoldersTree;
  const [read, setRead] = useState<ReadonlyMap<string, Read>>(() => new Map());
  // The folders with no live status, not read yet: read as the view opens, as a root collapses, after «Refresh» and when
  // the connection is back (both forget what was read).
  const missing = folders
    .filter(f => f.path !== null && !spaces.has(f.id) && !read.has(f.id))
    .map(f => f.id)
    .join(' ');
  const readAll = useCallback(
    (ids: readonly string[]) => {
      let live = true;
      void Promise.all(
        ids.map(async id => {
          try {
            const status = await backend.call('git.status', { project: id });
            return [id, { branch: status.branch ?? null, changes: status.files.length }] as const;
          } catch {
            return [id, null] as const;
          }
        }),
      ).then(found => {
        if (live) setRead(now => new Map([...now, ...found]));
      });
      return () => {
        live = false;
      };
    },
    [backend],
  );
  useEffect(() => {
    if (missing) return readAll(missing.split(' '));
  }, [missing, readAll]);
  useEffect(() => {
    if (generation) setRead(new Map());
  }, [generation]);

  return (
    <section className="kit-projects-commit-groups" aria-label={T.groups} data-commit-groups="">
      <div className="kit-projects-commit-groups-head">
        <Button
          variant="ghost"
          size="sm"
          data-commit-groups-refresh=""
          title={T.refresh}
          onClick={() => {
            for (const workspace of spaces.values()) workspace.refresh();
            setRead(new Map());
          }}>
          <RefreshCwIcon aria-hidden="true" />
          {T.refresh}
        </Button>
      </div>
      <ul className="kit-projects-commit-group-list">
        {folders.map(folder => {
          const workspace = spaces.get(folder.id);
          const known = workspace
            ? workspace.status
              ? {
                  branch: workspace.state?.branch ?? workspace.status.branch ?? null,
                  changes: workspace.status.files.length,
                }
              : null
            : (read.get(folder.id) ?? null);
          const isOpen = folder.id === open;
          const Chevron = isOpen ? ChevronDownIcon : ChevronRightIcon;
          const name = printable(folder.name);
          return (
            <li
              key={folder.id}
              className="kit-projects-commit-group"
              data-commit-group={folder.id}
              data-open={isOpen ? '' : undefined}>
              <button
                type="button"
                className="kit-projects-row kit-projects-commit-group-head"
                aria-expanded={isOpen}
                disabled={folder.path === null}
                title={folder.path !== null ? printable(folder.path) : T.notListed(name)}
                onClick={() => !isOpen && onOpen(folder.id)}>
                <Chevron aria-hidden="true" />
                <span className="kit-projects-row-name">{name}</span>
                {known?.branch && <span className="kit-projects-folder-root-branch">{printable(known.branch)}</span>}
                {known && known.changes > 0 && (
                  <span
                    className="kit-projects-badge"
                    data-group-changes={known.changes}
                    title={TEXT.withChanges(name, known.changes)}>
                    {known.changes}
                  </span>
                )}
              </button>
              {isOpen && (
                <div className="kit-projects-commit-group-body">
                  {workspace ? panel(workspace) : <p className="kit-projects-tree-note">{TEXT.loading}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
