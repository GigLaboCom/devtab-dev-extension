/**
 * The sync engine of scratches (D59): it keeps the copy in this browser (./storage.ts, the page's one list) in step with
 * each provider the person turned on (./provider.ts) — when it starts, when a provider can be reached again, at once when
 * a provider says one of its scratches changed (the companion's `scratch.changed`, D63: not for a state the copy has —
 * its own write told back), a moment after a change here, and every `SYNC_PERIOD_MS` while a provider turned on does not
 * tell its changes by itself (`pushes()`: a companion before the event). For each scratch it remembers, per
 * provider, the link the copy keeps (its id there, the version there, and the revision, name, language and text both
 * had when they were last the same), and a pass over one provider brings the two sides together:
 *
 *   - new there → made here (its id here is the provider's when free: the address the companion's shortcut opens names
 *     the scratch here too); new here → made there;
 *   - changed on one side only → taken by the other (a text from its version; a new name or language on its own);
 *   - changed on both sides — the texts differ → nothing is lost (D59): the version there is kept here as a copy with a
 *     new name (`name_1`, …, the companion's rule), and this browser's is written over it there; the same text on both →
 *     only linked again;
 *   - deleted here → deleted there (the companion keeps it in its trash for 30 days), unless it changed there since:
 *     then it comes back here; deleted there and not changed here → deleted here, and at the other providers next;
 *     deleted there but changed here → made there again.
 *
 * Missing from a provider's list is not always deleted there. A companion that keeps scratches by browser profile
 * (../profiles.ts) lists this profile's only, and whose list it is can change under the copy: the companion was updated
 * or put back, its record of the profiles was made anew, or the person said this browser is a new profile or another
 * one. So a scratch counts as deleted there only when it is missing from the list it was in — the same profile's
 * (`ScratchLink.scope`), or everybody's, from a companion that knows no profiles. Missing from any other list it stays
 * here and is made there again, in this profile: no first list after a change of whose list it is deletes a text here.
 * One more is let go: a scratch that came here from everybody's list, between two lists of this same profile, and was
 * not changed here (`mirror`) — another profile's, which the companion showed only while it knew none.
 *
 * A provider that cannot be reached waits (said in the status, the changes go when it can); a pass that fails is tried
 * again on the next occasion; a scratch a provider refuses (its quota, its most scratches, a text too long for it) stays
 * here and is said, and one this browser cannot take (longer than `SCRATCH_MAX_CHARS`, the copy full) stays there and is
 * said. Each step changes the copy only from the revision it read (`take`, `forget`), so a person's edit made meanwhile
 * is never covered: it is met on the next pass. The tabs take turns (a Web Lock): a pass waits for another tab's, which
 * leaves it little to do.
 */
import { textHash } from './storage';
import { SCRATCH_MAX_CHARS, knownLanguage } from './store';
import type { RemoteChangeSaid, RemoteScratch, ScratchSyncProvider, ScratchUnavailable } from './provider';
import type { ReplicaEntry, ScratchLink, ScratchReplica } from './storage';
import type { ScratchProviderId, ScratchRefusal, ScratchRoom } from './store';

/** How often a pass is made while nothing else asks for one — only while a provider does not tell its changes itself. */
export const SYNC_PERIOD_MS = 30_000;
/** How long after a change here a pass is made (an autosave every second makes one pass, not one each). */
export const SYNC_DELAY_MS = 1_500;
/** The Web Lock of a pass. */
export const SYNC_LOCK = 'devtab-scratch-sync';

/** A scratch named in the status: its name and language, for its file name. */
export interface NamedScratch {
  name: string;
  language: string;
}

export interface ProviderStatus {
  id: ScratchProviderId | `test-${string}`;
  /** `waiting` — it cannot be reached now (`unavailable` says why); `failed` — the last pass did not end (`error`). */
  state: 'syncing' | 'synced' | 'waiting' | 'failed';
  unavailable?: ScratchUnavailable;
  error?: string;
  /** When the last pass ended. */
  syncedMs?: number;
  /** Scratches of this browser the provider did not take, with why (they stay here). */
  notThere: (NamedScratch & { id: string; refused: ScratchRefusal })[];
  /** The provider's scratches this browser could not take, with why (they stay there). */
  notHere: (NamedScratch & { refused: ScratchRefusal })[];
  /** How full it is, where it says (Chrome sync). */
  room?: ScratchRoom | null;
}

/** A conflict met: the scratch here, and the copy the other version was kept as. */
export interface SyncConflict {
  provider: string;
  scratch: NamedScratch;
  copy: NamedScratch;
  atMs: number;
}

export interface SyncStatus {
  providers: ProviderStatus[];
  /** The conflicts this page met, latest last. */
  conflicts: SyncConflict[];
}

export interface ScratchSync {
  status(): SyncStatus;
  subscribe(listener: () => void): () => void;
  /** A pass now, after the one going on (in this tab or another). */
  run(): Promise<void>;
  /** The passes on their occasions (start, changes, the period); the undo. */
  start(): () => void;
}

export interface ScratchSyncOptions {
  replica: ScratchReplica;
  /** The providers turned on, in order; asked at each pass. */
  providers: () => readonly ScratchSyncProvider[];
  now?: () => number;
  periodMs?: number;
  delayMs?: number;
  /** The tabs' turn: a pass waits for another tab's (which leaves it little to do). Absent: this page only. */
  lock?: (run: () => Promise<void>) => Promise<void>;
  timers?: {
    set(run: () => void, ms: number): unknown;
    clear(timer: unknown): void;
    every(run: () => void, ms: number): unknown;
    stop(timer: unknown): void;
  };
}

const KEEP_CONFLICTS = 20;
/** How often a list is asked for again, at most, when whose it is changed while it was read. */
const LIST_TRIES = 3;

/** Whose list a provider gives now; undefined — it keeps one for everybody. */
const scopeOf = (provider: ScratchSyncProvider): string | null | undefined => provider.scope?.();

/** A provider's list, and whose it is: the same before it was asked for and after it came. */
const listOf = async (
  provider: ScratchSyncProvider,
): Promise<{ scope: string | null | undefined; remote: RemoteScratch[] }> => {
  for (let tries = 0; tries < LIST_TRIES; tries++) {
    const scope = scopeOf(provider);
    const remote = await provider.list();
    if (scopeOf(provider) === scope) return { scope, remote };
  }
  throw new Error('the browser profile changed while its scratches were read');
};

/** A provider's language as the copy keeps it: the editor's, or plain text. */
const localLanguage = (language: string): string => knownLanguage(language);

export const scratchSync = (options: ScratchSyncOptions): ScratchSync => {
  const { replica } = options;
  const now = options.now ?? Date.now;
  const periodMs = options.periodMs ?? SYNC_PERIOD_MS;
  const delayMs = options.delayMs ?? SYNC_DELAY_MS;
  const timers = options.timers ?? {
    set: (run: () => void, ms: number) => setTimeout(run, ms),
    clear: (timer: unknown) => clearTimeout(timer as ReturnType<typeof setTimeout>),
    every: (run: () => void, ms: number) => setInterval(run, ms),
    stop: (timer: unknown) => clearInterval(timer as ReturnType<typeof setInterval>),
  };
  const lock = options.lock ?? ((run: () => Promise<void>) => run());
  const sync = replica.sync;

  const statuses = new Map<string, ProviderStatus>();
  const conflicts: SyncConflict[] = [];
  /** Scratches of a provider too long to take here, by provider and id: not read again until their version moves. */
  const tooLong = new Map<string, { version: string; said: ProviderStatus['notHere'][number] }>();
  /** A write there met a change there: once more, soon. */
  let again = false;
  const listeners = new Set<() => void>();
  let snapshot: SyncStatus = { providers: [], conflicts: [] };
  const tell = (): void => {
    const ids = options.providers().map(p => p.id);
    snapshot = {
      providers: ids.map(id => statuses.get(id) ?? { id, state: 'syncing', notThere: [], notHere: [] }),
      conflicts: [...conflicts],
    };
    for (const listener of [...listeners]) listener();
  };
  const setStatus = (id: ProviderStatus['id'], change: Partial<ProviderStatus>): void => {
    const before = statuses.get(id) ?? { id, state: 'syncing' as const, notThere: [], notHere: [] };
    statuses.set(id, { ...before, ...change });
  };

  /** One pass over one provider that can be reached. */
  const syncWith = async (provider: ScratchSyncProvider): Promise<void> => {
    const at = provider.id;
    const notThere: ProviderStatus['notThere'] = [];
    const notHere: ProviderStatus['notHere'] = [];
    const { scope, remote } = await listOf(provider);
    const byId = new Map(remote.map(r => [r.id, r]));
    const { items, deleted, scopes } = await sync.state();
    /** Missing from this list, was it deleted there? Not when it was in another's. */
    const gone = (link: ScratchLink): boolean =>
      typeof scope !== 'string' || link.scope === scope || (link.mirror === true && scopes[at] === scope);
    /** Whose list a scratch made or met there now is in (`before`: its link so far). */
    const placed = (before?: Pick<ScratchLink, 'scope'>): Pick<ScratchLink, 'scope'> => {
      const now = scopeOf(provider) === scope ? scope : undefined;
      const whose = typeof now === 'string' ? now : before?.scope;
      return whose === undefined ? {} : { scope: whose };
    };
    /** The same, for a scratch taken as it is there: one of everybody's list is not this browser's own. */
    const taken = (mirror: boolean, before?: ScratchLink): Pick<ScratchLink, 'scope' | 'mirror'> => ({
      ...placed(before),
      ...(mirror && scope === null && { mirror: true as const }),
    });
    // The provider's scratches the copy knows: linked to a scratch here, or to one deleted here.
    const claimed = new Set<string>();
    for (const t of deleted) if (t.links[at]) claimed.add(t.links[at].remoteId);
    for (const e of items) if (e.links[at]) claimed.add(e.links[at].remoteId);

    const linkOf = (
      remoteId: string,
      version: string,
      rev: number,
      content: { name: string; language: string; hash: string },
    ): ScratchLink => ({
      remoteId,
      version,
      rev,
      ...content,
      ...placed(),
    });

    /** A scratch of the provider's made here, linked to it. */
    const adopt = async (r: RemoteScratch): Promise<void> => {
      const known = tooLong.get(`${at}:${r.id}`);
      if (known?.version === r.version) {
        notHere.push(known.said);
        return;
      }
      const long = (chars: number): void => {
        const said = {
          name: r.name,
          language: localLanguage(r.language),
          refused: { kind: 'too-large' as const, max: SCRATCH_MAX_CHARS, chars },
        };
        tooLong.set(`${at}:${r.id}`, { version: r.version, said });
        notHere.push(said);
      };
      // Surely too long, without reading it: more UTF-16 units than the copy keeps, or more than 3 bytes for each.
      if (r.chars !== undefined ? r.chars > SCRATCH_MAX_CHARS : (r.bytes ?? 0) > 3 * SCRATCH_MAX_CHARS)
        return long(r.chars ?? r.bytes ?? 0);
      const theirs = await provider.read(r.id);
      if (!theirs) return;
      if (theirs.text.length > SCRATCH_MAX_CHARS) return long(theirs.text.length);
      const made = await sync.adopt(
        { name: theirs.name, language: theirs.language, text: theirs.text },
        at,
        {
          remoteId: r.id,
          version: theirs.version,
          name: theirs.name,
          language: localLanguage(theirs.language),
          hash: textHash(theirs.text),
          ...taken(true),
        },
        r.id,
      );
      if (!made.ok) notHere.push({ name: r.name, language: localLanguage(r.language), refused: made.refused });
    };

    /** A scratch of this browser's made there, linked to it. */
    const push = async (e: ReplicaEntry): Promise<void> => {
      const text = await sync.text(e.id);
      if (text === null) return;
      const made = await provider.create({ id: e.id, name: e.name, language: e.language, text });
      if (!made.ok) {
        if ('refused' in made) notThere.push({ id: e.id, name: e.name, language: e.language, refused: made.refused });
        return;
      }
      await sync.link(
        e.id,
        at,
        linkOf(made.value.id, made.value.version, e.rev, { name: e.name, language: e.language, hash: textHash(text) }),
      );
    };

    /** Both sides of a linked scratch brought together. */
    const reconcile = async (e: ReplicaEntry, link: ScratchLink, r: RemoteScratch): Promise<void> => {
      const theirLanguage = localLanguage(r.language);
      const localChanged = e.rev !== link.rev;
      const remoteText = r.version !== link.version;
      const remoteName = r.name !== link.name;
      const remoteLanguage = theirLanguage !== link.language;
      if (!localChanged && !remoteText && !remoteName && !remoteLanguage) return;
      const mine = localChanged ? await sync.text(e.id) : null;
      if (localChanged && mine === null) return;
      const localText = mine !== null && textHash(mine) !== link.hash;
      // A new name or language: this browser's when it changed here, else the provider's.
      const name = e.name !== link.name ? e.name : r.name;
      const language = e.language !== link.language ? e.language : theirLanguage;
      // What the provider is to be given: a name or language it has not, and this browser's text when it changed here.
      const there = (text?: string) => ({
        ...(text !== undefined && { text }),
        ...(name !== r.name && { name }),
        ...(language !== theirLanguage && { language }),
      });

      if (remoteText && localText) {
        const theirs = await provider.read(r.id);
        if (!theirs) return;
        if (theirs.text === mine) {
          // The same text on both sides: linked again at the version there, a name or language as above.
          return settle(e, link, { ...r, version: theirs.version }, name, language, there(), textHash(mine));
        }
        // Changed on both sides: theirs stays here as a copy with a new name; this browser's goes there.
        const copy = await sync.fork({ name: theirs.name, language: theirs.language, text: theirs.text });
        if (!copy.ok) {
          notHere.push({ name: theirs.name, language: localLanguage(theirs.language), refused: copy.refused });
          return;
        }
        conflicts.push({
          provider: at,
          scratch: { name: e.name, language: e.language },
          copy: { name: copy.value.name, language: copy.value.language },
          atMs: now(),
        });
        conflicts.splice(0, Math.max(0, conflicts.length - KEEP_CONFLICTS));
        await write(e, link, theirs, mine!, name, language, there);
        return;
      }
      if (remoteText) {
        const theirs = await provider.read(r.id);
        if (!theirs) return;
        const meta = there();
        let version = theirs.version;
        if (meta.name !== undefined || meta.language !== undefined) {
          const written = await provider.write(r.id, theirs.version, meta);
          if (!written.ok) return failed(e, written);
          version = written.value.version;
        }
        await sync.take(e.id, e.rev, { text: theirs.text, name, language }, at, {
          remoteId: r.id,
          version,
          name,
          language,
          hash: textHash(theirs.text),
          ...taken(link.mirror === true && !localChanged, link),
        });
        return;
      }
      if (localText) {
        await write(e, link, r, mine!, name, language, there);
        return;
      }
      // Only a name or a language changed, on either side or both.
      await settle(e, link, r, name, language, there(), mine !== null ? textHash(mine) : link.hash);
    };

    /** No text to move: a name or language given there, taken here; the link at the version there. */
    const settle = async (
      e: ReplicaEntry,
      link: ScratchLink,
      r: Pick<RemoteScratch, 'id' | 'version'>,
      name: string,
      language: string,
      meta: { name?: string; language?: string },
      hash: string,
    ): Promise<void> => {
      let version = r.version;
      if (meta.name !== undefined || meta.language !== undefined) {
        const written = await provider.write(r.id, r.version, meta);
        if (!written.ok) return failed(e, written);
        version = written.value.version;
      }
      const next = {
        remoteId: r.id,
        version,
        name,
        language,
        hash,
        ...taken(link.mirror === true && e.rev === link.rev, link),
      };
      if (name !== e.name || language !== e.language) await sync.take(e.id, e.rev, { name, language }, at, next);
      else await sync.link(e.id, at, { ...next, rev: e.rev });
    };

    /** This browser's text written there from the version there; the link follows, and a name from there comes here. */
    const write = async (
      e: ReplicaEntry,
      link: ScratchLink,
      r: Pick<RemoteScratch, 'id' | 'version'>,
      text: string,
      name: string,
      language: string,
      there: (text?: string) => { text?: string; name?: string; language?: string },
    ): Promise<void> => {
      const written = await provider.write(r.id, r.version, there(text));
      if (!written.ok) return failed(e, written);
      const next = {
        remoteId: r.id,
        version: written.value.version,
        name,
        language,
        hash: textHash(text),
        ...placed(link),
      };
      if (name !== e.name || language !== e.language) await sync.take(e.id, e.rev, { name, language }, at, next);
      else await sync.link(e.id, at, { ...next, rev: e.rev });
    };

    /** A write there refused: said; a conflict (changed there meanwhile) is met on the next pass. */
    const failed = (
      e: ReplicaEntry,
      answer: { ok: false; conflict: string } | { ok: false; refused: ScratchRefusal },
    ): void => {
      if ('refused' in answer) notThere.push({ id: e.id, name: e.name, language: e.language, refused: answer.refused });
      else again = true;
    };

    // Deleted here.
    for (const t of deleted) {
      const link = t.links[at];
      if (!link) continue;
      const r = byId.get(link.remoteId);
      if (!r) {
        await sync.unlinkDeleted(t.id, at);
        continue;
      }
      if (r.version === link.version) {
        const removed = await provider.remove(r.id);
        if (removed.ok) await sync.unlinkDeleted(t.id, at);
        else if ('refused' in removed)
          notThere.push({ id: t.id, name: t.name, language: t.language, refused: removed.refused });
        continue;
      }
      // Changed there after it was deleted here: the change wins, the scratch comes back.
      await adopt(r);
      await sync.unlinkDeleted(t.id, at);
    }

    // Here.
    for (const e of items) {
      const link = e.links[at];
      if (!link) {
        // There under the same id, but never linked (the same scratch made in two places): compared, not doubled.
        const same = !claimed.has(e.id) ? byId.get(e.id) : undefined;
        if (same) {
          claimed.add(same.id);
          await reconcile(e, linkOf(same.id, '', 0, { name: e.name, language: e.language, hash: '' }), same);
        } else await push(e);
        continue;
      }
      const r = byId.get(link.remoteId);
      if (!r) {
        // Deleted there: here too, unless it changed here since — then it is made there again.
        if (gone(link) && e.rev === link.rev) {
          await sync.forget(e.id, e.rev, at);
          continue;
        }
        // Missing from a list it was never in: it stays, and is made in this one. Its link to the other goes first: should
        // this one refuse it, it is a scratch never sent, not one that was there and went.
        if (!gone(link)) await sync.unlink(e.id, at);
        await push(e);
        continue;
      }
      await reconcile(e, link, r);
    }

    // New there.
    for (const r of remote) if (!claimed.has(r.id)) await adopt(r);

    // The whole list was read and met: what it holds is this profile's, and whose list was last read is known.
    if (typeof scope === 'string' && scopeOf(provider) === scope) await sync.seen(at, scope, new Set(byId.keys()));

    setStatus(at, { notThere, notHere });
  };

  let running: Promise<void> | null = null;
  let queued: Promise<void> | null = null;

  const pass = async (): Promise<void> => {
    again = false;
    for (const provider of options.providers()) {
      const why = provider.unavailable();
      if (why) {
        setStatus(provider.id, { state: 'waiting', unavailable: why, error: undefined });
        continue;
      }
      setStatus(provider.id, { state: 'syncing', unavailable: undefined });
      tell();
      try {
        await syncWith(provider);
        const room = provider.room ? await provider.room().catch(() => null) : undefined;
        setStatus(provider.id, {
          state: 'synced',
          error: undefined,
          syncedMs: now(),
          ...(room !== undefined && { room }),
        });
      } catch (error) {
        setStatus(provider.id, { state: 'failed', error: error instanceof Error ? error.message : String(error) });
      }
    }
    tell();
  };

  /** Whether something here waits for a provider that can be reached: a scratch changed, new, or deleted. */
  const pending = async (): Promise<boolean> => {
    const reachable = options.providers().filter(p => !p.unavailable());
    if (!reachable.length) return false;
    const { items, deleted } = await sync.state();
    return reachable.some(p => {
      // What the provider refused waits for the period, not for a moment: it would refuse it again.
      const refused = new Set(statuses.get(p.id)?.notThere.map(n => n.id));
      const waits = (id: string): boolean => !refused.has(id);
      return (
        items.some(e => (!e.links[p.id] || e.links[p.id]!.rev !== e.rev) && waits(e.id)) ||
        deleted.some(t => t.links[p.id] && waits(t.id))
      );
    });
  };

  /** Whether the copy already has what a provider says of one of its scratches (its own write, told back). */
  const known = async (provider: string, said: RemoteChangeSaid): Promise<boolean> => {
    const { items, deleted } = await sync.state();
    const linked = (links: ReplicaEntry['links']) => links[provider]?.remoteId === said.id;
    if (said.deleted) return !items.some(e => linked(e.links)) && !deleted.some(t => linked(t.links));
    const entry = items.find(e => linked(e.links));
    const link = entry?.links[provider];
    return (
      !!entry &&
      !!link &&
      entry.rev === link.rev &&
      link.version === said.version &&
      link.name === said.name &&
      said.language !== null &&
      link.language === localLanguage(said.language)
    );
  };

  const run = (): Promise<void> => {
    if (running) {
      queued ??= running.then(() => {
        queued = null;
        return run();
      });
      return queued;
    }
    running = lock(pass)
      .catch(() => undefined)
      .finally(() => {
        running = null;
      });
    return running;
  };

  return {
    status: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    run,
    start() {
      let soon: unknown = null;
      let stopped = false;
      const later = (ms: number): void => {
        if (stopped) return;
        if (soon !== null) timers.clear(soon);
        soon = timers.set(() => {
          soon = null;
          void run().then(async () => {
            // Something changed here meanwhile, or a write met a change there: once more.
            if (!stopped && (again || (await pending().catch(() => false)))) later(delayMs);
          });
        }, ms);
      };
      later(0);
      // Every period — unless each provider that can be reached tells its changes by itself.
      const period = timers.every(() => {
        if (options.providers().some(p => p.unavailable() === null && p.pushes?.() !== true)) later(0);
      }, periodMs);
      const undo = [
        replica.subscribe?.(() => {
          if (!running) later(delayMs);
        }),
        ...options.providers().map(p =>
          p.subscribe?.(said => {
            if (!said) return later(delayMs);
            // One scratch changed there: at once, unless the copy already has that state.
            void known(p.id, said).then(
              has => has || later(0),
              () => later(0),
            );
          }),
        ),
      ];
      tell();
      return () => {
        stopped = true;
        if (soon !== null) timers.clear(soon);
        timers.stop(period);
        for (const u of undo) u?.();
      };
    },
  };
};

/** The browser's Web Lock of a pass, where it has them: one tab at a time. */
export const webSyncLock = (): ScratchSyncOptions['lock'] => {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks ? run => locks.request(SYNC_LOCK, run).then(() => undefined) : undefined;
};
