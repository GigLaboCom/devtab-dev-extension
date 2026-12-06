/**
 * For the tests: the Web Locks of one profile (`navigator.locks`) in memory, exclusive locks only — what
 * ./holders.ts's `webLocks` uses: `request` with or without `ifAvailable`, waiting in order, given up by its `signal`,
 * and `query`. A lock's callback runs a microtask after it is granted, as the browser's does. And the profile's
 * BroadcastChannels of one name: a message reaches every other channel a task later. Not part of the app.
 */

type Callback = (lock: Lock | null) => unknown;

export interface FakeLocks {
  readonly locks: LockManager;
  /** The names held now. */
  held(): string[];
}

export const fakeLocks = (): FakeLocks => {
  const holders = new Set<string>();
  const waiting = new Map<string, Array<() => void>>();

  const release = (name: string): void => {
    holders.delete(name);
    const next = waiting.get(name)?.shift();
    if (next) next();
  };

  const request = (name: string, second: LockOptions | Callback, third?: Callback): Promise<unknown> => {
    const options: LockOptions = typeof second === 'function' ? {} : second;
    const callback = (typeof second === 'function' ? second : third)!;
    return new Promise((resolve, reject) => {
      const grant = (): void => {
        holders.add(name);
        const lock = { name, mode: 'exclusive' } as Lock;
        Promise.resolve()
          .then(() => callback(lock))
          .then(
            value => {
              release(name);
              resolve(value);
            },
            (error: unknown) => {
              release(name);
              reject(error);
            },
          );
      };
      if (!holders.has(name)) grant();
      else if (options.ifAvailable)
        Promise.resolve()
          .then(() => callback(null))
          .then(resolve, reject);
      else {
        waiting.set(name, [...(waiting.get(name) ?? []), grant]);
        options.signal?.addEventListener('abort', () => {
          const queue = waiting.get(name) ?? [];
          if (!queue.includes(grant)) return;
          waiting.set(
            name,
            queue.filter(g => g !== grant),
          );
          reject(new DOMException('the request was given up', 'AbortError'));
        });
      }
    });
  };

  const locks = {
    request,
    query: () =>
      Promise.resolve({
        held: [...holders].map(name => ({ name, mode: 'exclusive' as const, clientId: 'page' })),
        pending: [...waiting].flatMap(([name, queue]) =>
          queue.map(() => ({ name, mode: 'exclusive' as const, clientId: 'page' })),
        ),
      }),
  } as unknown as LockManager;

  return { locks, held: () => [...holders] };
};

export interface FakeChannels {
  /** A new channel of the profile (one page's `new BroadcastChannel(name)`). */
  open(): Pick<BroadcastChannel, 'postMessage' | 'addEventListener'> & { close(): void };
  /** Every message sent, in order. */
  readonly sent: unknown[];
}

export const fakeChannels = (): FakeChannels => {
  type Listener = (event: MessageEvent) => void;
  const channels = new Set<{ listeners: Set<Listener> }>();
  const sent: unknown[] = [];
  return {
    sent,
    open() {
      const self = { listeners: new Set<Listener>() };
      channels.add(self);
      return {
        postMessage(data: unknown) {
          sent.push(data);
          for (const other of channels)
            if (other !== self)
              setTimeout(() => {
                for (const listener of other.listeners) listener({ data } as MessageEvent);
              }, 0);
        },
        addEventListener: ((type: string, listener: Listener) => {
          if (type === 'message') self.listeners.add(listener);
        }) as BroadcastChannel['addEventListener'],
        close: () => void channels.delete(self),
      };
    },
  };
};
