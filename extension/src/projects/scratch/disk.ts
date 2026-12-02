/**
 * `ScratchStore` on disk, through the companion (D58, the place `disk` — the default): the scratches are files in the
 * companion's folder of scratches, and the page reaches them only by the companion's methods `scratch.*` (the
 * contract's ../api/companion-api-v1/methods/scratch.*.schema.json; ./diskWire.ts) and only by the companion's `id`,
 * never by a path. The one module that knows their wire. The calls go through the page's backend (the section's one
 * port, ../backend.ts): a method the companion's `welcome` does not list is refused there and never sent, and
 * `offered()` asks the same list, so the factory (./factory.ts) falls back to the extension's storage where the
 * companion does not keep scratches.
 *
 * Each text is written from the version it was read at (`baseVersion`, an opaque string compared only for equality):
 * one changed meanwhile — in another tab, by another program in the folder — is refused (`conflict`) and nothing is
 * written. A new name and a new language are `scratch.rename` (the file's extension follows the language; the text and
 * its version stay). Every answer that changes a scratch is its whole summary, which the page takes as it is. The
 * versions and the last text this page read or wrote are kept in memory, per scratch.
 *
 * Limits: the page's own bound of a text stands (`SCRATCH_MAX_CHARS`, which is always under the companion's
 * `maxScratchBytes` of 1 MiB of UTF-8); the most scratches is the companion's (`welcome.limits.maxScratches`, checked
 * before a new one is asked for, and said again by `too-many-scratches`); a name is made by the companion's rules
 * (./store.ts `parseName`, `nameProblem`) and cut to its `maxScratchNameChars`, so none the page sends is refused.
 *
 * `chars` of a listed scratch is the companion's `size` (bytes) until the page has read its text.
 */
import { SCRATCH_ID, SCRATCH_METHODS, summaryOf, textOf } from './diskWire';
import {
  SCRATCH_DEFAULT_LANGUAGE,
  SCRATCH_MAX_CHARS,
  SCRATCH_NAME_MAX,
  byName,
  freeName,
  knownLanguage,
  limitName,
  nameProblem,
  newName,
  parseName,
  seedName,
} from './store';
import { isCompanionError } from '../types';
import type { ProjectBackend } from '../backend';
import type { ScratchMethod, ScratchSummary } from './diskWire';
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

const unreadable = (method: ScratchMethod): Error =>
  new Error(`the companion answered ${method} in a shape this page does not read`);

/** A scratch as the seam says it, from the companion's summary; `chars` from the text when the page has it. */
const infoOf = (summary: ScratchSummary, text?: string): ScratchInfo => ({
  id: summary.id,
  name: summary.name,
  language: knownLanguage(summary.language),
  createdMs: summary.created,
  updatedMs: summary.modified,
  chars: text?.length ?? summary.size,
});

export const companionScratches = (backend: ScratchBackend): DiskScratches => {
  const known = new Map<string, Known>();
  let lastLanguage: string | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(run: () => Promise<T>): Promise<T> => {
    const next = queue.then(run, run);
    queue = next.catch(() => undefined);
    return next;
  };
  const limits = () => backend.capabilities().scratchLimits ?? {};
  const nameMax = (): number => Math.min(SCRATCH_NAME_MAX, limits().nameChars ?? SCRATCH_NAME_MAX);

  /** A refusal of the companion as the seam says it. */
  const refusalOf = (error: unknown): ScratchRefusal => {
    if (isCompanionError(error, 'not-found')) return { kind: 'missing' };
    if (isCompanionError(error, 'conflict')) return { kind: 'conflict' };
    if (isCompanionError(error, 'too-many-scratches')) {
      const limit = error.data?.limit;
      const most = Number.isSafeInteger(limit) ? (limit as number) : limits().most;
      if (most !== undefined) return { kind: 'too-many', max: most };
    }
    // `too-large` (a text above an announced `maxScratchBytes` smaller than the page's own bound), `disk-low`,
    // `paused`, `rate-limited`, no connection: said in the companion's words.
    return { kind: 'failed', message: error instanceof Error ? error.message : String(error) };
  };

  /** The name the page sends: by the companion's rules (it made it so), within its announced length. */
  const sendable = (name: string): string | null => {
    const cut = limitName(name, nameMax());
    return nameProblem(cut, nameMax()) ? null : cut;
  };
  const badName = (name: string): ScratchRefusal => ({
    kind: 'failed',
    message: `the name “${name}” is not one the companion keeps`,
  });

  /** Takes a summary the companion answered with: what the page knows of the scratch from now on. */
  const keep = (summary: ScratchSummary, text?: string): ScratchInfo => {
    const info = infoOf(summary, text);
    known.set(summary.id, { info, version: summary.version, ...(text !== undefined && { text }) });
    return info;
  };

  const listed = async (): Promise<ScratchInfo[]> => {
    const answer: unknown = await backend.call('scratch.list', {});
    if (!Array.isArray(answer)) throw unreadable('scratch.list');
    const seen = new Set<string>();
    const infos: ScratchInfo[] = [];
    for (const summary of answer.map(summaryOf)) {
      if (!summary || seen.has(summary.id)) continue;
      seen.add(summary.id);
      const before = known.get(summary.id);
      infos.push(keep(summary, before?.version === summary.version ? before.text : undefined));
    }
    for (const id of [...known.keys()]) if (!seen.has(id)) known.delete(id);
    return infos;
  };

  /** What the page knows of a scratch: from memory, or from the list. */
  const knownOf = async (id: string): Promise<Known | null> => {
    if (!known.has(id)) await listed();
    return known.get(id) ?? null;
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

  /** A new name and, when it differs, a new language: the text and its version stay. */
  const rename = async (id: string, k: Known, name: string, language: string): Promise<ScratchResult<ScratchInfo>> => {
    const answer = await backend.call('scratch.rename', {
      id,
      name,
      ...(language !== k.info.language && { language }),
    });
    const summary = summaryOf(answer);
    if (!summary) throw unreadable('scratch.rename');
    return { ok: true, value: keep(summary, summary.version === k.version ? k.text : undefined) };
  };

  return {
    id: 'companion-disk',
    keeps: true,
    offered: () => {
      const { methods, demo } = backend.capabilities();
      return !demo && SCRATCH_METHODS.every(m => methods.includes(m));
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
        // Not an id the companion gives (a scratch of this browser's, a hand-typed address): none on disk.
        if (!SCRATCH_ID.test(id)) return null;
        let answer: unknown;
        try {
          answer = await backend.call('scratch.read', { id });
        } catch (error) {
          if (isCompanionError(error, 'not-found')) {
            known.delete(id);
            return null;
          }
          throw error;
        }
        const read = textOf(answer);
        if (!read) throw unreadable('scratch.read');
        keep(read, read.text);
        return read.text;
      }),
    create: (language, seed) =>
      serial(async (): Promise<ScratchResult<ScratchInfo>> => {
        const text = seed?.text ?? '';
        if (text.length > SCRATCH_MAX_CHARS)
          return refused({ kind: 'too-large', max: SCRATCH_MAX_CHARS, chars: text.length });
        try {
          const taken = await listed();
          const { most } = limits();
          if (most !== undefined && taken.length >= most) return refused({ kind: 'too-many', max: most });
          const lang = knownLanguage(language);
          const made = seed ? freeName(taken, seedName(seed), lang) : newName(taken, lang);
          const name = sendable(made);
          if (!name) return refused(badName(made));
          const summary = summaryOf(await backend.call('scratch.write', { name, language: lang, text }));
          if (!summary) throw unreadable('scratch.write');
          lastLanguage = lang;
          return { ok: true, value: keep(summary, text) };
        } catch (error) {
          return refused(refusalOf(error));
        }
      }),
    write: (id, text) =>
      text.length > SCRATCH_MAX_CHARS
        ? Promise.resolve(refused({ kind: 'too-large', max: SCRATCH_MAX_CHARS, chars: text.length }))
        : withKnown(id, async k => {
            const summary = summaryOf(await backend.call('scratch.write', { id, baseVersion: k.version, text }));
            if (!summary) throw unreadable('scratch.write');
            return { ok: true, value: keep(summary, text) };
          }),
    rename: (id, typed) =>
      withKnown(id, async k => {
        const parsed = parseName(typed, k.info.language);
        if (!parsed) return { ok: true, value: k.info };
        const name = sendable(parsed.name);
        if (!name) return refused(badName(parsed.name));
        return rename(id, k, name, parsed.language);
      }),
    setLanguage: (id, language) =>
      withKnown(id, async k => {
        const next = knownLanguage(language);
        if (next === k.info.language) return { ok: true, value: k.info };
        return rename(id, k, k.info.name, next);
      }),
    remove: id =>
      serial(async (): Promise<ScratchResult<null>> => {
        try {
          if (SCRATCH_ID.test(id)) await backend.call('scratch.delete', { id });
        } catch (error) {
          // Gone already: what the person asked for is so.
          if (!isCompanionError(error, 'not-found')) return refused(refusalOf(error));
        }
        known.delete(id);
        return { ok: true, value: null };
      }),
  };
};
