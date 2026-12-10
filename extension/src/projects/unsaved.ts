/**
 * Edits that could not be written before their editor was left — a conflict, a refusal, a write cut off, no companion
 * — kept until the file is opened again, the person drops them, or the page goes (docs: tasks/diff-edits.done.md).
 * In the page's memory only: a text that could not be written may hold a secret, and nothing here may put it on disk.
 * That is why a reload or a close of the tab asks first (`beforeunload`) while anything is kept or still being written.
 *
 * Each edit keeps the version it started from (`baseHash`): opened again, it meets a newer file as a conflict.
 */
import type { SaveState } from './autosave';

/** A text not written, with what its autosave needs to go on. */
export interface UnsavedEdit {
  text: string;
  baseHash: string;
  savedText: string;
  /** Why it was not written. */
  state: SaveState;
  /** The text of a write cut off by the connection's end; null without one. */
  cutText: string | null;
}

/** What an edit belongs to. */
export interface UnsavedPlace {
  key: string;
  /** Where it is, as the person reads it. */
  label: string;
  /** The file's name. */
  name: string;
  /** The page's address of it. */
  hash: string;
  /** The project that has to be there for the address to open it. */
  project?: string;
}

export interface KeptEdit extends UnsavedPlace, UnsavedEdit {}

export interface UnsavedEdits {
  keep(place: UnsavedPlace, edit: UnsavedEdit): void;
  /** The edit of a place, kept no more (it goes back into an editor, or the person dropped it). */
  take(key: string): KeptEdit | null;
  /** A new array after each change. */
  list(): readonly KeptEdit[];
  subscribe(listener: () => void): () => void;
  /** The editor of `key` was left and its edit is being written (or kept). */
  leaving(key: string, done: Promise<void>): void;
  /** Resolves once the editors of `key` left so far — of every file, without one — are done. Never rejects. */
  ready(key?: string): Promise<void>;
}

/** `win`: whose reload and close ask first; absent: nothing asks. */
export const createUnsavedEdits = (win?: Pick<Window, 'addEventListener' | 'removeEventListener'>): UnsavedEdits => {
  let kept: readonly KeptEdit[] = [];
  const leaves = new Map<Promise<void>, string>();
  const listeners = new Set<() => void>();
  const ask = (event: BeforeUnloadEvent): void => event.preventDefault();
  // Listened for only while there is something to lose.
  const guard = (): void => {
    if (kept.length || leaves.size) win?.addEventListener('beforeunload', ask);
    else win?.removeEventListener('beforeunload', ask);
  };
  const set = (next: readonly KeptEdit[]): void => {
    kept = next;
    guard();
    for (const listener of listeners) listener();
  };
  return {
    keep: (place, edit) => set([...kept.filter(k => k.key !== place.key), { ...place, ...edit }]),
    take(key) {
      const found = kept.find(k => k.key === key) ?? null;
      if (found) set(kept.filter(k => k !== found));
      return found;
    },
    list: () => kept,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    leaving(key, done) {
      const ended: Promise<void> = done
        .catch(() => undefined)
        .then(() => {
          leaves.delete(ended);
          guard();
        });
      leaves.set(ended, key);
      guard();
    },
    async ready(key) {
      await Promise.all([...leaves].filter(([, k]) => key === undefined || k === key).map(([p]) => p));
    },
  };
};

let page: UnsavedEdits | null = null;
/** The page's one store: it outlives the section, so an edit survives a visit to another one. */
export const pageUnsavedEdits = (): UnsavedEdits => (page ??= createUnsavedEdits(window));

export const unsavedKey = {
  project: (project: string, path: string): string => `project:${project}:${path}`,
  file: (id: string): string => `file:${id}`,
  scratch: (id: string): string => `scratch:${id}`,
};
