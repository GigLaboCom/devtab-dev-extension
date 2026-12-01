/**
 * Seam `LogSink` (D13; docs: research/logging.md §3.6): where the records of the logger go. The default is the console
 * (`consoleSink`, ./debug.ts), gated as before: everything in a development build or with `?debug`, warnings and above
 * otherwise. A composition root adds others — the Projects section a sink that sends to the companion, every other part
 * of the extension one that keeps records in the browser's session storage — each for as long as it lives.
 *
 * Sinks stand in slots: one per slot is in force, the last one set; `setLogSink` gives back the undo that takes it out
 * again, and the slot's previous sink is in force again. So a part that sends records itself (Projects) replaces the
 * page's own keeping of them while it is open, and nothing is written twice.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * One call of the logger as it came: a sink that stays on the page (the console) prints it, a sink that keeps or sends
 * records makes a record of it first (`recordOf`, ./record.ts) — so the shaping of records is not in the code of a page
 * that only prints to its console.
 */
export interface LogEntry {
  /** When (ms since the epoch). */
  t: number;
  level: LogLevel;
  fatal?: boolean;
  /** The logger's scope (`createDebug(scope)`). */
  scope?: string;
  /** A call with free arguments, as they came (`debug.warn('load the plans', error)`). */
  args?: readonly unknown[];
  /** An event (`debug.event(…)`, what nobody caught): its category (default: from the scope), sentence and fields. */
  event?: { cat?: string; msg: string; fields?: Readonly<Record<string, unknown>> };
}

export interface LogSink {
  /** One entry. Never throws: a sink that cannot write drops it. */
  write(entry: LogEntry): void;
}

/** The slot of the console; a sink of another slot is one that keeps or sends records (`remote`). */
export const CONSOLE_SLOT = 'console';

const slots = new Map<string, LogSink[]>();

/**
 * Puts `sink` in force in `slot`, in place of the one there; the undo takes it out again. `under`: below the sinks
 * already there instead — a part's own default, which one set before it (or after it, from a part loaded sooner) keeps
 * replacing.
 */
export const setLogSink = (slot: string, sink: LogSink, under = false): (() => void) => {
  const stack = slots.get(slot) ?? [];
  if (under) stack.unshift(sink);
  else stack.push(sink);
  slots.set(slot, stack);
  return () => {
    const at = stack.lastIndexOf(sink);
    if (at >= 0) stack.splice(at, 1);
    if (!stack.length && slots.get(slot) === stack) slots.delete(slot);
  };
};

/** Whether a sink other than the console is in force: only then is a record built for a call the console drops. */
export const hasRemoteSink = (): boolean => [...slots.keys()].some(slot => slot !== CONSOLE_SLOT);

/** Hands an entry to the sink in force of each slot (`console: false` — every slot but the console's). */
export const dispatch = (entry: LogEntry, console = true): void => {
  for (const [slot, stack] of slots) {
    if (!console && slot === CONSOLE_SLOT) continue;
    const sink = stack[stack.length - 1];
    try {
      sink?.write(entry);
    } catch {
      // A sink's failure loses its record, never the caller's work.
    }
  }
};

/** An entry for the sinks that keep or send records, not the console: what the page's own error handlers write. */
export const sendEntry = (entry: LogEntry): void => dispatch(entry, false);
