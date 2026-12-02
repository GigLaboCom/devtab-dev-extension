/**
 * `ScratchStore` on disk, through the companion (D58, the place `disk` — the default): the scratches are files in the
 * companion's folder of scratches, and the page reaches them only by the companion's methods `scratch.*`
 * (./diskWire.ts — a DRAFT until the companion's contract has them) and only by the companion's `id`, never by a path.
 * The one module that knows their wire. The calls go through the page's backend (the section's one port,
 * ../backend.ts): a method the companion's `welcome` does not list is refused there and never sent, and `offered()`
 * asks the same list, so the factory (./factory.ts) falls back to the extension's storage where the companion does
 * not keep scratches.
 *
 * What the seam asks that the draft has no method for is made from the five: a new language is a write of the same
 * text under the new language (the file's extension follows it); a rename that types a known extension is such a write
 * too. Each text is written from the version it was read at (`baseVersion`): one changed meanwhile — in another tab,
 * by another program in the folder — is refused (`conflict`) and nothing is written. The versions and the last text
 * this page read or wrote are kept in memory, per scratch. The page's own limits stand (the text's length,
 * `SCRATCH_MAX_CHARS`); the number of scratches and a text's bytes are the companion's, said by its refusals.
 *
 * `chars` of a listed scratch is the companion's `size` (bytes) until the page has read its text.
 */
import { SCRATCH_METHODS, summaryOf, textOf, writtenOf } from './diskWire';
import {
  SCRATCH_DEFAULT_LANGUAGE,
  SCRATCH_MAX_CHARS,
  SCRATCH_MAX_COUNT,
  byName,
  freeName,
  knownLanguage,
  newName,
  parseName,
  seedName,
} from './store';
import { isCompanionError } from '../types';
import type { ProjectBackend } from '../backend';
import type { ScratchParams, ScratchMethod } from './diskWire';
import type { ScratchInfo, ScratchList, ScratchRefusal, ScratchResult, ScratchStore } from './store';

/** What the store needs of the page's backend. */
export type ScratchBackend = Pick<ProjectBackend, 'call' | 'capabilities'>;

export interface DiskScratches extends ScratchStore {
  /** Whether the companion behind the backend keeps scratches now (its `welcome` lists all five methods). */
  offered(): boolean;
}

interface Known {
  info: ScratchInfo;
  version: string;
  /** The text at `version`, when this page read or wrote it. */
  text?: string;
}

const refused = <T>(refusal: ScratchRefusal): ScratchResult<T> => ({ ok: false, refused: refusal });

/** A refusal of the companion as the seam says it. */
const refusalOf = (error: unknown, chars = 0): ScratchRefusal => {
  if (isCompanionError(error, 'not-found')) return { kind: 'missing' };
  if (isCompanionError(error, 'conflict')) return { kind: 'conflict' };
  const limit = isCompanionError(error) ? error.data?.limit : undefined;
  const max = Number.isSafeInteger(limit) ? (limit as number) : undefined;
  if (isCompanionError(error, 'too-large')) return { kind: 'too-large', max: max ?? SCRATCH_MAX_CHARS, chars };
  if (isCompanionError(error, 'too-many-files')) return { kind: 'too-many', max: max ?? SCRATCH_MAX_COUNT };
  return { kind: 'failed', message: error instanceof Error ? error.message : String(error) };
};

const unreadable = (method: ScratchMethod): Error =>
  new Error(`the companion answered ${method} in a shape this page does not read`);

export const companionScratches = (backend: ScratchBackend, now: () => number = Date.now): DiskScratches => {
  /** The draft's methods are not in the contract's types yet: called by name, read field by field. */
  const call = <M extends ScratchMethod>(method: M, params: ScratchParams[M]): Promise<unknown> =>
    (backend.call as unknown as (method: string, params: unknown) => Promise<unknown>)(method, params);
  const known = new Map<string, Known>();
  let lastLanguage: string | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(run: () => Promise<T>): Promise<T> => {
    const next = queue.then(run, run);
    queue = next.catch(() => undefined);
    return next;
  };

  const listed = async (): Promise<ScratchInfo[]> => {
    const answer = await call('scratch.list', {});
    if (!Array.isArray(answer)) throw unreadable('scratch.list');
    const seen = new Set<string>();
    const infos: ScratchInfo[] = [];
    for (const summary of answer.map(summaryOf)) {
      if (!summary || seen.has(summary.id)) continue;
      seen.add(summary.id);
      const before = known.get(summary.id);
      const same = before?.version === summary.version;
      const info: ScratchInfo = {
        id: summary.id,
        name: summary.name,
        language: knownLanguage(summary.language),
        createdMs: before?.info.createdMs ?? summary.modified,
        updatedMs: summary.modified,
        chars: same && before?.text !== undefined ? before.text.length : summary.size,
      };
      known.set(summary.id, {
        info,
        version: summary.version,
        ...(same && before?.text !== undefined && { text: before.text }),
      });
      infos.push(info);
    }
    for (const id of [...known.keys()]) if (!seen.has(id)) known.delete(id);
    return infos;
  };

  /** What the page knows of a scratch: from memory, or from the list. */
  const knownOf = async (id: string): Promise<Known | null> => {
    if (!known.has(id)) await listed();
    return known.get(id) ?? null;
  };

  /** The text at the version this page knows: from memory, or read. */
  const textAt = async (id: string, k: Known): Promise<string> => {
    if (k.text !== undefined) return k.text;
    const read = textOf(await call('scratch.read', { id }));
    if (!read) throw unreadable('scratch.read');
    k.version = read.version;
    k.text = read.text;
    return read.text;
  };

  /** Writes a known scratch's name, language and text from the version the page has; the new state back. */
  const put = async (
    id: string,
    k: Known,
    change: { name: string; language: string; text: string },
  ): Promise<ScratchResult<ScratchInfo>> => {
    try {
      const written = writtenOf(await call('scratch.write', { id, ...change, baseVersion: k.version }));
      if (!written) throw unreadable('scratch.write');
      const info: ScratchInfo = {
        ...k.info,
        name: change.name,
        language: change.language,
        updatedMs: now(),
        chars: change.text.length,
      };
      known.set(id, { info, version: written.version, text: change.text });
      return { ok: true, value: info };
    } catch (error) {
      return refused(refusalOf(error, change.text.length));
    }
  };

  const withKnown = (
    id: string,
    run: (k: Known) => Promise<ScratchResult<ScratchInfo>>,
  ): Promise<ScratchResult<ScratchInfo>> =>
    serial(async () => {
      try {
        const k = await knownOf(id);
        return k ? await run(k) : refused({ kind: 'missing' });
      } catch (error) {
        return refused(refusalOf(error));
      }
    });

  return {
    id: 'companion-disk',
    keeps: true,
    offered: () => {
      const { methods, demo } = backend.capabilities();
      return !demo && SCRATCH_METHODS.every(m => (methods as readonly string[]).includes(m));
    },
    list: () =>
      serial(async (): Promise<ScratchList> => {
        const scratches = await listed();
        const newest = [...scratches].sort((a, b) => b.updatedMs - a.updatedMs)[0];
        return {
          scratches: scratches.sort(byName),
          lastLanguage: lastLanguage ?? newest?.language ?? SCRATCH_DEFAULT_LANGUAGE,
        };
      }),
    read: id =>
      serial(async () => {
        let answer: unknown;
        try {
          answer = await call('scratch.read', { id });
        } catch (error) {
          if (isCompanionError(error, 'not-found')) {
            known.delete(id);
            return null;
          }
          throw error;
        }
        const read = textOf(answer);
        if (!read) throw unreadable('scratch.read');
        const before = known.get(id) ?? (await knownOf(id));
        const info: ScratchInfo = before?.info ?? {
          id,
          name: read.name ?? id,
          language: knownLanguage(read.language),
          createdMs: read.modified ?? now(),
          updatedMs: read.modified ?? now(),
          chars: read.text.length,
        };
        known.set(id, { info: { ...info, chars: read.text.length }, version: read.version, text: read.text });
        return read.text;
      }),
    create: (language, seed) =>
      serial(async (): Promise<ScratchResult<ScratchInfo>> => {
        const text = seed?.text ?? '';
        if (text.length > SCRATCH_MAX_CHARS)
          return refused({ kind: 'too-large', max: SCRATCH_MAX_CHARS, chars: text.length });
        try {
          const taken = await listed();
          const known_ = knownLanguage(language);
          const name = seed ? freeName(taken, seedName(seed), known_) : newName(taken, known_);
          const written = writtenOf(await call('scratch.write', { name, language: known_, text }));
          if (!written) throw unreadable('scratch.write');
          const at = now();
          const info: ScratchInfo = {
            id: written.id,
            name,
            language: known_,
            createdMs: at,
            updatedMs: at,
            chars: text.length,
          };
          known.set(written.id, { info, version: written.version, text });
          lastLanguage = known_;
          return { ok: true, value: info };
        } catch (error) {
          return refused(refusalOf(error, text.length));
        }
      }),
    write: (id, text) =>
      text.length > SCRATCH_MAX_CHARS
        ? Promise.resolve(refused({ kind: 'too-large', max: SCRATCH_MAX_CHARS, chars: text.length }))
        : withKnown(id, k => put(id, k, { name: k.info.name, language: k.info.language, text })),
    rename: (id, typed) =>
      withKnown(id, async k => {
        const parsed = parseName(typed, k.info.language);
        if (!parsed) return { ok: true, value: k.info };
        // A typed extension of another language: the file's extension changes with it, so the text is written again.
        if (parsed.language !== k.info.language) return put(id, k, { ...parsed, text: await textAt(id, k) });
        await call('scratch.rename', { id, name: parsed.name });
        const info = { ...k.info, name: parsed.name, updatedMs: now() };
        known.set(id, { ...k, info });
        return { ok: true, value: info };
      }),
    setLanguage: (id, language) =>
      withKnown(id, async k => {
        const next = knownLanguage(language);
        if (next === k.info.language) return { ok: true, value: k.info };
        return put(id, k, { name: k.info.name, language: next, text: await textAt(id, k) });
      }),
    remove: id =>
      serial(async (): Promise<ScratchResult<null>> => {
        try {
          await call('scratch.delete', { id });
        } catch (error) {
          // Gone already: what the person asked for is so.
          if (!isCompanionError(error, 'not-found')) return refused(refusalOf(error));
        }
        known.delete(id);
        return { ok: true, value: null };
      }),
  };
};
