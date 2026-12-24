/**
 * Removing a project with folders asks first (project-entity §4.4): the project, its mark, its links and settings leave
 * this browser; nothing in its folders changes. A folder may be in several projects, so each folder has its own box —
 * «Also remove {folder} from the companion» (`project.remove`: it leaves the companion's list, its history stays, adding
 * it again brings it back). A companion that keeps projects by browser profile takes it from this profile only, and the
 * box says so (`byProfile`). A box is ticked when no other project holds the folder (removing the project then is what
 * «Remove…» always did) and clear when others do, named under it; the person ticks or clears any. A refusal of the
 * companion is said in the dialog. When the project keeps links in this browser (project-links), one more sentence says
 * they go too. A folder's box is active only while its own backend is shown (demo-projects §4.8): the demo never forgets
 * a companion's folder, nor the companion one of the demo.
 */
import { errorText } from './errors';
import { SaidNote } from './SaidNote';
import { TEXT, nameList, printable } from './text';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { useEffect, useId, useState } from 'react';
import type { Said } from './errors';
import type { ReactElement } from 'react';

/** A folder of the project being removed. */
export interface RemoveProjectFolder {
  /** The companion's id of it. */
  id: string;
  /** Its name as the companion lists it (its id when not known). */
  name: string;
  /** The other projects that hold it, by name. */
  others: readonly string[];
  /**
   * Whether the backend it is of is the one shown now (demo-projects §4.8: the demo's folder while the demo is shown,
   * a companion's while the companion is connected); false — its box is clear and inactive. Absent: as `canForget`.
   */
  forgettable?: boolean;
}

/** Whether this folder's box can be ticked now. */
const forgettable = (folder: RemoveProjectFolder, canForget: boolean): boolean =>
  canForget && folder.forgettable !== false;

export interface RemoveProjectDialogProps {
  /** The project's name, printable. */
  name: string;
  open: boolean;
  onOpenChange(open: boolean): void;
  folders: readonly RemoveProjectFolder[];
  /** Whether the companion can forget a folder now; false — the boxes are clear and inactive. */
  canForget: boolean;
  /** The companion keeps projects by browser profile: a folder is removed from this one. */
  byProfile?: boolean;
  /** Removes the project, and these folders from the companion. */
  onRemove(forget: readonly string[]): Promise<void>;
  /** How many links the project keeps in this browser; absent or none: not said. */
  projectLinkCount?: number;
}

/** The boxes as the dialog opens: ticked where no other project holds the folder. */
const ticked = (folders: readonly RemoveProjectFolder[], canForget: boolean): ReadonlySet<string> =>
  new Set(folders.filter(f => forgettable(f, canForget) && f.others.length === 0).map(f => f.id));

export const RemoveProjectDialog = ({
  name,
  open,
  onOpenChange,
  folders,
  canForget,
  byProfile = false,
  onRemove,
  projectLinkCount,
}: RemoveProjectDialogProps): ReactElement => {
  const T = TEXT.projectEntity;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Said | null>(null);
  const [forget, setForget] = useState<ReadonlySet<string>>(() => ticked(folders, canForget));
  const id = useId();
  // Each time it opens: the boxes as the folders stand now.
  useEffect(() => {
    if (open) setForget(ticked(folders, canForget));
    // The folders as they stand when it opens; a change while it is open keeps the person's ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) setProblem(null);
        onOpenChange(next);
      }}>
      <DialogContent data-remove-project="">
        <DialogHeader>
          <DialogTitle>{T.removeTitle(name)}</DialogTitle>
          <DialogDescription>{T.removeBody}</DialogDescription>
          {!!projectLinkCount && (
            <p className="cn-dialog-description" data-remove-project-links="">
              {TEXT.removeProjectLinks(projectLinkCount)}
            </p>
          )}
        </DialogHeader>
        <ul className="kit-projects-entity-folders" data-remove-project-folders="">
          {folders.map((folder, i) => (
            <li key={folder.id} className="kit-projects-entity-folder" data-remove-folder={folder.id}>
              <Checkbox
                id={`${id}-${i}`}
                checked={forget.has(folder.id)}
                disabled={!forgettable(folder, canForget) || busy}
                onCheckedChange={on =>
                  setForget(now => {
                    const next = new Set(now);
                    if (on === true) next.add(folder.id);
                    else next.delete(folder.id);
                    return next;
                  })
                }
              />
              <span>
                <label htmlFor={`${id}-${i}`}>
                  {(byProfile ? T.removeFolderHere : T.removeFolder)(printable(folder.name))}
                </label>
                {folder.others.length > 0 && (
                  <span className="kit-projects-entity-note" data-also-in="">
                    {T.alsoIn(nameList(folder.others.map(printable)))}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
        {problem && <SaidNote said={problem} kind="remove" />}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {TEXT.cancel}
          </Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setProblem(null);
              onRemove(folders.filter(f => forget.has(f.id) && forgettable(f, canForget)).map(f => f.id)).then(
                () => {
                  setBusy(false);
                  onOpenChange(false);
                },
                (error: unknown) => {
                  setBusy(false);
                  setProblem(errorText(error, 'remove'));
                },
              );
            }}>
            {TEXT.removeProjectRun}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export interface ProjectRemoveProps {
  /** The project's name, printable. */
  name: string;
  /** Its folders; none — it is removed at once, «Undo» brings it back (`onRemoveAtOnce`). */
  folders: readonly RemoveProjectFolder[];
  /** Whether the companion can forget a folder now. */
  canForget: boolean;
  /** The companion keeps projects by browser profile (`RemoveProjectDialogProps.byProfile`). */
  byProfile?: boolean;
  /** Why «Remove…» is inactive (a companion that cannot remove, none connected); null — it is active. */
  inactive: string | null;
  /** The project with folders removed, and these folders from the companion. */
  onRemove(forget: readonly string[]): Promise<void>;
  /** The project without a folder removed, at once. */
  onRemoveAtOnce(): void;
  projectLinkCount?: number;
}

/**
 * «Remove» of a project without a folder — at once, no question: «Undo» gives everything back — and «Remove…» of one with
 * folders, which asks (`RemoveProjectDialog`).
 */
export const ProjectRemove = ({
  name,
  folders,
  canForget,
  byProfile,
  inactive,
  onRemove,
  onRemoveAtOnce,
  projectLinkCount,
}: ProjectRemoveProps): ReactElement => {
  const [removing, setRemoving] = useState(false);
  if (folders.length === 0)
    return (
      <Button variant="ghost" size="sm" data-project-remove="" onClick={onRemoveAtOnce}>
        {TEXT.projectEntity.remove}
      </Button>
    );
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-haspopup="dialog"
        data-project-remove=""
        disabled={inactive !== null}
        title={inactive ?? undefined}
        onClick={() => setRemoving(true)}>
        {TEXT.removeProject}
      </Button>
      <RemoveProjectDialog
        name={name}
        open={removing}
        onOpenChange={setRemoving}
        folders={folders}
        canForget={canForget}
        {...(byProfile && { byProfile })}
        onRemove={onRemove}
        {...(projectLinkCount !== undefined && { projectLinkCount })}
      />
    </>
  );
};
