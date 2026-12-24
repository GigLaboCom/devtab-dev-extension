/**
 * The copy of the scratches in this browser (D59; seam `ScratchStore`, ./store.ts): the page's one list of scratches, in
 * the extension's `chrome.storage.local` (`chromeScratches`), or in the page's memory (`memoryScratches`: a host without
 * the extension's API, and tests). The Scratches group shows it with the companion or without; an edit is kept here
 * first, and the sync engine (./engine.ts) carries it to the providers through `sync` — the part of the copy only the
 * engine uses.
 *
 * Why `chrome.storage.local` and not IndexedDB: the scratches were kept there already (D34, D58: nothing to move), its
 * change event tells every tab of a change, and what scratches hold in practice — some KB each — fits its 10 MiB many
 * times over. The worst case of the disk (200 scratches of 1 MiB) does not; a scratch that would go past the quota is
 * refused (`full`) and stays where it was, and the group says so. The day that is too small, the area under this module
 * is the one thing to change (an IndexedDB area of the same three calls).
 *
 * Two kinds of records: `scratches` — the list (names, languages, times, sizes, revisions, the providers' versions,
 * the deleted ones still to be deleted there, the last language), small and read whole — and `scratch:<id>` — one text
 * each, so an autosave writes one scratch, not all of them. A text and the list change in one `set` (Chrome writes it
 * at once or not at all). The calls of one page run one after another, and the tabs take turns (a Web Lock, where the
 * browser has them), so no tab's change is lost under another's. A record of another shape is read as far as it makes
 * sense — an unknown language as plain text, a broken entry left out — and nothing is deleted for it.
 *
 * Each scratch has a revision (`rev`) that moves with every change of its text, name or language; and, per provider,
 * the link the engine keeps (`links`): its id there, the version it has there, and the revision, name, language and
 * text (a hash) both had when they were last the same. A deleted scratch that was somewhere stays listed under
 * `deleted` with its links, until the engine has deleted it there too (or for `TOMBSTONE_DAYS`).
 *
 * A provider that keeps a list for each browser profile (the companion, ../profiles.ts) lists only some of what it has.
 * So a link says whose list the scratch was last in (`scope`), and the list of the copy — whose list was last read to
 * its end (`scopes`): only a scratch that was in a profile's list and is missing from the same profile's is one deleted
 * there (./engine.ts).
 */
import {
  SCRATCH_DEFAULT_LANGUAGE,
  SCRATCH_MAX_CHARS,
  SCRATCH_MAX_COUNT,
  SCRATCH_ID_SHAPE,
  byName,
  freeName,
  knownLanguage,
  newName,
  parseName,
  scratchId,
  seedName,
} from './store';
import type { ScratchInfo, ScratchList, ScratchRefusal, ScratchResult, ScratchStore, ScratchWritten } from './store';

/** chrome.storage.local key of the list. */
export const SCRATCHES_KEY = 'scratches';
/** chrome.storage.local key of a scratch's text: this and the id. */
export const SCRATCH_TEXT_PREFIX = 'scratch:';
/** How long a deleted scratch waits to be deleted at a provider that cannot be reached (the companion's trash: 30). */
export const TOMBSTONE_DAYS = 30;
/** The Web Lock the tabs take turns on to change the copy. */
export const SCRATCH_LOCK = 'devtab-scratches';

/** What the copy needs of a storage area: `chrome.storage.local`'s promise form. */
export type ScratchArea = Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'>;

/** What the engine keeps of a scratch at one provider (D59). */
export interface ScratchLink {
  /** Its id there. */
  remoteId: string;
  /** Its version there when both were last the same. */
  version: string;
  /** The copy's revision then. */
  rev: number;
  /** The name, the language and the text (`textHash`) both had then. */
  name: string;
  language: string;
  hash: string;
  /** Whose list it was in when it was last seen there: the browser profile's id; absent — everybody's, or not said. */
  scope?: string;
  /**
   * It came here from everybody's list (a companion before profiles, or one put back) and was not changed here since:
   * the provider's own, whoever's it is there.
   */
  mirror?: true;
}

export type ScratchLinks = Partial<Record<string, ScratchLink>>;

export interface ReplicaEntry extends ScratchInfo {
  rev: number;
  links: ScratchLinks;
}

/** A scratch deleted here that is still to be deleted at the providers it is linked to. */
export interface Tombstone {
  id: string;
  name: string;
  language: string;
  deletedMs: number;
  links: ScratchLinks;
}

interface StoredList {
  version: 1;
  lastLanguage: string;
  items: ReplicaEntry[];
  deleted: Tombstone[];
  /** Per provider with a list for each browser profile: whose list was last read to its end. */
  scopes?: Record<string, string>;
}

/** What the sync engine brings into the copy: a scratch's name, language and text. */
export interface ReplicaContent {
  name: string;
  language: string;
  text: string;
  createdMs?: number;
}

/** The part of the copy only the sync engine uses (./engine.ts). */
export interface ReplicaSync {
  /** Every scratch with its links, the deleted ones still linked somewhere, and whose list was last read (`scopes`). */
  state(): Promise<{ items: ReplicaEntry[]; deleted: Tombstone[]; scopes: Readonly<Record<string, string>> }>;
  text(id: string): Promise<string | null>;
  /**
   * A scratch of a provider's that is not here: made here, linked to it (`link` without its revision). Its id is
   * `preferredId` when that is free (the companion's own, so the address its shortcut opens is the scratch's here).
   */
  adopt(
    content: ReplicaContent,
    provider: string,
    link: Omit<ScratchLink, 'rev'>,
    preferredId?: string,
  ): Promise<ScratchResult<ReplicaEntry>>;
  /**
   * A provider's change taken here — only if the scratch is still at `expectRev` (else `moved`: changed here
   * meanwhile, nothing done) —, and its link set at the revision it makes.
   */
  take(
    id: string,
    expectRev: number,
    change: Partial<ReplicaContent>,
    provider: string,
    link: Omit<ScratchLink, 'rev'>,
  ): Promise<ScratchResult<ReplicaEntry> | { ok: false; moved: true }>;
  /** A link set (a push done) — on the scratch, or on its tombstone when it was deleted meanwhile. */
  link(id: string, provider: string, link: ScratchLink): Promise<void>;
  /** Another version kept as a copy with a new name (D59: a conflict loses nothing); not linked anywhere yet. */
  fork(content: ReplicaContent): Promise<ScratchResult<ReplicaEntry>>;
  /** Deleted at a provider and not changed here since (`expectRev`): deleted here, and at the other providers next. */
  forget(id: string, expectRev: number, provider: string): Promise<boolean>;
  /** The scratch stands on its own again at a provider: as one never sent there. */
  unlink(id: string, provider: string): Promise<void>;
  /** A deleted scratch done with at a provider. */
  unlinkDeleted(id: string, provider: string): Promise<void>;
  /** A profile's list read to its end: the scratches in it (by the provider's ids) are that profile's from now on. */
  seen(provider: string, scope: string, remoteIds: ReadonlySet<string>): Promise<void>;
}

export interface ScratchReplica extends ScratchStore {
  readonly sync: ReplicaSync;
}

type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

export interface ScratchStoreOptions {
  id: string;
  keeps: boolean;
  now?: () => number;
  makeId?: () => string;
  /** The tabs' turn (a Web Lock); absent — this page's own order only. */
  lock?: <T>(run: () => Promise<T>) => Promise<T>;
  /** The area's change event, to hear other tabs (`chrome.storage.onChanged`, area `local`). */
  events?: StorageEvents | null;
}

/** A text's hash (FNV-1a over its UTF-16 units, with its length): what the engine compares to see that it changed. */
export const textHash = (text: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${text.length.toString(36)}.${(h >>> 0).toString(36)}`;
};

const isRecord = (raw: unknown): raw is Record<string, unknown> => typeof raw === 'object' && raw !== null;

const isInfo = (raw: unknown): raw is ScratchInfo => {
  if (!isRecord(raw)) return false;
  return (
    typeof raw.id === 'string' &&
    raw.id.length > 0 &&
    typeof raw.name === 'string' &&
    raw.name.length > 0 &&
    typeof raw.createdMs === 'number' &&
    typeof raw.updatedMs === 'number' &&
    typeof raw.chars === 'number'
  );
};

const linkOf = (raw: unknown): ScratchLink | null => {
  if (!isRecord(raw)) return null;
  const { remoteId, version, rev, name, language, hash, scope, mirror } = raw;
  if (typeof remoteId !== 'string' || !remoteId || typeof version !== 'string' || !Number.isSafeInteger(rev))
    return null;
  if (typeof name !== 'string' || typeof language !== 'string' || typeof hash !== 'string') return null;
  return {
    remoteId,
    version,
    rev: rev as number,
    name,
    language,
    hash,
    ...(typeof scope === 'string' && scope && { scope }),
    ...(mirror === true && { mirror }),
  };
};

const linksOf = (raw: unknown): ScratchLinks => {
  const links: ScratchLinks = {};
  if (!isRecord(raw)) return links;
  for (const [provider, value] of Object.entries(raw)) {
    const link = linkOf(value);
    if (link) links[provider] = link;
  }
  return links;
};

/** The links but one provider's. */
const withoutLink = (links: ScratchLinks, provider: string): ScratchLinks =>
  Object.fromEntries(Object.entries(links).filter(([p]) => p !== provider));

const scopesOf = (raw: unknown): Record<string, string> =>
  isRecord(raw)
    ? Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === 'string' && !!e[1]))
    : {};

const revOf = (raw: unknown): number => (Number.isSafeInteger(raw) && (raw as number) > 0 ? (raw as number) : 1);

/** The stored list as far as it can be read; nothing stored (or nothing readable) is an empty one. */
export const normalizeList = (raw: unknown): StoredList => {
  const r = isRecord(raw) ? raw : {};
  const seen = new Set<string>();
  const items = (Array.isArray(r.items) ? r.items : [])
    .filter(isInfo)
    .filter(item => !seen.has(item.id) && seen.add(item.id))
    .map((item): ReplicaEntry => ({
      id: item.id,
      name: item.name,
      language: knownLanguage(item.language),
      createdMs: item.createdMs,
      updatedMs: item.updatedMs,
      chars: item.chars,
      rev: revOf(item.rev),
      links: linksOf((item as unknown as Record<string, unknown>).links),
    }));
  const deleted = (Array.isArray(r.deleted) ? r.deleted : []).flatMap((t: unknown): Tombstone[] => {
    if (!isRecord(t) || typeof t.id !== 'string' || seen.has(t.id) || typeof t.deletedMs !== 'number') return [];
    seen.add(t.id);
    const links = linksOf(t.links);
    if (!Object.keys(links).length) return [];
    return [
      {
        id: t.id,
        name: typeof t.name === 'string' ? t.name : '',
        language: knownLanguage(t.language),
        deletedMs: t.deletedMs,
        links,
      },
    ];
  });
  const scopes = scopesOf(r.scopes);
  return {
    version: 1,
    lastLanguage: knownLanguage(r.lastLanguage),
    items,
    deleted,
    ...(Object.keys(scopes).length && { scopes }),
  };
};

const refusalOf = (error: unknown): ScratchRefusal => {
  const message = error instanceof Error ? error.message : String(error);
  // Chrome's answer when the area is over its quota: "QUOTA_BYTES quota exceeded" (or a …_PER_ITEM one).
  return /quota/i.test(message) ? { kind: 'full' } : { kind: 'failed', message };
};

const refused = <T>(refusal: ScratchRefusal): ScratchResult<T> => ({ ok: false, refused: refusal });

/** What the seam shows of an entry: the scratch and its revision, not the links. */
const infoOf = (entry: ReplicaEntry): ScratchInfo => ({
  id: entry.id,
  name: entry.name,
  language: entry.language,
  createdMs: entry.createdMs,
  updatedMs: entry.updatedMs,
  chars: entry.chars,
  rev: entry.rev,
});

const tooLarge = (text: string): ScratchRefusal | null =>
  text.length > SCRATCH_MAX_CHARS ? { kind: 'too-large', max: SCRATCH_MAX_CHARS, chars: text.length } : null;

export const areaScratches = (area: ScratchArea, options: ScratchStoreOptions): ScratchReplica => {
  const now = options.now ?? Date.now;
  const makeId = options.makeId ?? (() => scratchId());
  const textKey = (id: string): string => `${SCRATCH_TEXT_PREFIX}${id}`;
  const listeners = new Set<() => void>();
  const tell = (): void => {
    for (const listener of [...listeners]) listener();
  };
  // One call at a time in this page; the tabs take turns where there is a lock.
  let queue: Promise<unknown> = Promise.resolve();
  const turn = options.lock ?? (<T>(run: () => Promise<T>) => run());
  const serial = <T>(run: () => Promise<T>): Promise<T> => {
    const go = (): Promise<T> => turn(run);
    const next = queue.then(go, go);
    queue = next.catch(() => undefined);
    return next;
  };
  const readList = async (): Promise<StoredList> => normalizeList((await area.get(SCRATCHES_KEY))[SCRATCHES_KEY]);
  const keepList = (list: StoredList): StoredList => ({
    ...list,
    // Deleted scratches no provider is waiting for, or waiting longer than a provider keeps its trash, go.
    deleted: list.deleted.filter(
      t => Object.keys(t.links).length && now() - t.deletedMs < TOMBSTONE_DAYS * 24 * 60 * 60 * 1000,
    ),
  });
  /** One write of the list and texts; the listeners told after it. */
  const put = async (list: StoredList, texts: Record<string, string> = {}): Promise<void> => {
    await area.set({ [SCRATCHES_KEY]: keepList(list), ...texts });
    tell();
  };
  const taken = (list: StoredList, id: string): boolean =>
    list.items.some(item => item.id === id) || list.deleted.some(t => t.id === id);
  const freshId = (list: StoredList, preferred?: string): string => {
    if (preferred && SCRATCH_ID_SHAPE.test(preferred) && !taken(list, preferred)) return preferred;
    for (;;) {
      const id = makeId();
      if (!taken(list, id)) return id;
    }
  };

  /** Changes one scratch's entry (and, with `text`, its text) in one write; its revision moves. */
  const change = (
    id: string,
    edit: (item: ReplicaEntry) => ReplicaEntry,
    text?: string,
  ): Promise<ScratchResult<ScratchInfo>> =>
    serial(async () => {
      try {
        const list = await readList();
        const at = list.items.findIndex(item => item.id === id);
        if (at < 0) return refused({ kind: 'missing' });
        const before = list.items[at]!;
        const edited = edit(before);
        if (text === undefined && edited.name === before.name && edited.language === before.language)
          return { ok: true, value: infoOf(before) };
        const item = { ...edited, updatedMs: now(), rev: before.rev + 1 };
        list.items[at] = item;
        await put(list, text !== undefined ? { [textKey(id)]: text } : {});
        return { ok: true, value: infoOf(item) };
      } catch (error) {
        return refused(refusalOf(error));
      }
    });

  /** A new entry (not linked, or linked to one provider) and its text, within the limits. */
  const made = (
    list: StoredList,
    entry: Omit<ReplicaEntry, 'id'>,
    text: string,
    preferredId?: string,
  ): { list: StoredList; entry: ReplicaEntry; texts: Record<string, string> } | ScratchRefusal => {
    const big = tooLarge(text);
    if (big) return big;
    if (list.items.length >= SCRATCH_MAX_COUNT) return { kind: 'too-many', max: SCRATCH_MAX_COUNT };
    const item: ReplicaEntry = { id: freshId(list, preferredId), ...entry };
    return { list: { ...list, items: [...list.items, item] }, entry: item, texts: { [textKey(item.id)]: text } };
  };

  const sync: ReplicaSync = {
    state: () =>
      serial(async () => {
        const list = await readList();
        return { items: list.items, deleted: list.deleted, scopes: list.scopes ?? {} };
      }),
    text: id =>
      serial(async () => {
        const list = await readList();
        if (!list.items.some(item => item.id === id)) return null;
        const text: unknown = (await area.get(textKey(id)))[textKey(id)];
        return typeof text === 'string' ? text : '';
      }),
    adopt: (content, provider, link, preferredId) =>
      serial(async (): Promise<ScratchResult<ReplicaEntry>> => {
        try {
          const list = await readList();
          const at = content.createdMs ?? now();
          const result = made(
            list,
            {
              name: seedName({ name: content.name, text: '' }),
              language: knownLanguage(content.language),
              createdMs: at,
              updatedMs: now(),
              chars: content.text.length,
              rev: 1,
              links: { [provider]: { ...link, rev: 1 } },
            },
            content.text,
            preferredId,
          );
          if ('kind' in result) return refused(result);
          await put(result.list, result.texts);
          return { ok: true, value: result.entry };
        } catch (error) {
          return refused(refusalOf(error));
        }
      }),
    take: (id, expectRev, next, provider, link) =>
      serial(async () => {
        try {
          const list = await readList();
          const at = list.items.findIndex(item => item.id === id);
          if (at < 0) return refused({ kind: 'missing' });
          const before = list.items[at]!;
          if (before.rev !== expectRev) return { ok: false as const, moved: true as const };
          const big = next.text !== undefined ? tooLarge(next.text) : null;
          if (big) return refused(big);
          const rev = before.rev + 1;
          const item: ReplicaEntry = {
            ...before,
            ...(next.name !== undefined && { name: seedName({ name: next.name, text: '' }) }),
            ...(next.language !== undefined && { language: knownLanguage(next.language) }),
            ...(next.text !== undefined && { chars: next.text.length }),
            updatedMs: now(),
            rev,
            links: { ...before.links, [provider]: { ...link, rev } },
          };
          list.items[at] = item;
          await put(list, next.text !== undefined ? { [textKey(id)]: next.text } : {});
          return { ok: true as const, value: item };
        } catch (error) {
          return refused(refusalOf(error));
        }
      }),
    link: (id, provider, link) =>
      serial(async () => {
        const list = await readList();
        const item = list.items.find(i => i.id === id);
        if (item) item.links = { ...item.links, [provider]: link };
        else {
          // Deleted while it was being pushed: the provider's copy is to be deleted too.
          const tomb = list.deleted.find(t => t.id === id);
          if (tomb) tomb.links = { ...tomb.links, [provider]: link };
          else
            list.deleted.push({
              id,
              name: link.name,
              language: link.language,
              deletedMs: now(),
              links: { [provider]: link },
            });
        }
        await put(list);
      }),
    fork: content =>
      serial(async (): Promise<ScratchResult<ReplicaEntry>> => {
        try {
          const list = await readList();
          const language = knownLanguage(content.language);
          const result = made(
            list,
            {
              name: freeName(list.items, seedName({ name: content.name, text: '' }), language),
              language,
              createdMs: now(),
              updatedMs: now(),
              chars: content.text.length,
              rev: 1,
              links: {},
            },
            content.text,
          );
          if ('kind' in result) return refused(result);
          await put(result.list, result.texts);
          return { ok: true, value: result.entry };
        } catch (error) {
          return refused(refusalOf(error));
        }
      }),
    forget: (id, expectRev, provider) =>
      serial(async () => {
        const list = await readList();
        const item = list.items.find(i => i.id === id);
        if (!item || item.rev !== expectRev) return false;
        const others = withoutLink(item.links, provider);
        list.items = list.items.filter(i => i !== item);
        if (Object.keys(others).length)
          list.deleted.push({ id, name: item.name, language: item.language, deletedMs: now(), links: others });
        await put(list);
        await area.remove(textKey(id)).catch(() => undefined);
        return true;
      }),
    unlink: (id, provider) =>
      serial(async () => {
        const list = await readList();
        const item = list.items.find(i => i.id === id);
        if (!item?.links[provider]) return;
        item.links = withoutLink(item.links, provider);
        await put(list);
      }),
    unlinkDeleted: (id, provider) =>
      serial(async () => {
        const list = await readList();
        const tomb = list.deleted.find(t => t.id === id);
        if (!tomb?.links[provider]) return;
        tomb.links = withoutLink(tomb.links, provider);
        await put(list);
      }),
    seen: (provider, scope, remoteIds) =>
      serial(async () => {
        const list = await readList();
        let changed = list.scopes?.[provider] !== scope;
        for (const entry of [...list.items, ...list.deleted]) {
          const link = entry.links[provider];
          if (!link || !remoteIds.has(link.remoteId) || (link.scope === scope && !link.mirror)) continue;
          const next: ScratchLink = { ...link, scope };
          delete next.mirror;
          entry.links = { ...entry.links, [provider]: next };
          changed = true;
        }
        // Nothing new: no write, and no tab is woken for it.
        if (changed) await put({ ...list, scopes: { ...list.scopes, [provider]: scope } });
      }),
  };

  return {
    id: options.id,
    keeps: options.keeps,
    sync,
    list: () =>
      serial(async (): Promise<ScratchList> => {
        try {
          const list = await readList();
          return { scratches: list.items.map(infoOf).sort(byName), lastLanguage: list.lastLanguage };
        } catch {
          return { scratches: [], lastLanguage: SCRATCH_DEFAULT_LANGUAGE };
        }
      }),
    read: id => sync.text(id),
    create: (language, seed) =>
      serial(async (): Promise<ScratchResult<ScratchInfo>> => {
        try {
          const list = await readList();
          const known = knownLanguage(language);
          const at = now();
          const result = made(
            list,
            {
              name: seed ? freeName(list.items, seedName(seed), known) : newName(list.items, known),
              language: known,
              createdMs: at,
              updatedMs: at,
              chars: (seed?.text ?? '').length,
              rev: 1,
              links: {},
            },
            seed?.text ?? '',
          );
          if ('kind' in result) return refused(result);
          await put({ ...result.list, lastLanguage: known }, result.texts);
          return { ok: true, value: infoOf(result.entry) };
        } catch (error) {
          return refused(refusalOf(error));
        }
      }),
    write: (id, text, baseRev) => {
      const big = tooLarge(text);
      if (big) return Promise.resolve(refused(big));
      return serial(async (): Promise<ScratchResult<ScratchWritten>> => {
        try {
          const list = await readList();
          const at = list.items.findIndex(item => item.id === id);
          if (at < 0) return refused({ kind: 'missing' });
          const before = list.items[at]!;
          const texts: Record<string, string> = { [textKey(id)]: text };
          let copied: ReplicaEntry | undefined;
          if (baseRev !== undefined && before.rev !== baseRev) {
            // Changed meanwhile (another tab, the sync engine): that version stays, as a copy with a new name.
            const theirs: unknown = (await area.get(textKey(id)))[textKey(id)];
            const other = typeof theirs === 'string' ? theirs : '';
            if (other !== text) {
              const copy = made(
                list,
                {
                  name: freeName(list.items, before.name, before.language),
                  language: before.language,
                  createdMs: now(),
                  updatedMs: now(),
                  chars: other.length,
                  rev: 1,
                  links: {},
                },
                other,
              );
              if ('kind' in copy) return refused(copy);
              list.items = copy.list.items;
              Object.assign(texts, copy.texts);
              copied = copy.entry;
            }
          }
          const item: ReplicaEntry = { ...before, chars: text.length, updatedMs: now(), rev: before.rev + 1 };
          list.items[list.items.findIndex(i => i.id === id)] = item;
          await put(list, texts);
          return { ok: true, value: { ...infoOf(item), ...(copied && { copied: infoOf(copied) }) } };
        } catch (error) {
          return refused(refusalOf(error));
        }
      });
    },
    rename: (id, typed) =>
      change(id, item => {
        const parsed = parseName(typed, item.language);
        return parsed ? { ...item, ...parsed } : item;
      }),
    setLanguage: (id, language) => change(id, item => ({ ...item, language: knownLanguage(language) })),
    remove: id =>
      serial(async (): Promise<ScratchResult<null>> => {
        try {
          const list = await readList();
          const item = list.items.find(i => i.id === id);
          list.items = list.items.filter(i => i.id !== id);
          // Linked somewhere: deleted there too, by the engine (the companion keeps it in its trash for 30 days).
          if (item && Object.keys(item.links).length)
            list.deleted.push({ id, name: item.name, language: item.language, deletedMs: now(), links: item.links });
          // The list first: a text left behind by a failed second step is never shown, a listed scratch without its
          // text would be.
          await put(list);
          await area.remove(textKey(id));
          return { ok: true, value: null };
        } catch (error) {
          return refused(refusalOf(error));
        }
      }),
    subscribe(listener) {
      listeners.add(listener);
      const events = options.events;
      const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
        if (name === 'local' && SCRATCHES_KEY in changes) listener();
      };
      events?.addListener(on);
      return () => {
        listeners.delete(listener);
        events?.removeListener(on);
      };
    },
  };
};

/** A storage area in the page's memory, shaped as `chrome.storage.local` (values copied in and out as JSON). */
export const memoryArea = (): ScratchArea & { rows: Map<string, unknown> } => {
  const rows = new Map<string, unknown>();
  const copy = (value: unknown): unknown => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
  const keysOf = (keys: unknown): string[] =>
    keys === null || keys === undefined
      ? [...rows.keys()]
      : typeof keys === 'string'
        ? [keys]
        : Array.isArray(keys)
          ? (keys as string[])
          : Object.keys(keys as object);
  return {
    rows,
    get: ((keys?: unknown) =>
      Promise.resolve(
        Object.fromEntries(keysOf(keys).flatMap(k => (rows.has(k) ? [[k, copy(rows.get(k))]] : []))),
      )) as ScratchArea['get'],
    set: ((items: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(items)) rows.set(k, copy(v));
      return Promise.resolve();
    }) as ScratchArea['set'],
    remove: ((keys: string | string[]) => {
      for (const k of typeof keys === 'string' ? [keys] : keys) rows.delete(k);
      return Promise.resolve();
    }) as ScratchArea['remove'],
  };
};

/** The browser's Web Lock for the tabs' turn, where it has them (the extension's pages, and a web page's: ./webStorage.ts). */
export const webLock = (): (<T>(run: () => Promise<T>) => Promise<T>) | undefined => {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks ? <T>(run: () => Promise<T>) => locks.request(SCRATCH_LOCK, run) as Promise<T> : undefined;
};

/** The copy kept in the extension's storage: it survives a reload and the browser's restart. */
export const chromeScratches = (): ScratchReplica =>
  typeof chrome !== 'undefined' && chrome.storage?.local
    ? areaScratches(chrome.storage.local, {
        id: 'chrome-storage-local',
        keeps: true,
        lock: webLock(),
        events: chrome.storage.onChanged ?? null,
      })
    : memoryScratches();

/** The copy kept while the page is open: a host without the extension's storage, and tests. */
export const memoryScratches = (area: ScratchArea = memoryArea()): ScratchReplica =>
  areaScratches(area, { id: 'memory', keeps: false });
