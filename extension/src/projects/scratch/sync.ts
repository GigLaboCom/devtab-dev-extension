/**
 * `ScratchStore` in Chrome's sync (D58, the place `sync`): `chrome.storage.sync`, which Chrome itself carries to the
 * person's other computers where they are signed in to Chrome with sync on (without sync it stays in this profile, as
 * `chrome.storage.local` would). Its quota is small, and that is this place's limit, said to the person as it is:
 *
 *   - 102 400 bytes in all (`QUOTA_BYTES`), counted as each key's length plus its value as JSON; the scratches take at
 *     most `SYNC_SCRATCH_BYTES` of it (96 KiB — about 2 000 lines of code over all of them), the rest stays for the
 *     extension's other settings;
 *   - 8 192 bytes per key (`QUOTA_BYTES_PER_ITEM`): a text goes in parts of at most `SYNC_PART_BYTES` each, cut between
 *     code points (never inside a surrogate pair), measured as Chrome measures them (`jsonBytes`);
 *   - 512 keys (`MAX_ITEMS`): 20 scratches and at most twelve parts of text in all stay far below;
 *   - 120 writes a minute and 1 800 an hour (`MAX_WRITE_OPERATIONS_PER_*`): writes of this store are at least
 *     `SYNC_WRITE_GAP_MS` apart (one an autosave, a second one only when a text shrinks by a part), so typing for an hour
 *     stays under them.
 *
 * Keys: `scratch.last` (the last language), `scratch.m.<id>` (one scratch's entry: name, language, times, size, how
 * many parts) and `scratch.t.<id>.<n>` (its text, part `n`). A scratch's entry and its parts change in one `set`;
 * parts left over from a longer text go in a second write. A write that would go over `SYNC_SCRATCH_BYTES` is refused
 * before it is tried (`sync-full`), and Chrome's own refusal is read the same way, so what was kept stays as it was.
 *
 * Not followed: two computers editing one scratch at once — Chrome keeps the last value of each key, so the entry and
 * the parts of one write may meet another's; the size in the entry tells such a text (`read` gives what is there).
 */
import {
  SCRATCH_DEFAULT_LANGUAGE,
  SCRATCH_MAX_CHARS,
  SCRATCH_MAX_COUNT,
  byName,
  freeName,
  knownLanguage,
  newName,
  parseName,
  scratchId,
  seedName,
} from './store';
import type { ScratchArea } from './storage';
import type { ScratchInfo, ScratchList, ScratchRefusal, ScratchResult, ScratchRoom, ScratchStore } from './store';

/** What Chrome's sync takes in all, and per key. */
export const SYNC_QUOTA_BYTES = 102_400;
export const SYNC_ITEM_BYTES = 8_192;
/** What the scratches take of it at most: the rest stays for the extension's other settings. */
export const SYNC_SCRATCH_BYTES = 98_304;
/** The most one part of a text takes as Chrome counts it (key and value), below the per-key quota. */
export const SYNC_PART_BYTES = 8_000;
/** The least time between two writes: Chrome takes 1 800 an hour. */
export const SYNC_WRITE_GAP_MS = 2_000;

export const SYNC_LAST_KEY = 'scratch.last';
export const SYNC_ENTRY_PREFIX = 'scratch.m.';
export const SYNC_PART_PREFIX = 'scratch.t.';

const partKey = (id: string, n: number): string => `${SYNC_PART_PREFIX}${id}.${n}`;
const entryKey = (id: string): string => `${SYNC_ENTRY_PREFIX}${id}`;

interface SyncEntry extends Omit<ScratchInfo, 'id'> {
  parts: number;
}

/** The bytes one UTF-16 position adds to a JSON string as Chrome writes it (`base::WriteJson`). */
const unitBytes = (code: number): number => {
  if (code === 0x22 || code === 0x5c) return 2; // \" \\
  if (code === 0x08 || code === 0x0c || code === 0x0a || code === 0x0d || code === 0x09) return 2;
  // Other control characters, `<`, DEL and the two line separators are written as \uXXXX.
  if (code < 0x20 || code === 0x3c || code === 0x7f || code === 0x2028 || code === 0x2029) return 6;
  if (code < 0x80) return 1;
  if (code < 0x800) return 2;
  return 3;
};

/** A text's bytes as a JSON string (quotes included) as Chrome counts it; a surrogate pair is one 4-byte character. */
export const jsonBytes = (value: unknown): number => {
  if (typeof value !== 'string') return new TextEncoder().encode(JSON.stringify(value) ?? 'null').length;
  let bytes = 2;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const next = value.charCodeAt(i + 1);
    if (code >= 0xd800 && code <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) {
      bytes += 4;
      i++;
    } else bytes += unitBytes(code);
  }
  return bytes;
};

const itemBytes = (key: string, value: unknown): number => new TextEncoder().encode(key).length + jsonBytes(value);

/** The text in parts of at most `SYNC_PART_BYTES` (with their keys), cut between code points. */
export const partsOf = (id: string, text: string): string[] => {
  const room = SYNC_PART_BYTES - itemBytes(partKey(id, 99), '');
  const parts: string[] = [];
  let start = 0;
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const next = text.charCodeAt(i + 1);
    const pair = code >= 0xd800 && code <= 0xdbff && next >= 0xdc00 && next <= 0xdfff;
    const cost = pair ? 4 : unitBytes(code);
    if (bytes + cost > room) {
      parts.push(text.slice(start, i));
      start = i;
      bytes = 0;
    }
    bytes += cost;
    if (pair) i++;
  }
  if (start < text.length || parts.length === 0) parts.push(text.slice(start));
  return parts;
};

const isEntry = (raw: unknown): raw is SyncEntry => {
  if (typeof raw !== 'object' || raw === null) return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.name === 'string' &&
    r.name.length > 0 &&
    typeof r.createdMs === 'number' &&
    typeof r.updatedMs === 'number' &&
    typeof r.chars === 'number' &&
    Number.isSafeInteger(r.parts) &&
    (r.parts as number) >= 0
  );
};

const refusalOf = (error: unknown): ScratchRefusal => {
  const message = error instanceof Error ? error.message : String(error);
  // Chrome's answers past its quotas: "QUOTA_BYTES quota exceeded", "QUOTA_BYTES_PER_ITEM quota exceeded",
  // "MAX_ITEMS quota exceeded"; the write rates ("MAX_WRITE_OPERATIONS_PER_HOUR …") are said as they are.
  return /QUOTA_BYTES|MAX_ITEMS/.test(message)
    ? { kind: 'sync-full', maxBytes: SYNC_SCRATCH_BYTES }
    : { kind: 'failed', message };
};

const refused = <T>(refusal: ScratchRefusal): ScratchResult<T> => ({ ok: false, refused: refusal });

export interface SyncScratchOptions {
  now?: () => number;
  makeId?: () => string;
  /** The least time between two writes (tests: 0). */
  writeGapMs?: number;
  wait?: (ms: number) => Promise<void>;
}

export const syncScratches = (area: ScratchArea, options: SyncScratchOptions = {}): ScratchStore => {
  const now = options.now ?? Date.now;
  const makeId = options.makeId ?? (() => scratchId());
  const gap = options.writeGapMs ?? SYNC_WRITE_GAP_MS;
  const wait = options.wait ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)));
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(run: () => Promise<T>): Promise<T> => {
    const next = queue.then(run, run);
    queue = next.catch(() => undefined);
    return next;
  };
  let lastWrite = -Infinity;
  /** One write to Chrome, at least `gap` after the one before. */
  const write = async (change: () => Promise<void>): Promise<void> => {
    const due = lastWrite + gap - now();
    if (due > 0) await wait(due);
    lastWrite = now();
    await change();
  };

  /** Everything of the scratches in the area: entries by id, the last language, the bytes they take. */
  const readAll = async (): Promise<{
    entries: Map<string, SyncEntry>;
    lastLanguage: string;
    bytes: number;
    rows: Record<string, unknown>;
  }> => {
    const rows = (await area.get(null)) as Record<string, unknown>;
    const entries = new Map<string, SyncEntry>();
    let bytes = 0;
    for (const [key, value] of Object.entries(rows)) {
      if (key === SYNC_LAST_KEY || key.startsWith(SYNC_ENTRY_PREFIX) || key.startsWith(SYNC_PART_PREFIX))
        bytes += itemBytes(key, value);
      if (key.startsWith(SYNC_ENTRY_PREFIX) && isEntry(value)) {
        const id = key.slice(SYNC_ENTRY_PREFIX.length);
        if (id) entries.set(id, { ...value, language: knownLanguage(value.language) });
      }
    }
    return { entries, lastLanguage: knownLanguage(rows[SYNC_LAST_KEY]), bytes, rows };
  };

  const infoOf = (id: string, entry: SyncEntry): ScratchInfo => ({
    id,
    name: entry.name,
    language: entry.language,
    createdMs: entry.createdMs,
    updatedMs: entry.updatedMs,
    chars: entry.chars,
  });

  /** The bytes a scratch's records take: its entry and its parts. */
  const bytesOf = (rows: Record<string, unknown>, id: string): number =>
    Object.entries(rows)
      .filter(([key]) => key === entryKey(id) || key.startsWith(`${SYNC_PART_PREFIX}${id}.`))
      .reduce((n, [key, value]) => n + itemBytes(key, value), 0);

  /**
   * Writes a scratch's entry (and, with `text`, its parts) if it fits: what it took before is given back first. Parts
   * left over from a longer text go after, in a second write.
   */
  const put = async (
    all: Awaited<ReturnType<typeof readAll>>,
    id: string,
    entry: Omit<SyncEntry, 'parts'>,
    text?: string,
    extra: Record<string, unknown> = {},
  ): Promise<ScratchResult<ScratchInfo>> => {
    const before = all.entries.get(id);
    const parts = text === undefined ? null : partsOf(id, text);
    const items: Record<string, unknown> = {
      ...extra,
      [entryKey(id)]: { ...entry, parts: parts ? parts.length : (before?.parts ?? 0) } satisfies SyncEntry,
      ...(parts && Object.fromEntries(parts.map((part, n) => [partKey(id, n), part]))),
    };
    const kept = text === undefined ? itemBytes(entryKey(id), all.rows[entryKey(id)]) : bytesOf(all.rows, id);
    const replaced = Object.keys(extra).reduce(
      (n, key) => n + (key in all.rows ? itemBytes(key, all.rows[key]) : 0),
      0,
    );
    const added = Object.entries(items).reduce((n, [key, value]) => n + itemBytes(key, value), 0);
    if (all.bytes - (before ? kept : 0) - replaced + added > SYNC_SCRATCH_BYTES)
      return refused({ kind: 'sync-full', maxBytes: SYNC_SCRATCH_BYTES });
    await write(() => area.set(items));
    const stale = parts && before ? Array.from({ length: Math.max(0, before.parts - parts.length) }, (_, k) => k) : [];
    if (stale.length) {
      const keys = stale.map(k => partKey(id, (parts?.length ?? 0) + k));
      // Left behind if this fails: never read (the entry names how many parts there are), taken by the next write.
      await write(() => area.remove(keys)).catch(() => undefined);
    }
    return { ok: true, value: infoOf(id, { ...entry, parts: parts?.length ?? before?.parts ?? 0 }) };
  };

  const change = (
    id: string,
    edit: (entry: SyncEntry) => Omit<SyncEntry, 'parts'>,
    text?: string,
  ): Promise<ScratchResult<ScratchInfo>> =>
    serial(async () => {
      try {
        const all = await readAll();
        const entry = all.entries.get(id);
        if (!entry) return refused({ kind: 'missing' });
        const next = edit(entry);
        const fields = { name: next.name, language: next.language, createdMs: next.createdMs, chars: next.chars };
        return await put(all, id, { ...fields, updatedMs: now() }, text);
      } catch (error) {
        return refused(refusalOf(error));
      }
    });

  return {
    id: 'chrome-storage-sync',
    keeps: true,
    list: () =>
      serial(async (): Promise<ScratchList> => {
        try {
          const all = await readAll();
          return {
            scratches: [...all.entries].map(([id, entry]) => infoOf(id, entry)).sort(byName),
            lastLanguage: all.lastLanguage,
          };
        } catch {
          return { scratches: [], lastLanguage: SCRATCH_DEFAULT_LANGUAGE };
        }
      }),
    read: id =>
      serial(async () => {
        const entry = (await area.get(entryKey(id)))[entryKey(id)];
        if (!isEntry(entry)) return null;
        const keys = Array.from({ length: entry.parts }, (_, n) => partKey(id, n));
        if (!keys.length) return '';
        const rows = (await area.get(keys)) as Record<string, unknown>;
        return keys.map(key => (typeof rows[key] === 'string' ? (rows[key] as string) : '')).join('');
      }),
    create: (language, seed) =>
      serial(async (): Promise<ScratchResult<ScratchInfo>> => {
        const text = seed?.text ?? '';
        if (text.length > SCRATCH_MAX_CHARS)
          return refused({ kind: 'too-large', max: SCRATCH_MAX_CHARS, chars: text.length });
        try {
          const all = await readAll();
          if (all.entries.size >= SCRATCH_MAX_COUNT) return refused({ kind: 'too-many', max: SCRATCH_MAX_COUNT });
          const known = knownLanguage(language);
          const taken = [...all.entries.values()];
          const at = now();
          return await put(
            all,
            makeId(),
            {
              name: seed ? freeName(taken, seedName(seed), known) : newName(taken, known),
              language: known,
              createdMs: at,
              updatedMs: at,
              chars: text.length,
            },
            text,
            { [SYNC_LAST_KEY]: known },
          );
        } catch (error) {
          return refused(refusalOf(error));
        }
      }),
    write: (id, text) =>
      text.length > SCRATCH_MAX_CHARS
        ? Promise.resolve(refused({ kind: 'too-large', max: SCRATCH_MAX_CHARS, chars: text.length }))
        : change(id, entry => ({ ...entry, chars: text.length }), text),
    rename: (id, typed) =>
      change(id, entry => {
        const parsed = parseName(typed, entry.language);
        return parsed ? { ...entry, ...parsed } : entry;
      }),
    setLanguage: (id, language) => change(id, entry => ({ ...entry, language: knownLanguage(language) })),
    remove: id =>
      serial(async (): Promise<ScratchResult<null>> => {
        try {
          const entry = (await area.get(entryKey(id)))[entryKey(id)];
          const parts = isEntry(entry) ? entry.parts : 0;
          // The entry with its parts in one write: a part left behind would never be read.
          await write(() => area.remove([entryKey(id), ...Array.from({ length: parts }, (_, n) => partKey(id, n))]));
          return { ok: true, value: null };
        } catch (error) {
          return refused(refusalOf(error));
        }
      }),
    room: () =>
      serial(async (): Promise<ScratchRoom | null> => {
        try {
          return { usedBytes: (await readAll()).bytes, maxBytes: SYNC_SCRATCH_BYTES };
        } catch {
          return null;
        }
      }),
  };
};

/** The scratches in Chrome's sync; null where the page has no `chrome.storage.sync` (tests, another host). */
export const chromeSyncScratches = (): ScratchStore | null =>
  typeof chrome !== 'undefined' && chrome.storage?.sync ? syncScratches(chrome.storage.sync) : null;

/**
 * An area in the page's memory with Chrome's sync quotas (tests): a write past `QUOTA_BYTES`, `QUOTA_BYTES_PER_ITEM` or
 * `MAX_ITEMS` is refused with Chrome's message and changes nothing; each write is counted.
 */
export const quotaArea = (
  base: ScratchArea & { rows: Map<string, unknown> },
): ScratchArea & { rows: Map<string, unknown>; writes: number } => {
  const counted = {
    ...base,
    writes: 0,
    set: ((items: Record<string, unknown>) => {
      counted.writes++;
      for (const [key, value] of Object.entries(items))
        if (itemBytes(key, value) > SYNC_ITEM_BYTES)
          return Promise.reject(new Error('QUOTA_BYTES_PER_ITEM quota exceeded'));
      const after = new Map(base.rows);
      for (const [key, value] of Object.entries(items)) after.set(key, value);
      if (after.size > 512) return Promise.reject(new Error('MAX_ITEMS quota exceeded'));
      const total = [...after].reduce((n, [key, value]) => n + itemBytes(key, value), 0);
      if (total > SYNC_QUOTA_BYTES) return Promise.reject(new Error('QUOTA_BYTES quota exceeded'));
      return base.set(items);
    }) as ScratchArea['set'],
    remove: ((keys: string | string[]) => {
      counted.writes++;
      return base.remove(keys);
    }) as ScratchArea['remove'],
  };
  return counted;
};
