/**
 * When an edit of a project's file is written (Р22: no Save button; the companion's specification §8.6а): a pause of
 * `AUTOSAVE_DELAY_MS` after the last change, and at once when the person leaves the file, the section or the page, hides
 * the tab, the window loses focus, or presses ⌘S. One write of a file at a time: the next waits for the answer (it needs
 * the new hash) and carries the latest text, so no edit is lost and none goes out of order. A `conflict` — the file
 * changed on disk under an unsaved edit — stops the writes of this file until the person chooses (Р23): keep theirs
 * (write over, from the disk's hash) or take the disk's text. Without the companion the edit stays in the editor and
 * is written when it answers — but a write that was on its way when the connection ended (the companion stopped,
 * D51) is never repeated by itself: whether it reached the disk is not known, so it is said (`interrupted`) and waits
 * for the person's Save. Once the companion is back the page hands the disk's text to `reconcile`, which tells a write
 * that did reach the disk (saved) from one that did not (still said), and an edit that never left the page (written
 * now) from a disk someone else changed meanwhile (a conflict).
 *
 * No timers, no editor and no backend of its own: they come in, so the schedule is tested on the test's clock.
 */
import { isCompanionError } from './types';
import type { CompanionError } from './types';

export const AUTOSAVE_DELAY_MS = 1000;
/** Without the companion, the edit is tried again after this many pauses. */
const RETRY_FACTOR = 5;

/** What the person sees of the file: saved, waiting for the pause, being written, or not saved and why. */
export type SaveState =
  | { kind: 'saved' }
  | { kind: 'pending' }
  | { kind: 'saving' }
  | { kind: 'conflict'; currentHash: string }
  | { kind: 'offline' }
  /**
   * A write was on its way when the connection ended: not known to be written, not written again by itself. The edit
   * stays; the person's Save writes it (or, once the companion is back, the disk shows it was written).
   */
  | { kind: 'interrupted' }
  /** The companion refused the write (a secret, `.git`, a read-only project, …): the page says why by its code. */
  | { kind: 'refused'; error: CompanionError };

export interface AutosaveTimers {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export interface AutosaveOptions {
  delayMs?: number;
  /** The hash of the text the editor opened with. */
  baseHash: string;
  /** The text the editor opened with (an edit back to it writes nothing). */
  savedText: string;
  /**
   * The text is an edit not written before (src/projects/unsaved.ts), put back into the editor: it waits to be written
   * (`reconcile` with the disk says whether it may be), or — cut off, refused — stays so.
   */
  resume?: { state: SaveState; cutText: string | null };
  /** The editor's text now. */
  read(): Promise<string>;
  /** `file.save`: the new hash, or a rejection (`conflict` with the disk's hash). */
  save(
    text: string,
    baseHash: string,
    reason: 'auto' | 'explicit',
  ): Promise<{ hash: string; protected?: string | null }>;
  /** A text was written: the editor's baseline moves to it; `marked` names the rule when the file runs code. */
  onSaved?(text: string, hash: string, marked: string | null): void;
  onState?(state: SaveState): void;
  timers?: AutosaveTimers;
}

export interface Autosave {
  /** The editor's text changed: write it after the pause. */
  edited(): void;
  /** Write now (leaving, ⌘S); resolves when nothing is waiting any more. */
  flush(reason?: 'auto' | 'explicit'): Promise<void>;
  /** «Keep mine»: write the editor's text over the disk's, whose hash the conflict named. */
  keepMine(): Promise<void>;
  /** «Apply the external change»: the editor now holds the disk's text; nothing waits to be written. */
  takeDisk(text: string, hash: string): void;
  /**
   * The companion is back (a new connection): the file as it is on disk now and the editor's text (null: not known).
   * `kept` — nothing to show (an edit that never left the page is written now; one cut off stays said); `saved` — the
   * disk holds the editor's text (a write cut off had reached it); `disk` — nothing was unsaved and the disk moved on:
   * the caller shows the disk's text, which this schedule now holds; `conflict` — the disk changed under an unsaved
   * edit (the three choices).
   */
  reconcile(disk: { text: string; hash: string }, editorText: string | null): 'kept' | 'saved' | 'disk' | 'conflict';
  readonly state: SaveState;
  readonly baseHash: string;
  /** The text the file holds as far as this schedule knows (the last written or taken). */
  readonly savedText: string;
  /** The text of a write cut off by the connection's end; null without one. */
  readonly cutText: string | null;
  dispose(): void;
}

const browserTimers: AutosaveTimers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** Errors after which the edit is kept and written again later: the companion is away for a while. */
const AWAY = new Set(['server-restarting', 'rate-limited', 'paused', 'cancelled', 'internal', 'not-running']);
/** Refusals of this text, not of the file: the next edit tries again (a character the encoding holds, a shorter text). */
const OF_THE_TEXT = new Set(['not-encodable', 'too-large', 'disk-low']);

export const createAutosave = (options: AutosaveOptions): Autosave => {
  const delay = options.delayMs ?? AUTOSAVE_DELAY_MS;
  const timers = options.timers ?? browserTimers;
  let baseHash = options.baseHash;
  let savedText = options.savedText;
  const resume = options.resume;
  let state: SaveState = !resume
    ? { kind: 'saved' }
    : resume.state.kind === 'interrupted' || resume.state.kind === 'refused'
      ? resume.state
      : { kind: 'pending' };
  let dirty = !!resume;
  let timer: unknown = null;
  let running: Promise<void> | null = null;
  let disposed = false;
  // The text of a write cut off by the connection's end (it may or may not be on the disk).
  let cutText: string | null = resume?.cutText ?? null;

  const setState = (next: SaveState): void => {
    state = next;
    options.onState?.(next);
  };
  const stopTimer = (): void => {
    if (timer !== null) timers.clear(timer);
    timer = null;
  };
  const schedule = (): void => {
    stopTimer();
    timer = timers.set(() => {
      timer = null;
      void flush('auto');
    }, delay);
  };

  const writeOnce = async (reason: 'auto' | 'explicit'): Promise<void> => {
    dirty = false;
    let text: string;
    try {
      text = await options.read();
    } catch {
      // The editor cannot be asked now (it is loading): the edit still waits.
      dirty = true;
      if (!disposed) schedule();
      return;
    }
    if (text === savedText) {
      setState({ kind: 'saved' });
      return;
    }
    setState({ kind: 'saving' });
    try {
      const saved = await options.save(text, baseHash, reason);
      const { hash } = saved;
      baseHash = hash;
      savedText = text;
      cutText = null;
      options.onSaved?.(text, hash, saved.protected ?? null);
      setState(dirty ? { kind: 'pending' } : { kind: 'saved' });
    } catch (error) {
      dirty = true;
      if (isCompanionError(error, 'conflict')) {
        const currentHash = typeof error.data?.currentHash === 'string' ? error.data.currentHash : '';
        setState({ kind: 'conflict', currentHash });
      } else if (isCompanionError(error, 'not-running') && error.data?.interrupted === true) {
        // Sent, and the connection ended before the answer: never repeated by itself.
        cutText = text;
        stopTimer();
        setState({ kind: 'interrupted' });
      } else if (!isCompanionError(error) || AWAY.has(error.code)) {
        setState({ kind: 'offline' });
        // Tried again by itself after a while (what the companion asked to wait, when it said); the next edit sooner.
        const asked = isCompanionError(error) ? error.data?.retryAfterMs : undefined;
        stopTimer();
        timer = timers.set(
          () => {
            timer = null;
            void flush('auto');
          },
          typeof asked === 'number' && asked > 0 ? asked : delay * RETRY_FACTOR,
        );
      } else {
        setState({ kind: 'refused', error });
      }
    }
  };

  const takeDisk = (text: string, hash: string): void => {
    stopTimer();
    baseHash = hash;
    savedText = text;
    cutText = null;
    dirty = false;
    setState({ kind: 'saved' });
  };

  const flush = (reason: 'auto' | 'explicit' = 'auto'): Promise<void> => {
    stopTimer();
    if (disposed || state.kind === 'conflict') return running ?? Promise.resolve();
    // A write cut off goes again only when the person asks for it.
    if (state.kind === 'interrupted' && reason === 'auto') return running ?? Promise.resolve();
    if (state.kind === 'refused' && (!OF_THE_TEXT.has(state.error.code) || !dirty)) return running ?? Promise.resolve();
    if (state.kind === 'offline' && reason === 'auto' && running) return running;
    if (running) {
      // One write at a time: this one follows the write in flight and carries the newest text.
      return running.then(() => (dirty ? flush(reason) : undefined));
    }
    if (!dirty) return Promise.resolve();
    running = writeOnce(reason).finally(() => {
      running = null;
    });
    return running;
  };

  return {
    edited() {
      if (disposed) return;
      dirty = true;
      if (state.kind === 'conflict' || state.kind === 'interrupted') return;
      // A refusal of the file stays until it is opened again; one of the text is tried again with the new text.
      if (state.kind === 'refused' && !OF_THE_TEXT.has(state.error.code)) return;
      if (state.kind !== 'saving') setState({ kind: 'pending' });
      schedule();
    },
    flush,
    async keepMine() {
      if (state.kind !== 'conflict') return;
      baseHash = state.currentHash;
      // The disk moved on: whatever the editor holds now differs from it and is written.
      savedText = '\u0000';
      dirty = true;
      setState({ kind: 'pending' });
      await flush('explicit');
    },
    takeDisk,
    reconcile(disk, editorText) {
      // A write on its way decides by its own answer; a conflict waits for the person.
      if (disposed || running || state.kind === 'conflict') return 'kept';
      const editor = editorText ?? (dirty ? null : savedText);
      const unsaved = dirty || state.kind !== 'saved' || (editor !== null && editor !== savedText);
      if (disk.hash === baseHash) {
        // The disk is as this schedule last knew it: a write cut off did not reach it and stays said; an edit that
        // never left the page is written now.
        if (state.kind !== 'interrupted' && unsaved) void flush('auto');
        return 'kept';
      }
      if (editor !== null && disk.text === editor) {
        // The disk holds the editor's text: the write cut off had reached it.
        takeDisk(disk.text, disk.hash);
        return 'saved';
      }
      if (cutText !== null && disk.text === cutText) {
        // The write cut off reached the disk; what was typed after it is an edit of its own, written as usual.
        baseHash = disk.hash;
        savedText = disk.text;
        cutText = null;
        dirty = true;
        setState({ kind: 'pending' });
        schedule();
        return 'kept';
      }
      if (!unsaved) {
        takeDisk(disk.text, disk.hash);
        return 'disk';
      }
      stopTimer();
      dirty = true;
      setState({ kind: 'conflict', currentHash: disk.hash });
      return 'conflict';
    },
    get state() {
      return state;
    },
    get baseHash() {
      return baseHash;
    },
    get savedText() {
      return savedText;
    },
    get cutText() {
      return cutText;
    },
    dispose() {
      disposed = true;
      stopTimer();
    },
  };
};
