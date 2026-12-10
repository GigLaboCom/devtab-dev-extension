/**
 * The open file's path in the bar over an editor — the one place the page names the file (the module's own line under
 * the text is gone; the status bar under it says only the caret, line ends, encoding and language). As JetBrains and
 * VS Code do with a long path in a narrow window, it gives way from the middle: the folders shrink behind an ellipsis
 * and the file name stays whole; the whole path is the element's `title`. A press, a right click, Shift+F10 or the menu
 * key opens the copies the file tree has (`Copy path` — the `~/…` place —, `Copy relative path` — from the project's
 * root); with no copies to offer it is a plain label.
 */
import { useContextMenu } from '@workspace/ui/context-menu';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';
import type { ReactElement } from 'react';

export interface EditorPathProps {
  /** What is shown: a path with `/`, or a name. */
  path: string;
  /** The whole path for the tooltip; `path` when absent. */
  title?: string;
  /** The copies the menu offers; none: no menu. */
  copies?: readonly ContextMenuEntry[];
  /** The menu's accessible name. */
  menuLabel?: string;
}

/** The folders (with the last `/`) and the file name. */
export const splitPath = (path: string): [string, string] => {
  const cut = path.lastIndexOf('/', path.length - 2);
  return cut < 0 ? ['', path] : [path.slice(0, cut + 1), path.slice(cut + 1)];
};

export const EditorPath = ({ path, title, copies = [], menuLabel }: EditorPathProps): ReactElement => {
  const [folders, name] = splitPath(path);
  const menu = useContextMenu(() => (copies.length ? [...copies] : null), menuLabel ?? path);
  const parts = (
    <>
      {folders && <span className="kit-projects-editor-path-dir">{folders}</span>}
      <span className="kit-projects-editor-path-name">{name}</span>
    </>
  );
  if (!copies.length)
    return (
      <span className="kit-projects-editor-path" title={title ?? path}>
        {parts}
      </span>
    );
  return (
    <>
      <button
        type="button"
        className="kit-projects-editor-path"
        data-path-menu=""
        title={title ?? path}
        aria-haspopup="menu"
        {...menu.area}
        onClick={event => menu.openAt(event.currentTarget, { keyboard: event.detail === 0 })}>
        {parts}
      </button>
      {menu.menu}
    </>
  );
};
