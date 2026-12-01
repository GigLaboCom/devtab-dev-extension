/**
 * The page's own setting «Send diagnostics to the companion» (Settings → Projects & Companion; docs:
 * research/logging.md §3.6): Off — the default —, Errors, Warnings, Everything. One key in `chrome.storage.local`, read
 * by every part of the extension that keeps records for the companion (./session.ts) and by the Projects section that
 * sends them (src/projects/diagnostics). The companion decides for itself whether it accepts records and from which
 * level (`devtab log browser …`); what is sent is the stricter of the two.
 */
import type { BrowserLogAccepts } from '../../projects/api/types.gen';
import type { LogLevel } from '@extension/logger';

/** chrome.storage.local key. */
export const DIAGNOSTICS_KEY = 'diagnostics.send';

/** What the page sends: nothing, or records of this level and above. */
export type DiagnosticsLevel = 'off' | 'error' | 'warn' | 'debug';

/** The choices, in the order the setting lists them. */
export const DIAGNOSTICS_LEVELS: readonly DiagnosticsLevel[] = ['off', 'error', 'warn', 'debug'];

/** The default: nothing is kept or sent until the person says so. */
export const DIAGNOSTICS_DEFAULT: DiagnosticsLevel = 'off';

export const isDiagnosticsLevel = (value: unknown): value is DiagnosticsLevel =>
  typeof value === 'string' && (DIAGNOSTICS_LEVELS as readonly string[]).includes(value);

/** What the companion says it takes (`log.write`'s `level`, `companion.state.log.browser`), or `off`. */
export type CompanionLogLevel = BrowserLogAccepts;

const ORDER: readonly string[] = ['debug', 'info', 'warn', 'error'];

/** The lowest level that is sent — the stricter of the page's setting and the companion's word —; null: nothing is. */
export const thresholdOf = (send: DiagnosticsLevel, companion: CompanionLogLevel | null = null): LogLevel | null => {
  if (send === 'off' || companion === 'off') return null;
  if (companion === null) return send;
  return ORDER.indexOf(companion) > ORDER.indexOf(send) ? companion : send;
};

export interface DiagnosticsSetting {
  get(): Promise<DiagnosticsLevel>;
  set(level: DiagnosticsLevel): Promise<void>;
  /** Each change, from this page or another; the undo. */
  subscribe?(listener: (level: DiagnosticsLevel) => void): () => void;
}

type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/** Over an area of the extension's storage (or none: the default, nothing kept), and its change event. */
export const storedDiagnosticsSetting = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
  events?: () => StorageEvents | null,
): DiagnosticsSetting => {
  const get = async (): Promise<DiagnosticsLevel> => {
    try {
      const value = (await area()?.get(DIAGNOSTICS_KEY))?.[DIAGNOSTICS_KEY];
      return isDiagnosticsLevel(value) ? value : DIAGNOSTICS_DEFAULT;
    } catch {
      return DIAGNOSTICS_DEFAULT;
    }
  };
  return {
    get,
    async set(level) {
      if (!isDiagnosticsLevel(level)) return;
      try {
        await area()?.set({ [DIAGNOSTICS_KEY]: level });
      } catch {
        // the memory only
      }
    },
    subscribe(listener) {
      const target = events?.();
      if (!target) return () => undefined;
      const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
        if (name === 'local' && DIAGNOSTICS_KEY in changes) void get().then(listener);
      };
      target.addListener(on);
      return () => target.removeListener(on);
    },
  };
};

export const chromeDiagnosticsSetting = (): DiagnosticsSetting =>
  storedDiagnosticsSetting(
    () => (typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null),
    () => (typeof chrome !== 'undefined' && chrome.storage?.onChanged ? chrome.storage.onChanged : null),
  );

/** For the page's life only: tests, and a host without storage. */
export const memoryDiagnosticsSetting = (
  start: DiagnosticsLevel = DIAGNOSTICS_DEFAULT,
): DiagnosticsSetting & { readonly level: DiagnosticsLevel } => {
  let level = start;
  const listeners = new Set<(level: DiagnosticsLevel) => void>();
  return {
    get level() {
      return level;
    },
    get: () => Promise.resolve(level),
    set(next) {
      level = next;
      for (const listener of [...listeners]) listener(next);
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
