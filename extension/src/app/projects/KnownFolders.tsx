/**
 * The folders other browser profiles of this companion have and this one does not (src/projects/profiles.ts), each with
 * whose it is and «Add»: one click, no path and no window — the companion adds it to this profile with the rights it
 * has (`profile.addProject`), and the others keep it. In «Add a folder…» of the list (./AddProject.tsx) and of a project
 * (./ProjectFolderDialog.tsx). A companion without profiles offers no such list: the dialogs are as they were.
 */
import { errorText } from './errors';
import { SaidNote } from './SaidNote';
import { TEXT, nameList, printable } from './text';
import { foldersElsewhere, readProfiles } from '@src/projects/profiles';
import { Button } from '@workspace/ui/button';
import { useId, useState } from 'react';
import type { Said } from './errors';
import type { ProjectBackend } from '@src/projects/backend';
import type { KnownFolder } from '@src/projects/profiles';
import type { ProjectId, ProjectSummary } from '@src/projects/types';
import type { ReactElement } from 'react';

/** Whether this companion can add a folder of another profile to this one: the page has a profile there. */
export const offersKnownFolders = (backend: ProjectBackend): boolean => {
  const { methods } = backend.capabilities();
  return !!backend.status().profile && methods.includes('profiles.list') && methods.includes('profile.addProject');
};

/** The folders there are to add; none when the companion offers no such list, or does not give it. */
export const knownFolders = async (backend: ProjectBackend): Promise<readonly KnownFolder[]> => {
  if (!offersKnownFolders(backend)) return [];
  try {
    return foldersElsewhere(await readProfiles(backend));
  } catch {
    return [];
  }
};

/** What the companion answers of a folder it added. */
export type AddedFolder = Pick<ProjectSummary, 'id' | 'class'>;

export interface KnownFoldersProps {
  backend: ProjectBackend;
  folders: readonly KnownFolder[];
  /** Another way to add is under way in the dialog. */
  disabled?: boolean;
  /** The folder is in this profile now. */
  onAdded(folder: AddedFolder): void;
}

export const KnownFolders = ({ backend, folders, disabled, onAdded }: KnownFoldersProps): ReactElement | null => {
  const id = useId();
  const [adding, setAdding] = useState<ProjectId | null>(null);
  const [problem, setProblem] = useState<Said | null>(null);
  if (folders.length === 0) return null;
  const add = (folder: KnownFolder): void => {
    setAdding(folder.id);
    setProblem(null);
    backend.call('profile.addProject', { project: folder.id }).then(onAdded, (error: unknown) => {
      setAdding(null);
      const said = errorText(error, 'add');
      setProblem({ ...said, text: TEXT.addKnown.notAdded(said.text) });
    });
  };
  return (
    <section aria-labelledby={id} data-folders="profiles">
      <h3 id={id} className="kit-projects-group-title">
        {TEXT.addKnown.title}
      </h3>
      <ul className="kit-projects-entity-folders">
        {folders.map(folder => (
          <li key={folder.id} className="kit-projects-entity-folder" data-known-folder={folder.id}>
            <span className="kit-projects-entity-folder-text">
              <span className="kit-projects-entity-folder-name">{printable(folder.name)}</span>
              <span className="kit-projects-entity-folder-path" title={printable(folder.displayPath)}>
                {printable(folder.displayPath)}
              </span>
              <span className="kit-projects-entity-note" data-in-profiles="">
                {TEXT.addKnown.inProfiles(nameList(folder.profiles.map(printable)))}
              </span>
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={disabled || adding !== null}
              data-add-known={folder.id}
              aria-label={`${TEXT.projectParts.add} ${printable(folder.name)}`}
              onClick={() => add(folder)}>
              {TEXT.projectParts.add}
            </Button>
          </li>
        ))}
      </ul>
      {problem && <SaidNote said={problem} kind="add" />}
    </section>
  );
};
