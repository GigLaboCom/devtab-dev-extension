/**
 * The provider `disk` (D59; D58 — the default): the scratches are files in the companion's folder of scratches, and the
 * page reaches them only by the companion's methods `scratch.*` (the contract's
 * ../api/companion-api-v1/methods/scratch.*.schema.json; ./diskWire.ts) and only by the companion's `id`, never by a
 * path. The one module that knows their wire. The calls go through the page's backend (over the worker's one
 * connection, ../backend.ts): a method the companion's `welcome` does not list is refused there and never sent, and `unavailable()`
 * asks the same list — and the connection —, so the engine waits (`no-companion`, `not-offered`) instead of failing.
 *
 * A text is written from the version it was read at (`baseVersion`, an opaque string compared only for equality): one
 * changed meanwhile — in another tab, by another program in the folder — is `conflict` with the version on disk now,
 * and nothing is written. A new name or language alone is `scratch.rename` (the file's extension follows the language;
 * the text and its version stay); with a text, both go in one `scratch.write`.
 *
 * Limits: the most scratches is the companion's (`welcome.limits.maxScratches`, checked before a new one is asked for,
 * and said again by `too-many-scratches`); a text above its `maxScratchBytes` is refused before it is sent, as the
 * companion would (`too-large`); a name is one the copy made by the companion's rules (./store.ts `parseName`,
 * `nameProblem`), cut to its `maxScratchNameChars`, so none the page sends is refused.
 *
 * Each change in the folder — by a page, the companion's menu bar, the terminal or another program — is the companion's
 * event `scratch.changed` (D63), where its `welcome.events` names it: told to the engine with the scratch's state, and
 * the engine then asks no more on a timer (`pushes()`). An older companion sends none: the engine lists the folder
 * every period, as before.
 *
 * A companion that keeps scratches by browser profile (../profiles.ts) lists this profile's: `scope()` is its id. Until
 * the person has said which profile this browser is, and while the companion cannot read which holds what, the provider
 * cannot be reached and no list is asked for.
 *
 * What `scratch.*` lacks for sync is said in tasks/scratch-replica.done.md: no way to name the new scratch's id (the
 * copy's id and the companion's differ for a scratch made in the browser), no `baseVersion` on delete and rename.
 */
import { SCRATCH_ID, SCRATCH_METHODS, summaryOf, textOf } from './diskWire';
import { SCRATCH_NAME_MAX, limitName, nameProblem } from './store';
import { awaitsProfile, companionShown } from '../backend';
import { isCompanionError } from '../types';
import type { ProjectBackend } from '../backend';
import type { ScratchMethod, ScratchSummary } from './diskWire';
import type {
  ProviderAnswer,
  RemoteChangeSaid,
  RemoteScratch,
  RemoteText,
  ScratchSyncProvider,
  ScratchUnavailable,
} from './provider';
import type { ScratchRefusal } from './store';

/** What the provider needs of the page's backend. */
export type ScratchBackend = Pick<ProjectBackend, 'call' | 'capabilities' | 'status' | 'onState' | 'subscribe'>;

/** The companion's event of a scratch that changed in its folder (D63). */
export const SCRATCH_CHANGED = 'scratch.changed';

const nullableText = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** What `scratch.changed` says, or null when it is not in the contract's shape. */
export const changeOf = (data: unknown): RemoteChangeSaid | null => {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const { id, deleted, version, name, language } = data as Record<string, unknown>;
  if (typeof id !== 'string' || !SCRATCH_ID.test(id) || typeof deleted !== 'boolean') return null;
  return deleted
    ? { id, deleted, version: null, name: null, language: null }
    : { id, deleted, version: nullableText(version), name: nullableText(name), language: nullableText(language) };
};

const unreadable = (method: ScratchMethod): Error =>
  new Error(`the companion answered ${method} in a shape this page does not read`);

/** A scratch as a provider lists it, from the companion's summary. */
const remoteOf = (summary: ScratchSummary): RemoteScratch => ({
  id: summary.id,
  name: summary.name,
  language: summary.language,
  version: summary.version,
  modifiedMs: summary.modified,
  bytes: summary.size,
});

const utf8Bytes = (text: string): number => new TextEncoder().encode(text).length;

export const diskProvider = (backend: ScratchBackend): ScratchSyncProvider => {
  const limits = () => backend.capabilities().scratchLimits ?? {};
  const nameMax = (): number => Math.min(SCRATCH_NAME_MAX, limits().nameChars ?? SCRATCH_NAME_MAX);

  /** A refusal of the companion as the provider says it; `conflict` with the version on disk now. */
  const answerOf = <T>(error: unknown): ProviderAnswer<T> => {
    if (isCompanionError(error, 'conflict')) {
      const current = error.data?.currentVersion;
      return { ok: false, conflict: typeof current === 'string' ? current : '' };
    }
    if (isCompanionError(error, 'not-found')) return { ok: false, refused: { kind: 'missing' } };
    if (isCompanionError(error, 'too-many-scratches')) {
      const limit = error.data?.limit;
      const most = Number.isSafeInteger(limit) ? (limit as number) : limits().most;
      if (most !== undefined) return { ok: false, refused: { kind: 'too-many', max: most } };
    }
    // `disk-low`, `paused`, `rate-limited`, no connection: said in the companion's words.
    return { ok: false, refused: { kind: 'failed', message: error instanceof Error ? error.message : String(error) } };
  };

  /** The name the page sends: by the companion's rules (the copy made it so), within its announced length. */
  const sendable = (name: string): string | ScratchRefusal => {
    const cut = limitName(name, nameMax());
    return nameProblem(cut, nameMax())
      ? { kind: 'failed', message: `the name “${name}” is not one the companion keeps` }
      : cut;
  };
  /** A text above the companion's bytes: refused here, as it would be there. */
  const bigText = (text: string): ScratchRefusal | null => {
    const max = limits().bytes;
    const bytes = max === undefined ? 0 : utf8Bytes(text);
    return max !== undefined && bytes > max ? { kind: 'too-large', max, chars: text.length } : null;
  };

  const summarized = (answer: unknown, method: ScratchMethod): RemoteScratch => {
    const summary = summaryOf(answer);
    if (!summary) throw unreadable(method);
    return remoteOf(summary);
  };

  const list = async (): Promise<RemoteScratch[]> => {
    const answer: unknown = await backend.call('scratch.list', {});
    if (!Array.isArray(answer)) throw unreadable('scratch.list');
    const seen = new Set<string>();
    return answer.flatMap(entry => {
      const summary = summaryOf(entry);
      if (!summary || seen.has(summary.id)) return [];
      seen.add(summary.id);
      return [remoteOf(summary)];
    });
  };
  const read = async (id: string): Promise<RemoteText | null> => {
    // Not an id the companion gives: none on disk.
    if (!SCRATCH_ID.test(id)) return null;
    try {
      const answer = textOf(await backend.call('scratch.read', { id }));
      if (!answer) throw unreadable('scratch.read');
      return { ...remoteOf(answer), text: answer.text };
    } catch (error) {
      if (isCompanionError(error, 'not-found')) return null;
      throw error;
    }
  };

  return {
    id: 'disk',
    unavailable(): ScratchUnavailable | null {
      const status = backend.status();
      if (awaitsProfile(status.state))
        return status.connecting ? 'connecting' : (status.state as 'profile-choice' | 'profile-unavailable');
      if (!companionShown(status)) return status.connecting ? 'connecting' : 'no-companion';
      const { methods, demo } = backend.capabilities();
      if (demo) return 'no-companion';
      if (SCRATCH_METHODS.every(m => methods.includes(m))) return null;
      // Connected, the companion's `welcome` not here yet.
      return status.connecting ? 'connecting' : 'not-offered';
    },
    scope: () => backend.status().profile?.id ?? null,
    list,
    read,
    async create({ name, language, text }) {
      const { most } = limits();
      try {
        if (most !== undefined && (await list()).length >= most)
          return { ok: false, refused: { kind: 'too-many', max: most } };
        const big = bigText(text);
        if (big) return { ok: false, refused: big };
        const sent = sendable(name);
        if (typeof sent !== 'string') return { ok: false, refused: sent };
        return {
          ok: true,
          value: summarized(await backend.call('scratch.write', { name: sent, language, text }), 'scratch.write'),
        };
      } catch (error) {
        return answerOf(error);
      }
    },
    async write(id, baseVersion, change) {
      if (!SCRATCH_ID.test(id)) return { ok: false, refused: { kind: 'missing' } };
      const name = change.name === undefined ? undefined : sendable(change.name);
      if (name !== undefined && typeof name !== 'string') return { ok: false, refused: name };
      try {
        if (change.text === undefined) {
          // A new name or language alone: the text and its version stay.
          if (name === undefined && change.language === undefined)
            throw new Error('nothing to change in a scratch on disk');
          const current = name ?? (await read(id))?.name;
          if (current === undefined) return { ok: false, refused: { kind: 'missing' } };
          const answer = await backend.call('scratch.rename', {
            id,
            name: current,
            ...(change.language !== undefined && { language: change.language }),
          });
          return { ok: true, value: summarized(answer, 'scratch.rename') };
        }
        const big = bigText(change.text);
        if (big) return { ok: false, refused: big };
        const answer = await backend.call('scratch.write', {
          id,
          baseVersion,
          text: change.text,
          ...(name !== undefined && { name }),
          ...(change.language !== undefined && { language: change.language }),
        });
        return { ok: true, value: summarized(answer, 'scratch.write') };
      } catch (error) {
        return answerOf(error);
      }
    },
    async remove(id) {
      try {
        if (SCRATCH_ID.test(id)) await backend.call('scratch.delete', { id });
      } catch (error) {
        // Gone already: what was asked for is so.
        if (!isCompanionError(error, 'not-found')) return answerOf(error);
      }
      return { ok: true, value: null };
    },
    subscribe(listener) {
      const undoState = backend.onState(() => listener());
      const undoEvent = backend.subscribe(null, event => {
        if (event.name !== SCRATCH_CHANGED) return;
        const said = changeOf(event.data);
        if (said) listener(said);
      });
      return () => {
        undoState();
        undoEvent();
      };
    },
    pushes: () => backend.capabilities().events?.includes(SCRATCH_CHANGED) === true,
  };
};
