/**
 * What a connected companion reports of its own settings, as Settings → Projects & Companion shows them: its `welcome`
 * (version, server, limits) and two calls the Projects section already makes — `companion.state` and `locations.list`,
 * each only when the `welcome` lists it. Nothing is asked that could change anything, and nothing is guessed: a field
 * the companion does not send, or sends in another shape, is left out, and the page leaves its line out with it.
 */
import { LOG_WRITE } from './diagnostics/logWrite';
import type { CompanionConnection } from './connection';
import type { BrowserLogAccepts } from './diagnostics/logWrite';
import type { TrustedLocation } from './types';

export interface CompanionReport {
  /** The companion's version (`welcome.companion`). */
  companion: string;
  /** The pinned server's version (`welcome.server`). */
  server?: string;
  /** The server's state (`companion.state.server.state`): running, restarting, refused. */
  serverState?: string;
  /** Trusted folders (`locations.list`); absent: not offered, or not answered. */
  folders?: readonly TrustedLocation[];
  /** Files that run by themselves (`companion.state.openFiles.executes`). */
  executes?: 'edit' | 'read';
  /** How deleting from the page happens (`companion.state.deletePolicy`). */
  deletePolicy?: 'trash' | 'unavailable';
  /** Whether writing is paused (`companion.state.paused`). */
  paused?: boolean;
  /** The environment for git hooks (`companion.state.env`): when captured (ms, null: never) and its PATH. */
  environment?: { capturedAt: number | null; path: readonly string[] };
  /** Problems the companion names (`companion.state.problems`). */
  problems?: readonly string[];
  /**
   * Whether it accepts diagnostics from the browser: `welcome.methods` lists `log.write` (./diagnostics/logWrite.ts),
   * and up to which level (`companion.state.log.browser`: `off`, or the most detail it takes). Absent: a companion that
   * knows nothing of them (neither the method nor the field — older than `log.write`).
   */
  browserLog?: { accepts: boolean; level?: Exclude<BrowserLogAccepts, 'off'> };
  /**
   * How long and how much local history it keeps for every project without its own (`companion.state.history`):
   * working days, bytes per project in each of its two stores, and how many projects have their own. Absent: a
   * companion older than the setting.
   */
  history?: { days: number; maxBytes: number; ownProjects: number };
  /** The limits worth showing (`welcome.limits`). */
  limits: { maxTextBytes?: number; maxOpenFiles?: number };
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object';
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(v => typeof v === 'string');

const folderOf = (raw: unknown): TrustedLocation | null =>
  isRecord(raw) &&
  typeof raw.name === 'string' &&
  typeof raw.displayPath === 'string' &&
  (raw.mode === 'write' || raw.mode === 'read-only') &&
  Number.isSafeInteger(raw.projects)
    ? (raw as unknown as TrustedLocation)
    : null;

/** The report from what the companion said: each field only in the contract's shape. */
export const reportOf = (
  welcome: { companion: string; server?: unknown; limits?: unknown; methods?: unknown },
  state: unknown,
  locations: unknown,
): CompanionReport => {
  const limits = isRecord(welcome.limits) ? welcome.limits : {};
  const s = isRecord(state) ? state : {};
  const openFiles = isRecord(s.openFiles) ? s.openFiles : {};
  const env = isRecord(s.env) ? s.env : undefined;
  const server = isRecord(s.server) ? s.server : {};
  const history = isRecord(s.history) ? s.history : undefined;
  const folders = Array.isArray(locations) ? locations.map(folderOf) : undefined;
  const offersLog = isStrings(welcome.methods) && welcome.methods.includes(LOG_WRITE);
  const browser = isRecord(s.log) ? s.log.browser : undefined;
  const level: NonNullable<CompanionReport['browserLog']>['level'] =
    browser === 'debug' || browser === 'info' || browser === 'warn' || browser === 'error' ? browser : undefined;
  const browserLog =
    offersLog || browser === 'off' || level
      ? { accepts: offersLog && browser !== 'off', ...(offersLog && level && { level }) }
      : undefined;
  return {
    companion: welcome.companion,
    ...(typeof welcome.server === 'string' && welcome.server && { server: welcome.server }),
    ...(typeof server.state === 'string' && { serverState: server.state }),
    ...(folders && folders.every(f => f !== null) && { folders: folders as TrustedLocation[] }),
    ...((openFiles.executes === 'edit' || openFiles.executes === 'read') && { executes: openFiles.executes }),
    ...((s.deletePolicy === 'trash' || s.deletePolicy === 'unavailable') && { deletePolicy: s.deletePolicy }),
    ...(typeof s.paused === 'boolean' && { paused: s.paused }),
    ...(env &&
      isStrings(env.path) &&
      (env.capturedAt === null || env.capturedAt === undefined || isCount(env.capturedAt)) && {
        environment: { capturedAt: (env.capturedAt as number | null | undefined) ?? null, path: env.path },
      }),
    ...(isStrings(s.problems) && { problems: s.problems }),
    ...(browserLog && { browserLog }),
    ...(history &&
      isCount(history.days) &&
      isCount(history.maxBytes) &&
      Number.isSafeInteger(history.ownProjects) &&
      (history.ownProjects as number) >= 0 && {
        history: { days: history.days, maxBytes: history.maxBytes, ownProjects: history.ownProjects as number },
      }),
    limits: {
      ...(isCount(limits.maxTextBytes) && { maxTextBytes: limits.maxTextBytes }),
      ...(isCount(limits.maxOpenFiles) && { maxOpenFiles: limits.maxOpenFiles }),
    },
  };
};

/**
 * Reads the report from the connected companion; null when it is not connected. A call that fails leaves its part
 * out (the line is absent, not guessed); the rest stands.
 */
export const readCompanion = async (
  connection: Pick<CompanionConnection, 'client' | 'welcome'>,
): Promise<CompanionReport | null> => {
  let client;
  try {
    client = await connection.client();
  } catch {
    return null;
  }
  const welcome = connection.welcome() ?? client.welcome;
  const offers = (method: string): boolean => welcome.methods.includes(method);
  const ask = (method: string): Promise<unknown> =>
    offers(method) ? client.call(method, {}).catch(() => undefined) : Promise.resolve(undefined);
  const [state, locations] = await Promise.all([ask('companion.state'), ask('locations.list')]);
  return reportOf(welcome, state, locations);
};
