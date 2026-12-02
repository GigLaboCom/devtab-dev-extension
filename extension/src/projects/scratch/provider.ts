/**
 * A provider of sync for scratches (D59): a place the copy in this browser (./storage.ts) is kept in step with, behind one
 * interface — the disk through the companion (./disk.ts, `scratch.*`, the default), Chrome sync (./sync.ts), and later
 * the DevTab.Dev server, with no change to the engine (./engine.ts). The companion is one provider, not a special case.
 *
 * A provider knows nothing of the copy. It lists its scratches with their versions — opaque strings, compared only for
 * equality, that move with every change of the text (a rename may keep it: the companion's does) —, reads one, makes
 * one, writes one from the version it was read at (`conflict` with the version it has now, nothing written, when it
 * changed meanwhile), and deletes one. Whether it can be reached now is `unavailable()`; `subscribe` tells when that or
 * its scratches change, so the engine goes again. Every implementation passes the same suite (./providerContract.ts).
 */
import type { ScratchRefusal, ScratchProviderId, ScratchRoom } from './store';

/** A provider's scratch as it lists it. */
export interface RemoteScratch {
  /** The provider's own id: the companion gives it; Chrome sync keeps the copy's. */
  id: string;
  /** Without the extension: the extension is the language's. */
  name: string;
  /** As the provider keeps it (a language the editor does not know is kept as it is there). */
  language: string;
  /** Opaque, compared only for equality: moves with every change of the text. */
  version: string;
  modifiedMs: number;
  /** The text's size in UTF-8 bytes (the disk's `size`), when the provider says it. */
  bytes?: number;
  /** The text's length in UTF-16 units, when the provider says it (Chrome sync). */
  chars?: number;
}

export interface RemoteText extends RemoteScratch {
  text: string;
}

/**
 * Why a provider cannot be reached now: the companion is still being reached (`connecting`), is not connected
 * (`no-companion`), does not keep scratches (`not-offered`: a companion before `scratch.*`); the page has no Chrome sync
 * (`no-sync`); the provider is not built yet (`not-built`: the DevTab.Dev server).
 */
export type ScratchUnavailable = 'connecting' | 'no-companion' | 'not-offered' | 'no-sync' | 'not-built';

/** A provider's answer: done; changed there meanwhile (its version now); or refused, with why. */
export type ProviderAnswer<T> =
  { ok: true; value: T } | { ok: false; conflict: string } | { ok: false; refused: ScratchRefusal };

/** What a new scratch is made from. `id` — the copy's, which a provider that names its own scratches ignores. */
export interface RemoteContent {
  id?: string;
  name: string;
  language: string;
  text: string;
}

/** A change of a scratch there: its text (from `baseVersion`), and a new name or language. */
export interface RemoteChange {
  text?: string;
  name?: string;
  language?: string;
}

export interface ScratchSyncProvider {
  readonly id: ScratchProviderId | `test-${string}`;
  /** Null when it can be reached now; else why not. */
  unavailable(): ScratchUnavailable | null;
  list(): Promise<RemoteScratch[]>;
  /** Null when there is no such scratch there. */
  read(id: string): Promise<RemoteText | null>;
  create(content: RemoteContent): Promise<ProviderAnswer<RemoteScratch>>;
  /** A text is written only from `baseVersion`; a name or language alone may be taken whatever the version. */
  write(id: string, baseVersion: string, change: RemoteChange): Promise<ProviderAnswer<RemoteScratch>>;
  /** A scratch not there any more is no refusal: what was asked for is so. */
  remove(id: string): Promise<ProviderAnswer<null>>;
  /** How full it is, where its quota is small enough to say (Chrome sync). */
  room?(): Promise<ScratchRoom | null>;
  /** Its reach or its scratches changed (the companion connected; another computer wrote Chrome sync); the undo. */
  subscribe?(listener: () => void): () => void;
}
