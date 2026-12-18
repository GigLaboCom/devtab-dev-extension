/**
 * The line on a project's parts page about its own settings (project-settings §2 п. 4): «Own settings: tab group on,
 * links at the end.» with «Change…», which opens the popover from the project's menu (./ProjectSettingsPopover.tsx). It
 * only shows: no setting changes here. None for a project with nothing of its own.
 */
import { TEXT } from './text';
import { PROJECT_FOLDER_VIEWS } from '@src/projects/projectFolderView';
import { Button } from '@workspace/ui/button';
import type { OwnProjectSettings } from '@src/projects/projectSettings/settings';
import type { ReactElement } from 'react';

/** The parts of the line, in the popover's order: what the project says of its own. */
export const projectSettingsNoteParts = (own: OwnProjectSettings | null): string[] => {
  if (!own) return [];
  const T = TEXT.projectSettings;
  const parts: string[] = [];
  if (own.group) parts.push(own.group === 'on' ? T.noteGroupOn : T.noteGroupOff);
  if (own.fold) parts.push(own.fold === 'on' ? T.noteFoldOn : T.noteFoldOff);
  if (own.reopen) parts.push(own.reopen === 'page' ? T.noteReopenPage : T.noteReopenAll);
  if (own.linkPlace) parts.push(own.linkPlace === 'end' ? T.noteLinksEnd : T.noteLinksBeside);
  if (own.ownWindow) parts.push(own.ownWindow === 'on' ? T.noteOwnWindowOn : T.noteOwnWindowOff);
  if (own.folderView && PROJECT_FOLDER_VIEWS.length > 1)
    parts.push(own.folderView === 'one' ? T.noteFoldersOne : T.noteFoldersTree);
  const memory = [own.folderMemory, ...Object.values(own.folderMemoryOf ?? {})];
  if (memory.includes('own')) parts.push(T.noteMemoryOwn);
  else if (memory.includes('shared')) parts.push(T.noteMemoryShared);
  return parts;
};

export const ProjectSettingsNote = ({
  own,
  onChange,
}: {
  own: OwnProjectSettings | null;
  /** Opens the project's settings (the popover); absent — the line has no link. */
  onChange?: () => void;
}): ReactElement | null => {
  const parts = projectSettingsNoteParts(own);
  if (parts.length === 0) return null;
  return (
    <p className="kit-projects-note kit-projects-entity-note" role="status" data-project-settings-note="">
      {TEXT.projectSettings.note(parts)}
      {onChange && (
        <Button variant="link" size="sm" data-project-settings-change="" onClick={onChange}>
          {TEXT.projectSettings.change}
        </Button>
      )}
    </p>
  );
};
