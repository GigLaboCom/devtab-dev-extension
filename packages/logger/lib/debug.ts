/**
 * Severity-gated logger, ported from @extension/logger debug.ts (chrome-extensions reference).
 *
 * Gate resolution order:
 *  1. an explicit setDebugMode(severity) call wins;
 *  2. otherwise dev detection: `process.env.NODE_ENV === 'development'` — vite statically
 *     replaces this literal at build time (dev builds run `vite build --mode development`), so
 *     no `process` reference survives into any bundle — or a
 *     `?debug` URL param;
 *  3. otherwise the prod default: WARN and above only.
 */
import { CONSOLE_SLOT, dispatch, hasRemoteSink, setLogSink } from './sink.js';
import type { LogLevel, LogSink } from './sink.js';

export const SEVERITY = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
  FATAL: 4,
} as const;

export type LogSeverity = (typeof SEVERITY)[keyof typeof SEVERITY];

let currentSeverity: LogSeverity | null = null;
let isDebugEnabled: boolean | null = null;

export const setDebugMode = (severity: LogSeverity): void => {
  currentSeverity = severity;
};

export const resetDebugMode = (): void => {
  currentSeverity = null;
  isDebugEnabled = null;
};

const detectDebugMode = (): boolean => {
  const isDev = process.env.NODE_ENV === 'development';
  const hasDebugParam =
    typeof window !== 'undefined' &&
    typeof window.location !== 'undefined' &&
    new URLSearchParams(window.location.search).has('debug');
  return isDev || hasDebugParam;
};

const checkMode = (requestedSeverity: LogSeverity): boolean => {
  if (currentSeverity !== null) return requestedSeverity >= currentSeverity;
  if (isDebugEnabled === null) isDebugEnabled = detectDebugMode();
  if (isDebugEnabled) return true;
  return requestedSeverity >= SEVERITY.WARN;
};

const TAGS: Record<LogSeverity, string> = {
  [SEVERITY.DEBUG]: '[DEBUG]',
  [SEVERITY.INFO]: '[INFO]',
  [SEVERITY.WARN]: '[WARN]',
  [SEVERITY.ERROR]: '[ERROR]',
  [SEVERITY.FATAL]: '[FATAL]',
};

const LEVEL_OF: Record<LogSeverity, LogLevel> = {
  [SEVERITY.DEBUG]: 'debug',
  [SEVERITY.INFO]: 'info',
  [SEVERITY.WARN]: 'warn',
  [SEVERITY.ERROR]: 'error',
  [SEVERITY.FATAL]: 'error',
};
const SEVERITY_OF: Record<LogLevel, LogSeverity> = {
  debug: SEVERITY.DEBUG,
  info: SEVERITY.INFO,
  warn: SEVERITY.WARN,
  error: SEVERITY.ERROR,
};
const CONSOLE: Record<LogSeverity, (...args: unknown[]) => void> = {
  [SEVERITY.DEBUG]: (...a) => console.debug(...a),
  [SEVERITY.INFO]: (...a) => console.info(...a),
  [SEVERITY.WARN]: (...a) => console.warn(...a),
  [SEVERITY.ERROR]: (...a) => console.error(...a),
  [SEVERITY.FATAL]: (...a) => console.error(...a),
};

export interface DebugLogger {
  log: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
  fatal: (...args: unknown[]) => void;
  /**
   * An event, for the console and for the sinks that keep or send records: a constant English sentence and scalar
   * fields — `debug.event('warn', 'projects.autosave', 'save retried', { attempt: 2, code })`. `cat` defaults to the
   * logger's scope.
   */
  event: (level: LogLevel, cat: string | null, msg: string, fields?: Readonly<Record<string, unknown>>) => void;
}

/**
 * The default `LogSink`: the console, gated as before (`setDebugMode`, the build, `?debug`). A call's own arguments are
 * printed as they came; an event as its sentence and its fields.
 */
export const consoleSink: LogSink = {
  write(entry) {
    const severity = entry.fatal ? SEVERITY.FATAL : SEVERITY_OF[entry.level];
    if (!checkMode(severity)) return;
    const scope = entry.scope ?? entry.event?.cat;
    const prefix = scope ? `${TAGS[severity]} [${scope}]` : TAGS[severity];
    const event = entry.event;
    CONSOLE[severity](prefix, ...(entry.args ?? (event ? [event.msg, ...(event.fields ? [event.fields] : [])] : [])));
  },
};
setLogSink(CONSOLE_SLOT, consoleSink);

const emit = (severity: LogSeverity, scope: string | undefined, args: unknown[]): void => {
  // Nothing but the console, and the console drops it: nothing to hand on.
  if (!hasRemoteSink() && !checkMode(severity)) return;
  dispatch({
    t: Date.now(),
    level: LEVEL_OF[severity],
    ...(severity === SEVERITY.FATAL && { fatal: true }),
    ...(scope !== undefined && { scope }),
    args,
  });
};

/**
 * Scoped logger factory (addition over the reference, which only had severity tags): tags every
 * line with the execution context, e.g. createDebug('app:compare'). Every call goes to the sinks in force (./sink.ts):
 * the console as before, and whatever keeps or sends records — which makes a record of it without the arguments'
 * content (./record.ts).
 */
export const createDebug = (scope?: string): DebugLogger => ({
  log: (...args) => emit(SEVERITY.DEBUG, scope, args),
  info: (...args) => emit(SEVERITY.INFO, scope, args),
  warn: (...args) => emit(SEVERITY.WARN, scope, args),
  error: (...args) => emit(SEVERITY.ERROR, scope, args),
  fatal: (...args) => emit(SEVERITY.FATAL, scope, args),
  event: (level, cat, msg, fields) => {
    if (!hasRemoteSink() && !checkMode(SEVERITY_OF[level])) return;
    dispatch({
      t: Date.now(),
      level,
      ...(scope !== undefined && { scope }),
      event: { ...(cat !== null && { cat }), msg, ...(fields && { fields }) },
    });
  },
});

/** Unscoped default logger, same shape as the reference's `debug` export. */
export const debug: DebugLogger = createDebug();
