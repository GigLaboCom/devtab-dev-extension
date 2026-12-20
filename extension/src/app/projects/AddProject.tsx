/**
 * «Add project…» (§3.6, §4.6 `project.requestAdd`): the full path of a repository's folder, asked for in a dialog — the
 * one place the page sends an absolute path. Inside a writable trusted folder the companion adds it at once, writable;
 * elsewhere only after its own window: the dialog says to confirm there and Cancel closes that window (`cancel`). A
 * companion without a window answers with the command for Terminal (`cd … && devtab add`), shown verbatim; every
 * refusal of the folder is one `not-found` (S7: the answer does not tell whether a path exists), said as one sentence.
 *
 * The address never adds anything (F6): only the dialog's button does. Key (D38): «Add project» while the list shows;
 * the project switcher's «Add project…» asks for it on its way to the list. The same dialog without the button
 * (`AddFolderByPath`) is a project's «Add a folder by its path…» (project-parts §4.2): the folder the companion adds
 * goes into that project.
 */
import { PathDialog } from './PathDialog';
import { TEXT } from './text';
import { hintOf, useOffer } from '../shell/sectionKeys';
import { onAsk, take } from '@src/shortcuts/intent';
import { Button } from '@workspace/ui/button';
import { FolderPlusIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectId } from '@src/projects/types';
import type { ReactElement } from 'react';

export interface AddProjectProps {
  backend: ProjectBackend;
  keys?: SectionKeys;
  onAdded(id: ProjectId, writable: boolean): void;
}

/** The command, also asked for from the project switcher (src/shortcuts/intent.ts). */
const ADD_PROJECT = 'projects:add-project';

/** An absolute POSIX path, as the companion takes it (no `~`: it is not expanded). */
const absolute = (value: string): string | null => (value.startsWith('/') ? null : TEXT.addProjectAbsolute);

export const AddProject = ({ backend, keys, onAdded }: AddProjectProps): ReactElement => {
  const [open, setOpen] = useState(false);
  const offered = backend.capabilities().methods.includes('project.requestAdd');
  useOffer(keys, { 'projects:add-project': offered && !open && (() => setOpen(true)) });
  // Asked for from an open project's switcher («Add project…»), before the list was here or while it is.
  useEffect(() => {
    if (!offered) return;
    if (take(ADD_PROJECT)) setOpen(true);
    return onAsk(id => id === ADD_PROJECT && take(id) && setOpen(true));
  }, [offered]);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-haspopup="dialog"
        disabled={!offered}
        {...(offered ? hintOf(keys, 'projects:add-project', TEXT.addProjectTitle) : { title: TEXT.notOffered })}
        onClick={() => setOpen(true)}>
        <FolderPlusIcon aria-hidden="true" />
        {TEXT.addProject}
      </Button>
      <AddFolderByPath backend={backend} open={open} onOpenChange={setOpen} onAdded={onAdded} />
    </>
  );
};

/** The dialog of a folder's full path alone: `project.requestAdd`, the folder the companion added to `onAdded`. */
export const AddFolderByPath = ({
  backend,
  open,
  onOpenChange,
  onAdded,
}: Pick<AddProjectProps, 'backend' | 'onAdded'> & {
  open: boolean;
  onOpenChange(open: boolean): void;
}): ReactElement => (
  <PathDialog
    open={open}
    onOpenChange={onOpenChange}
    title={TEXT.addProjectTitle}
    description={TEXT.addProjectBody}
    label={TEXT.addProjectPath}
    placeholder={TEXT.addProjectPlaceholder}
    initial=""
    action={TEXT.addProjectRun}
    context="add"
    waiting={TEXT.awaiting}
    validate={absolute}
    run={async (path, signal) => {
      const added = await backend.call('project.requestAdd', { path }, { signal });
      onAdded(added.id, added.class === 'mine');
    }}
  />
);
