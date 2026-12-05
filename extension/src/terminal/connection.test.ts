/**
 * The terminal page's connection (./connection.ts): a gate that asks Chrome nothing, the worker's state as it says it,
 * and no permission's name anywhere in the terminal's code (Check 12 of scripts/validate-build.sh).
 */
import { askNothing, terminalConnection } from './connection';
import { settle } from '../test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus } from '../projects/backend';
import type { RelayPort } from '../projects/companion/relayWire';

/** A port to a worker that says `status` on attaching and again on `start`, a task later each time. */
const workerSaying = (status: ConnectionStatus) => {
  const listeners = new Set<(message: unknown) => void>();
  const said: unknown[] = [];
  const say = () => setTimeout(() => listeners.forEach(l => l({ t: 'status', status, welcome: null, gen: null })), 0);
  const port: RelayPort = {
    postMessage: message => {
      said.push(message);
      if ((message as { t?: string }).t === 'start') say();
    },
    disconnect: () => undefined,
    onMessage: { addListener: l => void listeners.add(l) },
    onDisconnect: { addListener: () => undefined },
  };
  say();
  return { port, said };
};

afterEach(() => vi.restoreAllMocks());

describe('the terminal page’s connection', () => {
  it('relay_gate_asks_nothing: the worker’s `no-permission` as it says it; Chrome is never asked', async () => {
    const request = vi.spyOn(askNothing, 'request');
    const contains = vi.spyOn(askNothing, 'contains');
    const worker = workerSaying({ state: 'no-permission', connecting: false });
    const connection = terminalConnection(() => worker.port);
    const status = await connection.start();
    expect(status).toEqual({ state: 'no-permission', connecting: false });
    await settle(() => expect(connection.status().state).toBe('no-permission'));
    expect(worker.said).toEqual([{ t: 'start' }]);
    expect(request).not.toHaveBeenCalled();
    expect(contains).not.toHaveBeenCalled();
    connection.dispose();
  });

  it('with no worker to reach, it says `not-running` in Chrome’s words: the gate only says the permission is held', async () => {
    const request = vi.spyOn(askNothing, 'request');
    const connection = terminalConnection(() => {
      throw new Error('Extension context invalidated.');
    });
    await settle(() =>
      expect(connection.status()).toEqual({
        state: 'not-running',
        connecting: false,
        detail: 'Extension context invalidated.',
      }),
    );
    expect(request).not.toHaveBeenCalled();
    connection.dispose();
  });

  it('no_permission_name: the terminal’s code never names the permission', () => {
    const name = ['native', 'Messaging'].join('');
    const files = import.meta.glob<string>('./**/*', { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(files).length).toBeGreaterThan(10);
    expect(Object.keys(files).filter(file => files[file]!.includes(name))).toEqual([]);
  });
});
