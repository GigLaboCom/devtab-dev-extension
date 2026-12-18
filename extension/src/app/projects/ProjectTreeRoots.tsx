/**
 * The Files view of the one-tree view (project-folders-tree §4.2): every folder of the project a root of one tree, in
 * the project's order. A root says the folder's name (its path as the tooltip) and, while it is expanded, its branch
 * and its number of changes; a click, Enter, ← and → collapse and expand it. Under an expanded root, the folder's tree
 * as the one-folder view has it (./ProjectTree.tsx, `embedded`), its open folders the folder's memory's. A collapsed
 * root holds nothing — no listing, no status — and shows nothing but its name.
 *
 * A root's menu — a right click, Shift+F10, the menu key on its row, or its «⋯» — is the page's own (D65): what the view
 * gives (`menuOf`: search only this folder, a terminal here, one folder at a time, order, remove, a new project).
 */
import { ProjectTree } from './ProjectTree';
import { TEXT, printable } from './text';
import { Button } from '@workspace/ui/button';
import { useContextMenu } from '@workspace/ui/context-menu';
import { ChevronDownIcon, ChevronRightIcon, EllipsisIcon, FolderIcon } from 'lucide-react';
import type { ProjectTreeProps } from './ProjectTree';
import type { Workspace } from './useWorkspace';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';
import type { KeyboardEvent, ReactElement, ReactNode } from 'react';

/** A root: the folder's id, its name and path as the backend lists them (none: not listed now). */
export interface TreeRootFolder {
  id: string;
  name: string;
  path: string | null;
}

export interface ProjectTreeRootsProps {
  roots: readonly TreeRootFolder[];
  collapsed: ReadonlySet<string>;
  /** The live folders' workspaces. */
  spaces: ReadonlyMap<string, Workspace>;
  /** The folder of the open file (or clicked last). */
  current: string;
  onToggle(folder: string, expand: boolean): void;
  /** A root's menu. */
  menuOf(folder: string): ContextMenuEntry[];
  /** What each folder's tree is given besides its workspace. */
  treeProps(workspace: Workspace): Omit<ProjectTreeProps, 'workspace' | 'embedded'>;
  /** Above the actions: the quick switch of the views. */
  head?: ReactNode;
  /** Above the roots: the file actions of the current folder. */
  actions?: ReactNode;
}

export const ProjectTreeRoots = ({
  roots,
  collapsed,
  spaces,
  current,
  onToggle,
  menuOf,
  treeProps,
  head,
  actions,
}: ProjectTreeRootsProps): ReactElement => {
  const T = TEXT.projectFoldersTree;
  const menu = useContextMenu(target => {
    const row = target.closest<HTMLElement>('[data-root-row]');
    return row ? menuOf(row.dataset.rootRow!) : null;
  }, T.rootMenu);
  const keyOf = (folder: string, open: boolean) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowLeft' && open) {
      event.preventDefault();
      onToggle(folder, false);
    } else if (event.key === 'ArrowRight' && !open) {
      event.preventDefault();
      onToggle(folder, true);
    }
  };
  return (
    <nav className="kit-projects-tree-frame kit-projects-folder-tree" aria-label={TEXT.treeLabel}>
      {head}
      {actions}
      <ul className="kit-projects-tree" role="tree" aria-label={TEXT.treeLabel} data-takes-keyboard="">
        {roots.map(root => {
          const open = !collapsed.has(root.id);
          const workspace = spaces.get(root.id);
          const listed = root.path !== null;
          const branch = open && workspace?.state?.branch;
          const changes = open && workspace?.status ? workspace.status.files.length : 0;
          const Chevron = open ? ChevronDownIcon : ChevronRightIcon;
          const name = printable(root.name);
          return (
            <li
              key={root.id}
              className="kit-projects-node kit-projects-folder-root"
              role="treeitem"
              aria-expanded={open}
              // The open file's row is the selected one, under its root.
              aria-selected={false}
              aria-label={name}
              data-root={root.id}
              data-current={root.id === current ? '' : undefined}>
              <div className="kit-projects-folder-root-row" data-root-row={root.id} {...menu.area}>
                <button
                  type="button"
                  className="kit-projects-row kit-projects-folder-root-button"
                  data-root-button={root.id}
                  title={root.path !== null ? printable(root.path) : name}
                  onClick={() => onToggle(root.id, !open)}
                  onKeyDown={keyOf(root.id, open)}>
                  <Chevron aria-hidden="true" />
                  <FolderIcon aria-hidden="true" />
                  <span className="kit-projects-row-name kit-projects-folder-root-name">{name}</span>
                  {branch && (
                    <span className="kit-projects-folder-root-branch" data-root-branch="">
                      {printable(branch)}
                    </span>
                  )}
                  {changes > 0 && (
                    <span
                      className="kit-projects-badge kit-projects-folder-root-changes"
                      data-root-changes={changes}
                      title={TEXT.withChanges(name, changes)}>
                      {changes}
                    </span>
                  )}
                </button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="kit-projects-folder-root-menu"
                  aria-label={T.rootMenu}
                  title={T.rootMenu}
                  aria-haspopup="menu"
                  data-root-menu={root.id}
                  onClick={event => {
                    const row = event.currentTarget.closest('[data-root-row]');
                    if (row) menu.openAt(row, { keyboard: event.detail === 0, back: event.currentTarget });
                  }}>
                  <EllipsisIcon aria-hidden="true" />
                </Button>
              </div>
              {open &&
                (!listed ? (
                  <ul className="kit-projects-tree-group" role="group">
                    <li className="kit-projects-tree-note">{T.notListed(name)}</li>
                  </ul>
                ) : workspace ? (
                  <ProjectTree workspace={workspace} embedded {...treeProps(workspace)} />
                ) : (
                  <ul className="kit-projects-tree-group" role="group">
                    <li className="kit-projects-tree-note">{TEXT.loading}</li>
                  </ul>
                ))}
            </li>
          );
        })}
      </ul>
      {menu.menu}
    </nav>
  );
};
