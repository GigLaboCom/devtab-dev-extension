/**
 * What every part of the extension does for its diagnostics (docs: research/logging.md §3.6, stage Л4): its records go
 * to the session area for the companion (./session.ts) — through the logger's `remote` slot, which the Projects page
 * takes over while it sends its records itself —, and an error nobody caught, or a promise rejected with nobody to
 * hear it, becomes a record of level `error` (`uncaught error`, `unhandled rejection`: the error's name and message,
 * the script's file name and line — no stack). The browser prints those in the console itself; the record goes only
 * to the sinks that keep or send records.
 *
 * Loaded after the page's first paint where the page has a budget (the main page, the menu): nothing of it is in their
 * first load.
 */
import { sessionLogSink } from './session';
import { chromeDiagnosticsSetting } from './setting';
import { sendEntry, setLogSink } from '@extension/logger';
import type { LogContext } from './ring';
import type { SessionArea } from './session';
import type { DiagnosticsSetting } from './setting';
import type { LogEntry } from '@extension/logger';

/** The slot of the sinks that keep or send records: one in force per page. */
export const REMOTE_SLOT = 'remote';

/** The events a page or a worker gives for what nobody caught. */
type ErrorTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

const fileOf = (url: unknown): string | undefined =>
  typeof url === 'string' && url ? (url.split(/[?#]/)[0]!.split('/').pop() ?? undefined) : undefined;

const errorFields = (error: unknown): Record<string, unknown> => {
  if (typeof error !== 'object' || error === null) return { reasonType: typeof error };
  const { name, message } = error as { name?: unknown; message?: unknown };
  return {
    errorName: typeof name === 'string' ? name : 'Error',
    ...(typeof message === 'string' && { errorMessage: message }),
  };
};

/**
 * The entry of an uncaught error (an `ErrorEvent`) or an unhandled rejection (its `reason`): the error's name and
 * message, the script's file name and line — no stack. Its record (`recordOf`) cleans and cuts them.
 */
export const uncaughtEntry = (event: Event, t: number = Date.now()): LogEntry => {
  if ('reason' in event)
    return {
      t,
      level: 'error',
      event: { cat: 'uncaught', msg: 'unhandled rejection', fields: errorFields(event.reason) },
    };
  const e = event as ErrorEvent;
  const file = fileOf(e.filename);
  return {
    t,
    level: 'error',
    event: {
      cat: 'uncaught',
      msg: 'uncaught error',
      fields: {
        ...errorFields(e.error ?? { name: 'Error', message: e.message }),
        ...(file && { file }),
        ...(Number.isSafeInteger(e.lineno) && e.lineno > 0 && { line: e.lineno }),
      },
    },
  };
};

/** Hears what nobody caught on `target` and hands it to the sinks that keep or send records; the undo. */
export const catchUncaught = (target: ErrorTarget): (() => void) => {
  const heard = (event: Event): void => sendEntry(uncaughtEntry(event));
  target.addEventListener('error', heard);
  target.addEventListener('unhandledrejection', heard);
  return () => {
    target.removeEventListener('error', heard);
    target.removeEventListener('unhandledrejection', heard);
  };
};

export interface DiagnosticsDeps {
  ctx: LogContext;
  /** Where records wait: chrome.storage.session. */
  area: SessionArea;
  setting?: DiagnosticsSetting;
  /** What nobody caught is heard here: the page's `window`, the worker's `self`. */
  target: ErrorTarget;
  /** Hears when the page goes away, to write what waits (a page; a worker has none). */
  leaving?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
}

/** Sets a part up; the undo. */
export const installDiagnostics = (deps: DiagnosticsDeps): (() => void) => {
  const sink = sessionLogSink({ ctx: deps.ctx, area: deps.area, setting: deps.setting ?? chromeDiagnosticsSetting() });
  // Under whatever the page put there already: the Projects section's own sending, when it was quicker to load.
  const unset = setLogSink(REMOTE_SLOT, sink, true);
  const uncaught = catchUncaught(deps.target);
  const leave = (): void => void sink.flush();
  deps.leaving?.addEventListener('pagehide', leave);
  return () => {
    deps.leaving?.removeEventListener('pagehide', leave);
    uncaught();
    unset();
    sink.dispose();
  };
};

/** The part's diagnostics over Chrome's storage, or nothing where there is none (a page opened outside the extension). */
export const installChromeDiagnostics = (
  ctx: LogContext,
  target: ErrorTarget,
  leaving?: DiagnosticsDeps['leaving'],
): (() => void) => {
  if (typeof chrome === 'undefined' || !chrome.storage?.session) return () => undefined;
  return installDiagnostics({ ctx, area: chrome.storage.session, target, ...(leaving && { leaving }) });
};
