/**
 * `companionTerminal` (./companion.ts) beyond the seam's contract: what it offers by the connection and the companion's
 * `welcome`, the limits it announces, and the calls it never sends.
 */
import { companionTerminal, terminalLimitsOf } from './companion';
import { DEFAULT_TERMINAL_LIMITS } from './types';
import { fakeCompanion } from '../../projects/companion/fakeLink';
import { createConnection } from '../../projects/connection';
import { isCompanionError } from '../../projects/types';
import { describe, expect, it } from 'vitest';
import type { PermissionGate } from '../../projects/permission';

const permission = (granted: boolean): PermissionGate => ({
  contains: () => Promise.resolve(granted),
  request: () => Promise.resolve(granted),
  usable: () => granted,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
});

const connected = async (options: Parameters<typeof fakeCompanion>[0] = {}, granted = true) => {
  const fake = fakeCompanion(options);
  const connection = createConnection({ permission: permission(granted), openLink: fake.openLink, extension: '1.0.0' });
  const backend = companionTerminal(connection);
  const before = backend.offer();
  await connection.start();
  const sent = (method: string) =>
    fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === method).length;
  return { fake, connection, backend, before, sent };
};

describe('companionTerminal', () => {
  it('offer_by_welcome: none without a connection, old-companion without `terminal.state`, full with it', async () => {
    const none = await connected({}, false);
    expect([none.before, none.backend.offer(), none.connection.status().state]).toEqual([
      'none',
      'none',
      'no-permission',
    ]);
    const old = await connected({ terminal: false });
    expect(old.before).toBe('none');
    expect(old.backend.offer()).toBe('old-companion');
    const full = await connected({ terminal: 'off' });
    expect(full.backend.offer()).toBe('full');
    for (const each of [none, old, full]) each.connection.dispose();
  });

  it('an older companion’s terminal is refused here, never sent', async () => {
    const { backend, connection, sent } = await connected({ terminal: false });
    const error = await backend.state().catch((e: unknown) => e);
    expect(isCompanionError(error, 'unknown-method') && error.data).toEqual({ method: 'terminal.state' });
    expect(sent('terminal.state')).toBe(0);
    connection.dispose();
  });

  it('limits_from_welcome: what the companion announces; the contract’s values for the rest', async () => {
    const small = await connected({ terminalLimits: { terminalCreditBytes: 4096 } });
    expect(small.backend.limits()).toEqual({ ...DEFAULT_TERMINAL_LIMITS, creditBytes: 4096 });
    // A companion before the terminal announces none of its limits.
    const old = await connected({ terminal: false });
    expect(old.connection.welcome()?.limits.terminalCreditBytes).toBeUndefined();
    expect(old.backend.limits()).toEqual(DEFAULT_TERMINAL_LIMITS);
    expect(terminalLimitsOf(undefined)).toEqual(DEFAULT_TERMINAL_LIMITS);
    // Only a positive whole number counts.
    expect(
      terminalLimitsOf({ maxTerminalSessions: 0, maxTerminalRows: -1, maxTerminalColumns: 1.5, maxTerminalViewers: 3 }),
    ).toEqual({ ...DEFAULT_TERMINAL_LIMITS, maxViewers: 3 });
    for (const each of [small, old]) each.connection.dispose();
  });

  it('input beyond the companion’s limit is a RangeError and is not sent', async () => {
    const { backend, connection, sent } = await connected({ terminalLimits: { maxTerminalInputBytes: 8 } });
    await expect(backend.input('a_aaaaaaaaab', new Uint8Array(9))).rejects.toBeInstanceOf(RangeError);
    expect(sent('terminal.input')).toBe(0);
    connection.dispose();
  });

  it('the connection’s states reach the page', async () => {
    const fake = fakeCompanion({});
    const connection = createConnection({ permission: permission(true), openLink: fake.openLink, extension: '1.0.0' });
    const states: string[] = [];
    companionTerminal(connection).onConnection(status => void states.push(status.state));
    await connection.start();
    expect(states.at(-1)).toBe('ready');
    connection.dispose();
  });
});
