/**
 * Seam `TerminalBackend`: its contract (./contract.ts) on every implementation — the fake in memory, and the companion's
 * over the scripted companion of the e2e (../../projects/companion/fakeLink.ts, its terminal in
 * scripts/e2e-projects/terminalMethods.mjs) — and the section's composition root.
 */
import { companionTerminal } from './companion';
import { terminalBackendContract } from './contract';
import { fakeTerminal } from './fake';
import { fakeCompanion } from '../../projects/companion/fakeLink';
import { createConnection } from '../../projects/connection';
import { terminalBehaviors } from '../behaviors';
import { describe, expect, it } from 'vitest';
import type { PermissionGate } from '../../projects/permission';

const granted: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

terminalBackendContract('fake', ({ position, creditBytes, peerKnown, paths, systemOpen, systemBrowser, images }) => {
  const fake = fakeTerminal({
    position,
    ...(peerKnown !== undefined && { peerKnown }),
    ...(creditBytes !== undefined && { limits: { creditBytes } }),
    ...(paths && { paths }),
    ...(systemOpen === false && { systemOpen: 'no-association' }),
    ...(systemBrowser === false && { systemBrowser: 'no-opener' }),
    ...(images && { images }),
  });
  return {
    backend: fake,
    start: () => Promise.resolve(),
    personSession: (title, text) => fake.personSession(title, text),
    movePosition: next => fake.movePosition(next),
    dispose: () => undefined,
  };
});

terminalBackendContract('companion (scripted)', ({ position, creditBytes, peerKnown, ...links }) => {
  const fake = fakeCompanion({
    terminal: position,
    ...(peerKnown !== undefined && { terminalPeerKnown: peerKnown }),
    ...(creditBytes !== undefined && { terminalLimits: { terminalCreditBytes: creditBytes } }),
    ...(links.paths && { terminalPaths: links.paths }),
    ...(links.systemOpen !== undefined && { terminalSystemOpen: links.systemOpen }),
    ...(links.systemBrowser !== undefined && { terminalSystemBrowser: links.systemBrowser }),
    ...(links.images && { terminalImages: links.images }),
  });
  const connection = createConnection({ permission: granted, openLink: fake.openLink, extension: '1.0.0' });
  return {
    backend: companionTerminal(connection),
    start: async () => void (await connection.start()),
    personSession: (title, text) => fake.companion.personSession({ title, text }),
    movePosition: next => void fake.companion.terminalPosition(next),
    dispose: () => connection.dispose(),
  };
});

describe('the composition root', () => {
  it('names the companion’s terminal, offered to everyone, explained while it is off', () => {
    expect(terminalBehaviors.backend).toBe(companionTerminal);
    expect(terminalBehaviors.offered).toBe(true);
    expect(terminalBehaviors.standIn).toBe('explain');
  });
});
