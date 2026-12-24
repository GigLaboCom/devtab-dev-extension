/**
 * «Add a folder…» of a project (project-parts §4.2) — any project, whatever folders it has: the companion's folders in
 * three parts. «Folders not in a project» — no project holds them (the ones the person took away among them); «Folders
 * in other projects» — each with the projects it is in: «Add» makes it this project's too, and the others keep it; the
 * folders this project has already — said, with no button (a state, not a refusal). A folder in exactly one other
 * project, a project with nothing of its own (made of the folder, never named, no links), has a box under it, ticked:
 * «Also remove the project {project} — it has nothing but this folder» — that project goes into this one (its address
 * leads here). Then the folders of other browser profiles (`known`, ./KnownFolders.tsx), where the companion keeps
 * projects by profile. Above them all: «Choose a folder…» (`first`, ./ChooseFolder.tsx), where the companion can show the
 * system's window. Below: «Add a folder by its path…», the dialog of the list's «Add a folder…».
 *
 * The folders and their paths are the companion's: without it, nothing can be added and the dialog says so.
 */
import { TEXT, nameList, printable } from './text';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@workspace/ui/dialog';
import { FolderPlusIcon } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';

/** A folder as the companion lists it. */
export interface DialogFolder {
  id: string;
  name: string;
  path: string;
}

/** A project that holds a folder, as the dialog names it. */
export interface DialogHolder {
  id: string;
  name: string;
  /** How many folders it holds. */
  folders: number;
}

export interface ProjectFolderDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  /** The project folders are added to. */
  project: { id: string; name: string; folders: readonly string[] };
  /** The companion's folders now; null — no companion: nothing can be added. */
  folders: readonly DialogFolder[] | null;
  /** The other projects that hold a folder. */
  holders(folder: string): readonly DialogHolder[];
  /** Whether a project has something of its own (made here, named by the person, links): it is never offered to go. */
  keeps(project: string): Promise<boolean>;
  /** Adds the folder; `absorb` — the folder-only project that goes into this one. */
  onAdd(folder: string, absorb: string | null): Promise<void>;
  /** «Choose a folder…» (./ChooseFolder.tsx); absent: the companion has no window for it. */
  first?: ReactNode;
  /** The folders of other browser profiles (./KnownFolders.tsx); absent: none, or a companion without profiles. */
  known?: ReactNode;
  /** «Add a folder by its path…». */
  onByPath(): void;
}

type Row = DialogFolder & { holders: readonly DialogHolder[] };

export const ProjectFolderDialog = ({
  open,
  onOpenChange,
  project,
  folders,
  holders,
  keeps,
  onAdd,
  first,
  known,
  onByPath,
}: ProjectFolderDialogProps): ReactElement => {
  const T = TEXT.projectParts;
  const id = useId();
  const [busy, setBusy] = useState(false);
  // The folder-only projects of the folders in one other project, and whether each box is ticked.
  const [lone, setLone] = useState<ReadonlyMap<string, string>>(new Map());
  /** The projects as they stood when it opened, once read (their boxes known): the dialog's `data-holders-read`. */
  const [readFor, setReadFor] = useState<string | null>(null);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const rows: Row[] = (folders ?? []).map(f => ({ ...f, holders: holders(f.id).filter(h => h.id !== project.id) }));
  const here = rows.filter(r => project.folders.includes(r.id));
  const free = rows.filter(r => !project.folders.includes(r.id) && r.holders.length === 0);
  const elsewhere = rows.filter(r => !project.folders.includes(r.id) && r.holders.length > 0);
  const lonely = elsewhere
    .filter(r => r.holders.length === 1 && r.holders[0]!.folders === 1)
    .map(r => `${r.id}:${r.holders[0]!.id}`);
  // Each time it opens: which folder-only projects have nothing of their own (their boxes ticked).
  const lonelyKey = lonely.join(',');
  useEffect(() => {
    if (!open) return;
    let live = true;
    void (async () => {
      const found = new Map<string, string>();
      for (const pair of lonelyKey ? lonelyKey.split(',') : []) {
        const [folder, holder] = pair.split(':') as [string, string];
        if (!(await keeps(holder).catch(() => true))) found.set(folder, holder);
      }
      if (!live) return;
      setLone(found);
      setTicked(new Set(found.keys()));
      setReadFor(lonelyKey);
    })();
    return () => {
      live = false;
      setReadFor(null);
    };
    // The projects as they stand when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lonelyKey]);
  const add = (folder: string): void => {
    setBusy(true);
    const row = rows.find(r => r.id === folder);
    const holder = row?.holders.length === 1 ? row.holders[0]!.id : null;
    const absorb = ticked.has(folder) && holder !== null && lone.get(folder) === holder ? holder : null;
    void onAdd(folder, absorb).finally(() => {
      setBusy(false);
      onOpenChange(false);
    });
  };
  const connected = folders !== null;
  const row = (folder: Row, state: 'free' | 'elsewhere' | 'here'): ReactElement => (
    <li key={folder.id} className="kit-projects-entity-folder" data-dialog-folder={folder.id} data-state={state}>
      <span className="kit-projects-entity-folder-text">
        <span className="kit-projects-entity-folder-name">{printable(folder.name)}</span>
        <span className="kit-projects-entity-folder-path" title={printable(folder.path)}>
          {printable(folder.path)}
        </span>
        {state === 'elsewhere' && (
          <span className="kit-projects-entity-note" data-in-projects="">
            {T.inProjects(nameList(folder.holders.map(h => printable(h.name))))}
          </span>
        )}
        {state === 'here' && (
          <span className="kit-projects-entity-note" data-in-this-project="">
            {T.inThisProject}
          </span>
        )}
      </span>
      {state !== 'here' && (
        <Button
          variant="outline"
          size="sm"
          disabled={busy || !connected}
          data-add-folder={folder.id}
          aria-label={`${T.add} ${printable(folder.name)}`}
          onClick={() => add(folder.id)}>
          {T.add}
        </Button>
      )}
      {state === 'elsewhere' && folder.holders.length === 1 && lone.get(folder.id) === folder.holders[0]!.id && (
        <span className="kit-projects-entity-folder-absorb" data-absorb={lone.get(folder.id)}>
          <Checkbox
            id={`${id}-${folder.id}`}
            checked={ticked.has(folder.id)}
            disabled={busy}
            onCheckedChange={on =>
              setTicked(now => {
                const next = new Set(now);
                if (on === true) next.add(folder.id);
                else next.delete(folder.id);
                return next;
              })
            }
          />
          <label htmlFor={`${id}-${folder.id}`}>{T.absorb(printable(folder.holders[0]!.name))}</label>
        </span>
      )}
    </li>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="kit-projects-entity-folder-dialog"
        data-project-folder-dialog=""
        data-holders-read={readFor === lonelyKey ? '' : undefined}
        // With the companion the folders say it all: no description of its own.
        {...(connected && { 'aria-describedby': undefined })}>
        <DialogHeader>
          <DialogTitle>{T.addFolderTitle(printable(project.name))}</DialogTitle>
          {!connected && <DialogDescription data-needs-companion="">{T.needsCompanion}</DialogDescription>}
        </DialogHeader>
        {connected && first}
        {connected && !first && !known && free.length + elsewhere.length === 0 && (
          <p className="kit-projects-note" data-no-folders="">
            {T.noFolders}
          </p>
        )}
        {free.length > 0 && (
          <section aria-labelledby={`${id}-free`} data-folders="free">
            <h3 id={`${id}-free`} className="kit-projects-group-title">
              {T.foldersFree}
            </h3>
            <ul className="kit-projects-entity-folders">{free.map(f => row(f, 'free'))}</ul>
          </section>
        )}
        {elsewhere.length + here.length > 0 && (
          <section aria-labelledby={`${id}-elsewhere`} data-folders="elsewhere">
            <h3 id={`${id}-elsewhere`} className="kit-projects-group-title">
              {T.foldersElsewhere}
            </h3>
            <ul className="kit-projects-entity-folders">
              {elsewhere.map(f => row(f, 'elsewhere'))}
              {here.map(f => row(f, 'here'))}
            </ul>
          </section>
        )}
        {connected && known}
        <div className="kit-projects-entity-actions">
          <Button
            variant="outline"
            size="sm"
            disabled={busy || !connected}
            title={connected ? undefined : T.needsCompanion}
            data-add-by-path=""
            onClick={() => {
              onOpenChange(false);
              onByPath();
            }}>
            <FolderPlusIcon aria-hidden="true" />
            {T.byPath}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
