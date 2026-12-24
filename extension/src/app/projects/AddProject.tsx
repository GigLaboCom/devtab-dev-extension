/**
 * «Add project…» (§3.6, §4.6 `project.requestAdd`): the full path of a repository's folder, asked for in a dialog — the
 * one place the page sends an absolute path. Inside a writable trusted folder the companion adds it at once, writable;
 * elsewhere only after its own window: the dialog says to confirm there and Cancel closes that window (`cancel`). A
 * companion without a window answers with the command for Terminal (`cd … && devtab add`), shown verbatim; every
 * refusal of the folder is one `not-found` (S7: the answer does not tell whether a path exists), said as one sentence.
 *
 * Where the companion keeps projects by browser profile and other profiles have folders this one has not, the dialog
 * offers those first, a click each (./KnownFolders.tsx), and the typed path last — the way for a folder no profile has.
 * Above both stands «Choose a folder…» (./ChooseFolder.tsx), where the companion can show the system's window for it.
 * With none of them, and with a companion that offers neither, the typed path is asked for at once.
 *
 * The address never adds anything (F6): only the dialog's button does. Key (D38): «Add project» while the list shows;
 * the project switcher's «Add project…» asks for it on its way to the list. The same dialog without the button
 * (`AddFolderByPath`) is a project's «Add a folder by its path…» (project-parts §4.2): the folder the companion adds
 * goes into that project.
 */
import { ChooseFolder } from './ChooseFolder';
import { KnownFolders, knownFolders, offersKnownFolders } from './KnownFolders';
import { PathDialog } from './PathDialog';
import { TEXT } from './text';
import { hintOf, useOffer } from '../shell/sectionKeys';
import { onAsk, take } from '@src/shortcuts/intent';
import { Button } from '@workspace/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@workspace/ui/dialog';
import { FolderPlusIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { FolderChooser } from './ChooseFolder';
import type { ProjectBackend } from '@src/projects/backend';
import type { KnownFolder } from '@src/projects/profiles';
import type { ProjectId } from '@src/projects/types';
import type { ReactElement } from 'react';

export interface AddProjectProps {
  backend: ProjectBackend;
  keys?: SectionKeys;
  /** The companion's window for choosing a folder (./useProjectParts.tsx keeps the page's one request). */
  chooser?: FolderChooser;
  onAdded(id: ProjectId, writable: boolean): void;
}

/** The command, also asked for from the project switcher (src/shortcuts/intent.ts). */
const ADD_PROJECT = 'projects:add-project';

/** An absolute POSIX path, as the companion takes it (no `~`: it is not expanded). */
const absolute = (value: string): string | null => (value.startsWith('/') ? null : TEXT.addProjectAbsolute);

/** What the button has opened: nothing yet, the ways to add a folder, or the path alone. */
type Asking = 'reading' | 'path' | readonly KnownFolder[];

export const AddProject = ({ backend, keys, chooser, onAdded }: AddProjectProps): ReactElement => {
  const [asking, setAsking] = useState<Asking | null>(null);
  const offered = backend.capabilities().methods.includes('project.requestAdd');
  const read = chooser?.read;
  const inWindow = chooser?.offered;
  const said = chooser?.state.said ?? null;
  const open = chooser?.state.open ?? false;
  const ask = useCallback((): void => {
    // No other way to offer: the path at once, without a question to the companion.
    if (!offersKnownFolders(backend) && !inWindow?.()) return setAsking('path');
    setAsking('reading');
    void Promise.all([knownFolders(backend), read?.() ?? false]).then(([found, window]) =>
      setAsking(now =>
        now === 'reading' ? (found.length > 0 || window || open || said !== null ? found : 'path') : now,
      ),
    );
  }, [backend, read, inWindow, open, said]);
  useOffer(keys, { 'projects:add-project': offered && asking === null && ask });
  // Asked for from an open project's switcher («Add project…»), before the list was here or while it is.
  useEffect(() => {
    if (!offered) return;
    if (take(ADD_PROJECT)) ask();
    return onAsk(id => id === ADD_PROJECT && take(id) && ask());
  }, [offered, ask]);
  // The person chose in the window, no folder came of it, and the dialog was closed meanwhile: it opens to say why.
  const heard = useRef(said);
  useEffect(() => {
    if (heard.current === said) return;
    heard.current = said;
    if (said?.kind === 'outcome' && chooser?.asked?.project === null && asking === null) ask();
  }, [said, chooser, asking, ask]);
  const close = (next: boolean): void => {
    if (next) return;
    // What was said of the window has been read.
    if (Array.isArray(asking)) chooser?.clear();
    setAsking(null);
  };
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-haspopup="dialog"
        disabled={!offered}
        {...(offered ? hintOf(keys, 'projects:add-project', TEXT.addProjectTitle) : { title: TEXT.notOffered })}
        onClick={ask}>
        <FolderPlusIcon aria-hidden="true" />
        {TEXT.addProject}
      </Button>
      {Array.isArray(asking) && (
        <AddFolderDialog
          backend={backend}
          known={asking}
          {...(chooser && { chooser })}
          onOpenChange={close}
          onAdded={onAdded}
          onByPath={() => {
            chooser?.clear();
            setAsking('path');
          }}
        />
      )}
      <AddFolderByPath backend={backend} open={asking === 'path'} onOpenChange={close} onAdded={onAdded} />
    </>
  );
};

/** The ways to add a folder, the easiest first: the companion's window, other profiles' folders, the path typed. */
export const AddFolderDialog = ({
  backend,
  known,
  chooser,
  onOpenChange,
  onAdded,
  onByPath,
}: Pick<AddProjectProps, 'backend' | 'chooser' | 'onAdded'> & {
  known: readonly KnownFolder[];
  onOpenChange(open: boolean): void;
  onByPath(): void;
}): ReactElement => (
  <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="kit-projects-entity-folder-dialog" data-add-folder-dialog="" aria-describedby={undefined}>
      <DialogHeader>
        <DialogTitle>{TEXT.addProjectTitle}</DialogTitle>
      </DialogHeader>
      {chooser && (
        <ChooseFolder
          chooser={chooser}
          project={null}
          onChoose={() => chooser.choose({ project: null, place: window.location.hash })}
        />
      )}
      <KnownFolders
        backend={backend}
        folders={known}
        onAdded={added => {
          onOpenChange(false);
          onAdded(added.id, added.class === 'mine');
        }}
      />
      <div className="kit-projects-entity-actions">
        <Button variant="outline" size="sm" data-add-by-path="" onClick={onByPath}>
          <FolderPlusIcon aria-hidden="true" />
          {TEXT.projectParts.byPath}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
);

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
