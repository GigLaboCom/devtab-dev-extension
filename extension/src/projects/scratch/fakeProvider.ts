/**
 * A provider of sync in the page's memory (tests; ./provider.ts): what the engine meets of a real one, made to order — its
 * scratches with versions, reach or no reach (`unavailable`), a failing call (`failNext`), a quota (`most`, `maxChars`),
 * another place's edit (`edit`, `drop`), a list for each browser profile (`byProfile`, `whose`), the calls counted. It
 * stands for the DevTab.Dev server too (D59: its place in the factory, no network): the engine takes it with no change.
 */
import { SCRATCH_ID_SHAPE, scratchId } from './store';
import type {
  ProviderAnswer,
  RemoteChangeSaid,
  RemoteScratch,
  RemoteText,
  ScratchSyncProvider,
  ScratchUnavailable,
} from './provider';
import type { ScratchProviderId } from './store';

export interface FakeProvider extends ScratchSyncProvider {
  /** Its scratches, by its id. */
  readonly files: Map<string, RemoteText>;
  /** Why it cannot be reached now; null — it can. */
  reach: ScratchUnavailable | null;
  /** With `byProfile`: whose list it gives now — a profile's id, or null: everybody's (a companion without profiles). */
  whose: string | null;
  /** With `byProfile`: the profiles that hold a scratch, by its id. */
  readonly holders: Map<string, Set<string>>;
  /** The calls made, by method. */
  readonly calls: Record<string, number>;
  /** The next call of `method` throws `message`. */
  failNext(method: 'list' | 'read' | 'create' | 'write' | 'remove', message?: string): void;
  /** Another place's change of a scratch (a new version); `name`/`language` too when given. */
  edit(id: string, change: { text?: string; name?: string; language?: string }): void;
  /** Another place's new scratch, of the profiles named (`of`; else of the one listed now); its id. */
  add(spec: { name?: string; language?: string; text?: string; id?: string; of?: readonly string[] }): string;
  /** Another place's deletion. */
  drop(id: string): void;
  /** The listeners of `subscribe`, told now — with one scratch's state when given (as the companion's event says it). */
  tell(said?: RemoteChangeSaid): void;
}

export interface FakeProviderOptions {
  id?: ScratchProviderId | `test-${string}`;
  /** Whether it keeps the copy's ids (Chrome sync does; the companion gives its own). */
  keepsIds?: boolean;
  /** The most scratches it keeps. */
  most?: number;
  /** The longest text it keeps, in UTF-16 units. */
  maxChars?: number;
  /** Whether a rename moves the version (Chrome sync's does; the companion's does not). */
  renameMovesVersion?: boolean;
  /** Whether it keeps a list for each browser profile, as a companion with profiles does (`scope()`). */
  byProfile?: boolean;
  /** Whether it tells every change itself (`pushes()`: the companion with `scratch.changed`). */
  pushes?: boolean;
}

export const fakeProvider = (options: FakeProviderOptions = {}): FakeProvider => {
  const files = new Map<string, RemoteText>();
  const failing = new Map<string, string>();
  const listeners = new Set<(said?: RemoteChangeSaid) => void>();
  const calls: Record<string, number> = { list: 0, read: 0, create: 0, write: 0, remove: 0 };
  let versions = 0;
  let clock = 1_000;
  const version = (): string => `v${++versions}`;
  const fail = (method: string): void => {
    calls[method] = (calls[method] ?? 0) + 1;
    const message = failing.get(method);
    if (message !== undefined) {
      failing.delete(method);
      throw new Error(message);
    }
  };
  const summary = ({ text: _text, ...rest }: RemoteText): RemoteScratch => ({ ...rest, chars: _text.length });
  const tooMany = (): ProviderAnswer<never> | null =>
    options.most !== undefined && files.size >= options.most
      ? { ok: false, refused: { kind: 'too-many', max: options.most } }
      : null;
  const tooLong = (text: string): ProviderAnswer<never> | null =>
    options.maxChars !== undefined && text.length > options.maxChars
      ? { ok: false, refused: { kind: 'too-large', max: options.maxChars, chars: text.length } }
      : null;

  const holders = new Map<string, Set<string>>();
  /** Whether the list given now has it. */
  const listed = (id: string): boolean => provider.whose === null || holders.get(id)?.has(provider.whose) === true;
  const hold = (id: string, of: readonly string[]): void => void holders.set(id, new Set(of));

  const provider: FakeProvider = {
    id: options.id ?? 'test-fake',
    files,
    reach: null,
    whose: null,
    holders,
    calls,
    unavailable: () => provider.reach,
    ...(options.byProfile && { scope: () => provider.whose }),
    list: () => {
      try {
        fail('list');
      } catch (error) {
        return Promise.reject(error);
      }
      return Promise.resolve([...files.values()].filter(f => listed(f.id)).map(summary));
    },
    read: id => {
      try {
        fail('read');
      } catch (error) {
        return Promise.reject(error);
      }
      const file = listed(id) ? files.get(id) : undefined;
      return Promise.resolve(file ? { ...file } : null);
    },
    create: async content => {
      fail('create');
      const refused = tooMany() ?? tooLong(content.text);
      if (refused) return refused;
      let id =
        options.keepsIds && content.id && SCRATCH_ID_SHAPE.test(content.id) && !files.has(content.id)
          ? content.id
          : scratchId();
      while (files.has(id)) id = scratchId();
      const file: RemoteText = {
        id,
        name: content.name,
        language: content.language,
        text: content.text,
        version: version(),
        modifiedMs: ++clock,
      };
      files.set(id, file);
      hold(id, provider.whose === null ? [] : [provider.whose]);
      return { ok: true, value: summary(file) };
    },
    write: async (id, baseVersion, change) => {
      fail('write');
      const file = listed(id) ? files.get(id) : undefined;
      if (!file) return { ok: false, refused: { kind: 'missing' } };
      if (change.text !== undefined) {
        if (file.version !== baseVersion) return { ok: false, conflict: file.version };
        const refused = tooLong(change.text);
        if (refused) return refused;
      }
      const moves = change.text !== undefined || options.renameMovesVersion;
      const next: RemoteText = {
        ...file,
        ...(change.text !== undefined && { text: change.text }),
        ...(change.name !== undefined && { name: change.name }),
        ...(change.language !== undefined && { language: change.language }),
        ...(moves && { version: version() }),
        modifiedMs: ++clock,
      };
      files.set(id, next);
      return { ok: true, value: summary(next) };
    },
    remove: async id => {
      fail('remove');
      // Out of this profile; gone once no other holds it.
      if (provider.whose !== null) holders.get(id)?.delete(provider.whose);
      if (provider.whose === null || !holders.get(id)?.size) files.delete(id);
      return { ok: true, value: null };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    pushes: () => options.pushes === true,
    failNext(method, message = `${method} failed`) {
      failing.set(method, message);
    },
    edit(id, change) {
      const file = files.get(id);
      if (!file) throw new Error(`no ${id}`);
      files.set(id, {
        ...file,
        ...change,
        ...(change.text !== undefined && { version: version() }),
        modifiedMs: ++clock,
      });
    },
    add({ name = 'scratch', language = 'text', text = '', id, of }) {
      const made = id ?? scratchId();
      files.set(made, { id: made, name, language, text, version: version(), modifiedMs: ++clock });
      hold(made, of ?? (provider.whose === null ? [] : [provider.whose]));
      return made;
    },
    drop(id) {
      files.delete(id);
    },
    tell(said) {
      for (const listener of [...listeners]) listener(said);
    },
  };
  return provider;
};
