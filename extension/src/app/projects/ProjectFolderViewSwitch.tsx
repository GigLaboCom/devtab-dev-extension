/**
 * The quick switch between the two views of a project's folders (project-folders-tree §4.1): two icon buttons at the
 * head of the Files view of a project with two folders or more — «One folder at a time» and «All folders in one tree»,
 * the one in force pressed (`aria-pressed`). A press changes the view at once and keeps it as the project's own value
 * of project-settings' «Folders» (the page writes it); a write that fails changes the view this time and says so under
 * the switch. A project with one folder has no switch: its page is the same in either view.
 */
import { TEXT } from './text';
import { Toggle } from '@workspace/ui/toggle';
import { FolderIcon, FolderTreeIcon } from 'lucide-react';
import type { ProjectFolderView } from '@src/projects/projectFolderView';
import type { ReactElement } from 'react';

export interface ProjectFolderViewSwitchProps {
  /** The view in force. */
  view: ProjectFolderView;
  /** The view chosen: the page changes it and keeps it for the project. */
  onChoose(view: ProjectFolderView): void;
  /** The view could not be kept (the storage refused): said under the switch. */
  notSaved?: boolean;
}

export const ProjectFolderViewSwitch = ({
  view,
  onChoose,
  notSaved = false,
}: ProjectFolderViewSwitchProps): ReactElement => {
  const T = TEXT.projectFoldersTree;
  const one = (choice: ProjectFolderView, label: string, Icon: typeof FolderIcon): ReactElement => (
    <Toggle
      size="sm"
      className="kit-projects-folder-view-button"
      data-folder-view={choice}
      pressed={view === choice}
      aria-label={label}
      title={label}
      onPressedChange={() => {
        if (view !== choice) onChoose(choice);
      }}>
      <Icon aria-hidden="true" />
    </Toggle>
  );
  return (
    <div className="kit-projects-folder-view-head">
      <span className="kit-projects-folder-view-title">{TEXT.treeLabel}</span>
      <div className="kit-projects-folder-view" role="group" aria-label={T.switchLabel} data-folder-view-switch="">
        {one('one', T.viewOne, FolderIcon)}
        {one('tree', T.viewTree, FolderTreeIcon)}
      </div>
      {notSaved && (
        <p className="kit-projects-tree-note" data-tone="error" role="status" data-folder-view-not-saved="">
          {T.notSaved}
        </p>
      )}
    </div>
  );
};
