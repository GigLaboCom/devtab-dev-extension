/**
 * The Files view's actions (§4.6 «Записи файлов»): a new file, a new folder, a new name for the open file, and its
 * deletion — as an IDE's project view has them. Each asks for a path in the project (./PathDialog.tsx) and goes to the
 * companion, whose write policy has the last word; a refusal is said in the page's words. A new file opens at once.
 *
 * In a read-only project, or with a companion that does not offer the write, the action is inactive with why. Deleting
 * goes to the Trash or does not happen: a companion without a Trash does not offer `file.delete`, and the action then
 * says so plainly — delete the file in Finder or the terminal — rather than failing.
 *
 * The tree's context menu (./ProjectTree.tsx, D65) asks for the same dialogs on the row it was opened on (`request`): a
 * new file or folder in that folder, that file renamed or deleted — not the open file. Renaming or deleting the open
 * file follows it as the buttons do; another file leaves the editor as it is.
 */
import { errorText } from './errors';
import { PathDialog } from './PathDialog';
import { SaidNote } from './SaidNote';
import { TEXT, printable } from './text';
import { go } from '../route';
import { Button } from '@workspace/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { FilePlusIcon, FolderPlusIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Said } from './errors';
import type { Workspace } from './useWorkspace';
import type { Method } from '@src/projects/types';
import type { ReactElement } from 'react';

export type FileAsk = 'file' | 'folder' | 'rename' | 'delete';
type Asking = FileAsk | null;

/** A dialog asked for from the tree's menu: on a folder (`file`, `folder`) or a file (`rename`, `delete`). */
export interface FileRequest {
  ask: FileAsk;
  path: string;
  /** A new number for each request, so the same one can be asked twice. */
  n: number;
}

const folderOf = (path: string | undefined): string =>
  path && path.includes('/') ? `${path.slice(0, path.lastIndexOf('/'))}/` : '';

export const FileActions = ({
  workspace,
  request = null,
  toolbar = true,
}: {
  workspace: Workspace;
  request?: FileRequest | null;
  /** false — the dialogs the menu asks for and what they said, without the buttons (a root of the one-tree view). */
  toolbar?: boolean;
}): ReactElement => {
  const { backend, project, path, can } = workspace;
  const [asking, setAsking] = useState<Asking>(null);
  // The row a menu asked about (a folder for a new file or folder, else a file); undefined: the buttons, the open file.
  const [target, setTarget] = useState<string | undefined>(undefined);
  const file = target ?? path;
  const where = target === undefined ? folderOf(path) : target ? `${target}/` : '';
  const [said, setSaid] = useState<{ said: Said; tone: 'success' | 'error' | 'info' } | null>(null);
  const mine = project.class === 'mine';
  /** Why an action is inactive, or null when it is not. */
  // While an action of git runs (D77) no file is written: its words say why.
  const busy = workspace.activity.busy;
  const why = (method: Method): string | null => (!mine ? TEXT.writeReadOnly : !can(method) ? TEXT.notOffered : busy);

  const action = (
    method: Method,
    label: string,
    Icon: typeof FilePlusIcon,
    open: () => void,
    needsFile = false,
  ): ReactElement => {
    const reason = why(method) ?? (needsFile && !path ? TEXT.noOpenFile : null);
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        title={reason ? TEXT.actionWhyNot(label, reason) : label}
        aria-haspopup="dialog"
        disabled={reason !== null}
        onClick={open}>
        <Icon aria-hidden="true" />
      </Button>
    );
  };

  const done = (text: string): void => {
    setSaid({ said: { text }, tone: 'success' });
    workspace.refresh();
  };

  // Deleting: offered by a companion with a Trash; otherwise the button says why when pressed.
  const trash = workspace.trash;
  const deleteReason = !mine ? TEXT.writeReadOnly : !path ? TEXT.noOpenFile : busy;

  // A dialog the menu asked for; deleting without a Trash says so, as the button does.
  useEffect(() => {
    if (!request) return;
    setTarget(request.path);
    if (request.ask === 'delete' && !trash) setSaid({ said: { text: TEXT.noTrash }, tone: 'info' });
    else setAsking(request.ask);
    // Only a new request asks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.n]);
  const ask = (what: FileAsk): void => {
    setTarget(undefined);
    setAsking(what);
  };

  return (
    <div className="kit-projects-file-actions">
      {toolbar && (
        <div className="kit-projects-commit-tools" role="toolbar" aria-label={TEXT.fileActions}>
          {action('file.create', TEXT.newFile, FilePlusIcon, () => ask('file'))}
          {action('folder.create', TEXT.newFolder, FolderPlusIcon, () => ask('folder'))}
          {action('file.rename', TEXT.renameFile, PencilIcon, () => ask('rename'), true)}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={TEXT.deleteFile}
            title={
              deleteReason ? TEXT.actionWhyNot(TEXT.deleteFile, deleteReason) : trash ? TEXT.deleteFile : TEXT.noTrash
            }
            disabled={deleteReason !== null}
            data-trash={trash ? '' : undefined}
            onClick={() => (trash ? ask('delete') : setSaid({ said: { text: TEXT.noTrash }, tone: 'info' }))}>
            <Trash2Icon aria-hidden="true" />
          </Button>
        </div>
      )}
      {said && <SaidNote said={said.said} tone={said.tone} kind="files" />}

      <PathDialog
        open={asking === 'file'}
        onOpenChange={open => setAsking(open ? 'file' : null)}
        title={TEXT.newFileTitle}
        label={TEXT.pathInProject}
        initial={where}
        action={TEXT.create}
        run={async target => {
          await backend.call('file.create', { project: project.id, path: target, text: '' });
          done(TEXT.created(printable(target)));
          workspace.open(target);
        }}
      />
      <PathDialog
        open={asking === 'folder'}
        onOpenChange={open => setAsking(open ? 'folder' : null)}
        title={TEXT.newFolderTitle}
        label={TEXT.pathInProject}
        initial={where}
        action={TEXT.create}
        run={async target => {
          await backend.call('folder.create', { project: project.id, path: target.replace(/\/+$/, '') });
          done(TEXT.created(printable(target)));
        }}
      />
      {file && (
        <PathDialog
          open={asking === 'rename'}
          onOpenChange={open => setAsking(open ? 'rename' : null)}
          title={TEXT.renameTitle(printable(file))}
          label={TEXT.pathInProject}
          initial={file}
          action={TEXT.renameRun}
          run={async to => {
            if (to === file) return;
            await backend.call('file.rename', { project: project.id, from: file, to });
            done(TEXT.renamed(printable(file), printable(to)));
            if (file === path) go(workspace.placeOf(to));
          }}
        />
      )}
      {file && trash && (
        <DeleteFileDialog
          path={file}
          open={asking === 'delete'}
          onOpenChange={open => setAsking(open ? 'delete' : null)}
          onDelete={async () => {
            await backend.call('file.delete', { project: project.id, path: file });
            done(TEXT.deleted(printable(file)));
            if (file === path) go(workspace.placeOf());
          }}
        />
      )}
    </div>
  );
};

const DeleteFileDialog = ({
  path,
  open,
  onOpenChange,
  onDelete,
}: {
  path: string;
  open: boolean;
  onOpenChange(open: boolean): void;
  onDelete(): Promise<void>;
}): ReactElement => {
  const [problem, setProblem] = useState<Said | null>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) setProblem(null);
        onOpenChange(next);
      }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{TEXT.deleteFileTitle(printable(path))}</DialogTitle>
          <DialogDescription>{TEXT.deleteFileBody}</DialogDescription>
        </DialogHeader>
        {problem && <SaidNote said={problem} kind="delete" />}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {TEXT.cancel}
          </Button>
          <Button
            variant="destructive"
            onClick={() =>
              onDelete().then(
                () => onOpenChange(false),
                (error: unknown) => setProblem(errorText(error, 'write')),
              )
            }>
            {TEXT.deleteRun}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
