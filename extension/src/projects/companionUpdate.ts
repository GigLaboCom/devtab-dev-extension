/**
 * The companion's update as the page sees it (the companion's update specification §5.4): `update.status` and its event
 * `update.changed`, `update.check`, `update.restart`, and `companion.restarting`. The page reads the state, asks for a
 * check now, and asks for the restart into the version the companion already downloaded and checked — the one it would
 * install by itself. It never changes how the companion updates (mode, channel, source): those are shown with the
 * `devtab` command that changes them. A companion whose `welcome.methods` lacks these methods has no update the page can
 * see: found by its methods, never by its version number. Nothing here asks the network: the companion does.
 *
 * Every answer is taken only in the contract's shape: a field in another shape is left out (as ./companionReport.ts
 * does), never guessed.
 */
import { CONTRACT_METHODS } from './api/types.gen';
import { isCompanionError } from './types';

/** The methods of the update; all three, or the page offers nothing. */
export const UPDATE_METHODS = ['update.status', 'update.check', 'update.restart'] as const;

/** Whether a companion offers the update to the page (`welcome.methods`). */
export const offersUpdates = (methods: readonly string[] | undefined): boolean =>
  !!methods && UPDATE_METHODS.every(m => methods.includes(m));

/** The command that updates a companion that knows its update; an older one is installed anew over itself. */
export const UPDATE_COMMAND = 'devtab update';

/**
 * The methods a companion of any age leaves out for a reason of its own: no Trash to delete to, the page's records not
 * accepted, a system where a window comes forward without help.
 */
const LEFT_OUT_AT_ANY_AGE: ReadonlySet<string> = new Set(['file.delete', 'log.write', 'page.bringForward']);

/** The methods without which nothing the person uses is off: no reason to ask them to update. */
const NOTHING_IS_OFF_WITHOUT: ReadonlySet<string> = new Set(['profile.setBrowser']);

/**
 * Whether a companion is older than what this extension can use: a method of the contract is missing from it, and with
 * the method something the person could do.
 */
export const isOlderCompanion = (methods: readonly string[] | undefined): boolean =>
  !!methods &&
  CONTRACT_METHODS.some(m => !LEFT_OUT_AT_ANY_AGE.has(m) && !NOTHING_IS_OFF_WITHOUT.has(m) && !methods.includes(m));

export type UpdateMode = 'auto' | 'notify' | 'off';

/** What holds a ready version back (`update.status.waitsFor`). */
export interface UpdateWaits {
  sessions: number;
  git: number;
  confirmation: boolean;
  pageActive: boolean;
}

export interface UpdateTakenBack {
  version: string;
  reason: string;
  atMs: number;
}

/** `update.status` (and the data of `update.changed`). */
export interface UpdateStatus {
  running: string;
  mode: UpdateMode;
  modeFrom: string;
  channel: string;
  channelFrom: string;
  source: string;
  sourceFrom: string;
  /** `found`, `downloading`, `ready`, `installing`; absent while no newer version is known. */
  state?: string;
  version?: string;
  versionSource?: string;
  waitsFor?: UpdateWaits;
  checkedMs?: number;
  checkedSource?: string;
  failedMs?: number;
  never?: string;
  unavailable?: string;
  takenBack: readonly UpdateTakenBack[];
  restartable: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object';
const word = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined);
const time = (value: unknown): number | undefined =>
  Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : undefined;
const count = (value: unknown): number =>
  Number.isSafeInteger(value) && (value as number) > 0 ? (value as number) : 0;
const MODES: readonly UpdateMode[] = ['auto', 'notify', 'off'];

const waitsOf = (raw: unknown): UpdateWaits | undefined =>
  isRecord(raw)
    ? {
        sessions: count(raw.sessions),
        git: count(raw.git),
        confirmation: raw.confirmation === true,
        pageActive: raw.pageActive === true,
      }
    : undefined;

/** The status from what the companion said, each field only in the contract's shape; null when it is not one. */
export const updateStatusOf = (raw: unknown): UpdateStatus | null => {
  if (!isRecord(raw)) return null;
  const running = word(raw.running);
  const mode = MODES.find(m => m === raw.mode);
  if (!running || !mode) return null;
  const takenBack = Array.isArray(raw.takenBack)
    ? raw.takenBack.flatMap(t => {
        if (!isRecord(t)) return [];
        const version = word(t.version);
        const reason = word(t.reason);
        const atMs = time(t.atMs);
        return version && reason && atMs !== undefined ? [{ version, reason, atMs }] : [];
      })
    : [];
  const optional = <K extends keyof UpdateStatus>(key: K, value: UpdateStatus[K] | undefined) =>
    value === undefined ? {} : { [key]: value };
  return {
    running,
    mode,
    modeFrom: word(raw.modeFrom) ?? 'default',
    channel: word(raw.channel) ?? 'stable',
    channelFrom: word(raw.channelFrom) ?? 'default',
    source: word(raw.source) ?? 'auto',
    sourceFrom: word(raw.sourceFrom) ?? 'default',
    ...optional('state', word(raw.state)),
    ...optional('version', word(raw.version)),
    ...optional('versionSource', word(raw.versionSource)),
    ...optional('waitsFor', waitsOf(raw.waitsFor)),
    ...optional('checkedMs', time(raw.checkedMs)),
    ...optional('checkedSource', word(raw.checkedSource)),
    ...optional('failedMs', time(raw.failedMs)),
    ...optional('never', word(raw.never)),
    ...optional('unavailable', word(raw.unavailable)),
    takenBack,
    restartable: raw.restartable === true,
  };
};

/** Whether a ready version waits for something only the person may end: sessions running programs, a git operation, a
 * confirmation (not the page's own typing, which the restart the person asks for does not wait for). */
export const holdsForThePerson = (waits: UpdateWaits | undefined): boolean =>
  !!waits && (waits.sessions > 0 || waits.git > 0 || waits.confirmation);

/** What the page calls the companion through: the connected client. */
export interface UpdateCaller {
  call(method: string, params: unknown): Promise<unknown>;
}

/** `update.status`; null when the answer is not one. */
export const readUpdate = async (caller: UpdateCaller): Promise<UpdateStatus | null> =>
  updateStatusOf(await caller.call('update.status', {}).catch(() => null));

/** What a check found, as the page says it. */
export type CheckOutcome =
  | { kind: 'newer'; version: string; never?: string }
  | { kind: 'none'; running: string }
  | { kind: 'failed' }
  | { kind: 'refused'; code: string }
  | { kind: 'later'; retryAfterMs: number }
  | { kind: 'error'; message: string };

/** `update.check`. */
export const checkUpdate = async (caller: UpdateCaller): Promise<CheckOutcome> => {
  let answer: unknown;
  try {
    answer = await caller.call('update.check', {});
  } catch (error) {
    if (isCompanionError(error, 'rate-limited'))
      return { kind: 'later', retryAfterMs: time(error.data?.retryAfterMs) ?? 0 };
    return { kind: 'error', message: error instanceof Error ? error.message : String(error) };
  }
  const checked = isRecord(answer) ? answer : {};
  const version = word(checked.version);
  switch (checked.verdict) {
    case 'newer':
      return version
        ? { kind: 'newer', version, ...(word(checked.never) && { never: word(checked.never) }) }
        : { kind: 'failed' };
    case 'nothing-newer':
      return { kind: 'none', running: word(checked.running) ?? '' };
    case 'refused':
      return { kind: 'refused', code: word(checked.refusal) ?? 'refused' };
    default:
      return { kind: 'failed' };
  }
};

/** What `update.restart` did. */
export type RestartOutcome =
  | { kind: 'restarting'; version: string }
  | { kind: 'busy'; waitsFor: UpdateWaits }
  | { kind: 'unavailable'; reason: string }
  | { kind: 'error'; message: string };

/** `update.restart`; `endBusySessions` only after the person said yes in the page's own window. */
export const restartUpdate = async (caller: UpdateCaller, endBusySessions: boolean): Promise<RestartOutcome> => {
  try {
    const answer = await caller.call('update.restart', endBusySessions ? { endBusySessions: true } : {});
    const version = isRecord(answer) ? word(answer.version) : undefined;
    return version ? { kind: 'restarting', version } : { kind: 'error', message: 'not an answer of update.restart' };
  } catch (error) {
    if (isCompanionError(error, 'update-unavailable')) {
      const reason = word(error.data?.reason) ?? 'failed';
      const waitsFor = waitsOf(error.data?.waitsFor);
      return reason === 'busy' && waitsFor ? { kind: 'busy', waitsFor } : { kind: 'unavailable', reason };
    }
    return { kind: 'error', message: error instanceof Error ? error.message : String(error) };
  }
};

/** A restart the page was told of (`companion.restarting`), and how it ended. */
export type Restart =
  | { phase: 'updating'; to: string }
  | { phase: 'updated'; to: string }
  | { phase: 'not-updated'; to: string; running: string };

/** The version `companion.restarting` names, when the event is that one. */
export const restartingTo = (event: { name: string; data?: unknown }): string | null =>
  event.name === 'companion.restarting' && isRecord(event.data) && event.data.reason === 'update'
    ? (word(event.data.to) ?? null)
    : null;

/**
 * How long the page waits for how a restart ended: the companion's own limits for leaving, putting the version in,
 * hearing from it and taking it back add up to less, but for a system that answers none of them. Some ends leave no
 * word (the version was not put in at all): this is how the page comes to say so.
 */
export const RESTART_LIMIT_MS = 300_000;

/** A restart being followed: into which version, from which, and when the page was told (the same computer's clock). */
export interface FollowedRestart {
  to: string;
  before: string | undefined;
  at: number;
}

/**
 * How a restart ended, from the version that answers and the versions the companion says it took back; null while it
 * goes on. The version before may answer for a moment in an update that succeeds — the system or the browser's relay
 * starts it again before the programs are changed — so its answer alone ends nothing: the new version taken back since
 * does, or the limit passed (`late`).
 */
export const restartEnded = (
  { to, before, at }: FollowedRestart,
  running: string,
  takenBack: readonly UpdateTakenBack[] = [],
  late = false,
): Restart | null => {
  if (running === to) return { phase: 'updated', to };
  const goesOn = before === undefined || running === before;
  if (goesOn && !late && !takenBack.some(t => t.version === to && t.atMs >= at)) return null;
  return { phase: 'not-updated', to, running };
};
