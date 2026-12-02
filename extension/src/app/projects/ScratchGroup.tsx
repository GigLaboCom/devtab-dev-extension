/**
 * The «Scratches» group on the Projects section's home (D34), next to the list of projects — as IntelliJ shows
 * «Scratches and Consoles» under the projects in its tree. A scratch is a file of no project.
 *
 * Making one is IntelliJ's «New Scratch File»: «New scratch…» (or its shortcut, from any page: D38) opens the page's
 * language popup (./LanguagePicker.tsx — all the editor's languages, the one the last scratch was made in offered and
 * chosen), then the scratch opens at once, named `scratch.<extension>` (`scratch_1`, … when taken); it is renamed
 * afterwards. The popup belongs to the page (ProjectsPage.tsx), so the shortcut opens the same one wherever it is
 * pressed; at the limit of scratches it says so and nothing is made. The list is by name, as a tree lists files; each
 * one has its delete button, which asks first.
 *
 * Where they are kept (D58) is said under the title: on disk by the companion, in Chrome sync (with how much of its room
 * is used), or in this browser — and, when the place chosen in Settings cannot be had now, that they are kept in this
 * browser meanwhile and why. Scratches kept in another place that can be had now are counted, one line a place, with
 * «Move here»: the one way they move (./../../projects/scratch/move.ts — copied, read back, then deleted there; a copy
 * refused leaves the original where it was, and says why).
 */
import { DeleteScratchDialog } from './DeleteScratchDialog';
import { TEXT, formatSize, formatTime, printable, scratchRefusal } from './text';
import { routeHash } from '../route';
import { labelOf } from '@src/compare/languages';
import { moveScratches } from '@src/projects/scratch/move';
import { fileName } from '@src/projects/scratch/store';
import { Button } from '@workspace/ui/button';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { KeyHint } from '../shell/sectionKeys';
import type { ScratchesNow } from './useScratches';
import type { ScratchInfo, ScratchList, ScratchPlace, ScratchRoom, ScratchStore } from '@src/projects/scratch/store';
import type { ReactElement } from 'react';

export interface ScratchGroupProps {
  /** Where scratches are kept now (./useScratches.ts). */
  scratches: ScratchesNow;
  /** «New scratch…»: the page opens its language popup. */
  onNew(): void;
  /** The tooltip of «New scratch…» with its key now. */
  newHint?: KeyHint;
}

type Note = { text: string; tone: 'error' | 'success' };

/** The hint under the title: where the scratches in force are kept. */
const hintOf = (place: ScratchPlace | null, store: ScratchStore | null): string =>
  place === 'disk'
    ? TEXT.scratchesHintDisk
    : place === 'sync'
      ? TEXT.scratchesHintSync
      : store && !store.keeps
        ? TEXT.scratchesNotKept
        : TEXT.scratchesHint;

export const ScratchGroup = ({ scratches, onNew, newHint }: ScratchGroupProps): ReactElement => {
  const { store, place, unavailable, others } = scratches;
  const [list, setList] = useState<ScratchList | null>(null);
  const [room, setRoom] = useState<ScratchRoom | null>(null);
  const [elsewhere, setElsewhere] = useState<{ place: ScratchPlace; store: ScratchStore; count: number }[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [moving, setMoving] = useState<ScratchPlace | null>(null);
  const [deleting, setDeleting] = useState<ScratchInfo | null>(null);
  const [reads, setReads] = useState(0);

  useEffect(() => {
    setList(null);
    setRoom(null);
    if (!store) return;
    let live = true;
    store.list().then(
      next => live && setList(next),
      () => live && setList({ scratches: [], lastLanguage: 'text' }),
    );
    void store.room?.().then(next => live && setRoom(next));
    return () => {
      live = false;
    };
  }, [store, reads]);

  useEffect(() => {
    let live = true;
    void Promise.all(
      others.map(other =>
        other.store.list().then(
          l => ({ ...other, count: l.scratches.length }),
          () => ({ ...other, count: 0 }),
        ),
      ),
    ).then(counted => live && setElsewhere(counted.filter(c => c.count > 0)));
    return () => {
      live = false;
    };
  }, [others, reads]);

  const reload = useCallback(() => setReads(n => n + 1), []);

  const remove = async (scratch: ScratchInfo): Promise<void> => {
    setDeleting(null);
    if (!store) return;
    const done = await store.remove(scratch.id);
    setProblem(done.ok ? null : scratchRefusal(done.refused));
    reload();
  };

  const moveHere = async (from: { place: ScratchPlace; store: ScratchStore }): Promise<void> => {
    if (!store) return;
    setMoving(from.place);
    setNotes([]);
    try {
      const report = await moveScratches(from.store, store);
      setNotes([
        ...(report.moved.length ? [{ text: TEXT.scratchesMoved(report.moved.length), tone: 'success' as const }] : []),
        ...report.left.map(({ scratch, refused }) => ({
          text: TEXT.scratchNotMoved(printable(fileName(scratch)), scratchRefusal(refused)),
          tone: 'error' as const,
        })),
        ...report.doubled.map(({ scratch, refused }) => ({
          text: TEXT.scratchDoubled(printable(fileName(scratch)), scratchRefusal(refused)),
          tone: 'error' as const,
        })),
      ]);
    } finally {
      setMoving(null);
      reload();
    }
  };

  return (
    <section
      className="kit-projects-home-part"
      aria-labelledby="scratches-title"
      data-scratch-place={place ?? undefined}
      data-scratch-unavailable={unavailable}>
      <h2 id="scratches-title" className="kit-projects-part-title">
        {TEXT.scratchesTitle}
      </h2>
      <p className="kit-projects-part-hint">{hintOf(place, store)}</p>
      {unavailable && unavailable !== 'connecting' && (
        <p className="kit-projects-part-hint" data-scratch-fallback={unavailable}>
          {TEXT.scratchesFallback[unavailable]}
        </p>
      )}
      {room && (
        <p className="kit-projects-part-hint" data-scratch-room="">
          {TEXT.scratchesRoom(formatSize(room.usedBytes), formatSize(room.maxBytes))}
        </p>
      )}
      <div className="kit-projects-scratch-new">
        <Button size="sm" aria-haspopup="dialog" disabled={!list} onClick={onNew} {...newHint}>
          <PlusIcon aria-hidden="true" />
          {TEXT.newScratch}
        </Button>
      </div>
      {elsewhere.map(other => (
        <div key={other.place} className="kit-projects-scratch-elsewhere" data-scratches-in={other.place}>
          <span className="kit-projects-part-hint">{TEXT.scratchesElsewhere(other.count, other.place)}</span>
          <Button
            size="sm"
            variant="outline"
            disabled={!store || moving !== null}
            title={TEXT.moveScratchesTitle(other.place)}
            onClick={() => void moveHere(other)}>
            {TEXT.moveScratchesHere}
          </Button>
        </div>
      ))}
      {notes.map(note => (
        <p key={note.text} className="kit-projects-note" data-tone={note.tone} role="status">
          {note.text}
        </p>
      ))}
      {problem && (
        <p className="kit-projects-note" data-tone="error" role="status">
          {problem}
        </p>
      )}
      {list && list.scratches.length === 0 && <p className="kit-projects-part-hint">{TEXT.noScratches}</p>}
      {list && list.scratches.length > 0 && (
        <ul className="kit-projects-list" aria-label={TEXT.scratchesTitle}>
          {list.scratches.map(scratch => {
            const name = printable(fileName(scratch));
            return (
              <li key={scratch.id} className="kit-projects-scratch">
                <a
                  className="kit-projects-item"
                  href={routeHash({ section: 'projects', scratch: scratch.id })}
                  data-language={scratch.language}>
                  <span className="kit-projects-item-name">{name}</span>
                  <span className="kit-projects-item-path">{labelOf(scratch.language)}</span>
                  <span className="kit-projects-item-meta">{TEXT.scratchEdited(formatTime(scratch.updatedMs))}</span>
                </a>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={TEXT.deleteScratchOf(name)}
                  title={TEXT.deleteScratchOf(name)}
                  onClick={() => setDeleting(scratch)}>
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <DeleteScratchDialog
        scratch={deleting}
        inBrowser={!place || place === 'local'}
        onCancel={() => setDeleting(null)}
        onDelete={s => void remove(s)}
      />
    </section>
  );
};
