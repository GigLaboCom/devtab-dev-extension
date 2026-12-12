/**
 * The copy on a web page (./webStorage.ts): the contract of seam `ScratchStore` (./contract.ts) over IndexedDB, and what
 * only this area has — one transaction per `set`, the rows as chrome.storage.local holds them, a second tab that hears
 * the first on the channel, a full browser read as `full`.
 */
import { scratchStoreContract } from './contract';
import { SCRATCHES_KEY, SCRATCH_TEXT_PREFIX } from './storage';
import { indexedDbArea, webScratches } from './webStorage';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, describe, expect, it } from 'vitest';
import type { ScratchResult } from './store';

const value = <T>(result: ScratchResult<T>): T => {
  if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refused)}`);
  return result.value;
};

let channels: BroadcastChannel[] = [];
/** A channel of its own per test, so the tests do not hear each other. */
let channelName = '';
const channel = (): BroadcastChannel => {
  const made = new BroadcastChannel(channelName);
  channels.push(made);
  return made;
};
afterEach(() => {
  for (const c of channels) c.close();
  channels = [];
});

let run = 0;
const fresh = () => {
  run++;
  channelName = `devtab-scratches-test-${run}`;
  return new IDBFactory();
};

scratchStoreContract('IndexedDB on a web page', () => {
  const factory = fresh();
  return {
    store: webScratches({ factory, channel }),
    reopen: () => webScratches({ factory, channel }),
  };
});

/** Waits until `check` holds (the channel delivers in a task of its own). */
const until = async (check: () => boolean | Promise<boolean>, ms = 2000): Promise<void> => {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise(r => setTimeout(r, 5));
  }
};

describe('the copy in IndexedDB', () => {
  it('keeps the rows as chrome.storage.local does: the list, and one row per text', async () => {
    const factory = fresh();
    const store = webScratches({ factory, channel: null });
    const a = value(await store.create('rust'));
    await store.write(a.id, 'fn main() {}\n');
    const area = indexedDbArea({ factory, channel: null });
    const rows = await area.get(null);
    expect(Object.keys(rows).sort()).toEqual([SCRATCHES_KEY, `${SCRATCH_TEXT_PREFIX}${a.id}`].sort());
    expect(rows[`${SCRATCH_TEXT_PREFIX}${a.id}`]).toBe('fn main() {}\n');
    expect(rows[SCRATCHES_KEY]).toMatchObject({ version: 1, lastLanguage: 'rust' });
    area.close();
  });

  it('writes the list and a text in one transaction: a refused write leaves both as they were', async () => {
    const factory = fresh();
    const area = indexedDbArea({ factory, channel: null });
    await area.set({ a: 1, b: 'x' });
    const put = IDBObjectStore.prototype.put;
    let calls = 0;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      if (++calls === 2) throw new DOMException('refused', 'DataError');
      return put.apply(this, args);
    };
    try {
      await expect(area.set({ a: 2, b: 'y' })).rejects.toThrow('refused');
    } finally {
      IDBObjectStore.prototype.put = put;
    }
    expect(await area.get(null)).toEqual({ a: 1, b: 'x' });
    await area.remove(['a']);
    expect(await area.get(null)).toEqual({ b: 'x' });
    area.close();
  });

  it('a second tab hears the first: a new scratch, a rename, a deletion', async () => {
    const factory = fresh();
    const first = webScratches({ factory, channel });
    const second = webScratches({ factory, channel });
    let heard = 0;
    const stop = second.subscribe?.(() => heard++);
    const a = value(await first.create('python'));
    await until(() => heard >= 1);
    expect((await second.list()).scratches.map(s => s.id)).toEqual([a.id]);
    await first.rename(a.id, 'probe');
    await until(() => heard >= 2);
    expect((await second.list()).scratches[0]?.name).toBe('probe');
    await first.remove(a.id);
    await until(async () => (await second.list()).scratches.length === 0);
    stop?.();
  });

  it('an edit from an older revision in another tab keeps the newer text as a copy', async () => {
    const factory = fresh();
    const first = webScratches({ factory, channel });
    const second = webScratches({ factory, channel });
    const a = value(await first.create('text'));
    const rev = a.rev;
    await first.write(a.id, 'from the first tab', rev);
    const written = value(await second.write(a.id, 'from the second tab', rev));
    expect(written.copied).toBeDefined();
    expect(await first.read(a.id)).toBe('from the second tab');
    expect(await first.read(written.copied!.id)).toBe('from the first tab');
  });

  it('a browser out of room is `full`, and what was kept stays', async () => {
    const factory = fresh();
    const store = webScratches({ factory, channel: null });
    const a = value(await store.create('text'));
    await store.write(a.id, 'kept');
    // The quota's error as browsers name it.
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    };
    try {
      expect(await store.write(a.id, 'more')).toEqual({ ok: false, refused: { kind: 'full' } });
    } finally {
      IDBObjectStore.prototype.put = put;
    }
    expect(await store.read(a.id)).toBe('kept');
  });
});
