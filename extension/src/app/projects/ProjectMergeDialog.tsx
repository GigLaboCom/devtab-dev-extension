/**
 * «Merge another project into this…» (project-parts §4.8). First the project, chosen as in the switcher — a field that
 * filters by name and folder, the recent ones first, this one left out (`ProjectPick`, also «Add to a project…» of a
 * folder no project holds). Then what will happen, said before anything changes: the folders (this project keeps its own
 * and gets the other's it does not have), the links (how many come, how many are here already, how many do not fit),
 * whose name and mark stay, and that the other goes, its address leading here. The project whose page is open stays;
 * «Keep {other} instead» turns it round (the page then goes to the other). Nothing refuses: any two projects merge.
 */
import { switcherPlace, switcherRows } from './ProjectSwitcher';
import { TEXT, printable } from './text';
import { Button } from '@workspace/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { FolderGit2Icon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { SwitcherProject } from './ProjectSwitcher';
import type { RecentProject } from '@src/projects/recentProjects';
import type { KeyboardEvent, ReactElement } from 'react';

export interface ProjectPickProps {
  /** The project the list is for: left out of it. */
  current: string;
  projects: readonly SwitcherProject[];
  recent: readonly RecentProject[];
  /** The list's name. */
  label: string;
  onPick(id: string): void;
}

/** The projects as the switcher lists them, this one left out: a field, the rows, arrows and Enter. */
export const ProjectPick = ({ current, projects, recent, label, onPick }: ProjectPickProps): ReactElement => {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const field = useRef<HTMLInputElement | null>(null);
  useEffect(() => field.current?.focus(), []);
  const rows = switcherRows(current, projects, recent, query).filter(r => r.id !== current);
  const at = Math.min(active, Math.max(0, rows.length - 1));
  const optionId = (index: number): string => `${listId}-${index}`;
  const onKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!rows.length) return;
      event.preventDefault();
      setActive((at + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const row = rows[at];
      if (row) onPick(row.id);
    }
  };
  return (
    <div className="kit-projects-entity-pick" data-project-pick="">
      <div className="kit-palette-field">
        <input
          ref={field}
          className="kit-palette-input"
          type="text"
          role="combobox"
          aria-label={TEXT.switcher.search}
          aria-autocomplete="list"
          aria-expanded={rows.length > 0}
          aria-controls={listId}
          aria-activedescendant={rows.length > 0 ? optionId(at) : undefined}
          placeholder={TEXT.switcher.search}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={event => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKey}
        />
      </div>
      <div
        id={listId}
        role="listbox"
        tabIndex={-1}
        aria-label={label}
        className="kit-command-results kit-palette-results kit-projects-switcher-list">
        {rows.map((row, index) => (
          <div
            key={row.id}
            id={optionId(index)}
            role="option"
            aria-selected={index === at}
            tabIndex={-1}
            className="kit-command-result kit-projects-switcher-row"
            data-project={row.id}
            onMouseDown={e => e.preventDefault()}
            onMouseMove={() => index !== at && setActive(index)}
            onClick={() => onPick(row.id)}
            onKeyDown={() => undefined}>
            <FolderGit2Icon aria-hidden="true" className="kit-command-result-icon" />
            <span className="kit-projects-switcher-name">
              <span className="kit-command-result-title">{printable(row.name)}</span>
              <span className="kit-projects-switcher-path">{printable(switcherPlace(row))}</span>
            </span>
          </div>
        ))}
      </div>
      {rows.length === 0 && (
        <p className="kit-palette-empty" role="status">
          {query.trim() ? TEXT.switcher.noMatch(query.trim()) : TEXT.projectParts.noOther}
        </p>
      )}
    </div>
  );
};

export interface ProjectMergeDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  /** The project whose page is open: the one that stays, unless turned round. */
  project: { id: string; name: string };
  projects: readonly SwitcherProject[];
  recent: readonly RecentProject[];
  /** The project's name by its id. */
  nameOf(id: string): string;
  /** What merging `from` into `into` makes, line by line, before anything changes. */
  describe(into: string, from: string): Promise<readonly string[]>;
  /** Merges `from` into `into`; false — it could not be done (said in the dialog). */
  onMerge(into: string, from: string): Promise<boolean>;
}

export const ProjectMergeDialog = ({
  open,
  onOpenChange,
  project,
  projects,
  recent,
  nameOf,
  describe,
  onMerge,
}: ProjectMergeDialogProps): ReactElement => {
  const T = TEXT.projectParts;
  const [other, setOther] = useState<string | null>(null);
  const [swapped, setSwapped] = useState(false);
  const [lines, setLines] = useState<readonly string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Each time it opens: the choice again.
  useEffect(() => {
    if (!open) return;
    setOther(null);
    setSwapped(false);
    setFailed(false);
  }, [open]);
  const into = other === null ? null : swapped ? other : project.id;
  const from = other === null ? null : swapped ? project.id : other;
  useEffect(() => {
    if (into === null || from === null) return;
    let live = true;
    setLines(null);
    void describe(into, from).then(
      next => live && setLines(next),
      () => live && setLines([]),
    );
    return () => {
      live = false;
    };
    // `describe` reads the parts as they are now; asked again for another pair.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [into, from]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="kit-projects-entity-merge"
        data-project-merge=""
        data-step={into === null ? 'pick' : 'plan'}
        // The choice has no description of its own: the list says it.
        {...(into === null && { 'aria-describedby': undefined })}>
        {into === null || from === null ? (
          <>
            <DialogHeader>
              <DialogTitle>{T.mergeChoose(printable(project.name))}</DialogTitle>
            </DialogHeader>
            <ProjectPick
              current={project.id}
              projects={projects}
              recent={recent}
              label={T.mergeChoose(printable(project.name))}
              onPick={setOther}
            />
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{T.mergeTitle(printable(nameOf(from)), printable(nameOf(into)))}</DialogTitle>
            </DialogHeader>
            <ul className="kit-projects-entity-merge-lines" data-merge-lines="" aria-busy={lines === null}>
              {(lines ?? []).map(line => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <DialogDescription data-merge-goes="">{T.mergeGoes(printable(nameOf(from)))}</DialogDescription>
            <div className="kit-projects-entity-actions">
              <Button variant="link" size="sm" data-merge-swap="" disabled={busy} onClick={() => setSwapped(s => !s)}>
                {T.mergeSwap(printable(nameOf(from)))}
              </Button>
            </div>
            {failed && (
              <p className="kit-projects-note" data-tone="error" role="status">
                {T.notDone}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {TEXT.cancel}
              </Button>
              <Button
                disabled={busy || lines === null}
                data-merge-run=""
                onClick={() => {
                  setBusy(true);
                  setFailed(false);
                  void onMerge(into, from).then(done => {
                    setBusy(false);
                    if (done) onOpenChange(false);
                    else setFailed(true);
                  });
                }}>
                {T.mergeRun}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
