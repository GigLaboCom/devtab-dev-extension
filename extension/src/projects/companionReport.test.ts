/**
 * What a connected companion reports of its settings (./companionReport.ts): each field only in the contract's shape —
 * absent or malformed, it is left out —, and only what its `welcome` lists is asked.
 */
import { VECTORS, fakeCompanion } from './companion/fakeLink';
import { readCompanion, reportOf } from './companionReport';
import { createConnection } from './connection';
import { describe, expect, it, vi } from 'vitest';
import type { PermissionGate } from './permission';

const welcome = { companion: '0.1.0', server: '0.1.44', limits: { maxTextBytes: 8_388_608, maxRequestBytes: 1 } };

describe('the report', () => {
  it('says whether the companion accepts diagnostics, as the contract’s `companion.state` vectors say it', () => {
    const states = (VECTORS['companion.state.json'] as { response: { result: unknown } }[]).map(v => v.response.result);
    const off = states.find(s => (s as { log: { browser: string } }).log.browser === 'off');
    const warn = states.find(s => (s as { log: { browser: string } }).log.browser === 'warn');
    expect(reportOf({ ...welcome, methods: ['companion.state'] }, off, undefined).browserLog).toEqual({
      accepts: false,
    });
    expect(reportOf({ ...welcome, methods: ['companion.state', 'log.write'] }, warn, undefined).browserLog).toEqual({
      accepts: true,
      level: 'warn',
    });
  });

  it('says whether the companion accepts diagnostics only when it knows of them (`log.write`)', () => {
    const methods = ['companion.state', 'log.write'];
    expect(reportOf({ ...welcome, methods }, { log: { browser: 'info' } }, undefined).browserLog).toEqual({
      accepts: true,
      level: 'info',
    });
    expect(reportOf({ ...welcome, methods }, {}, undefined).browserLog).toEqual({ accepts: true });
    expect(
      reportOf({ ...welcome, methods: ['companion.state'] }, { log: { browser: 'off' } }, undefined).browserLog,
    ).toEqual({
      accepts: false,
    });
    expect(reportOf({ ...welcome, methods: ['companion.state'] }, {}, undefined).browserLog).toBeUndefined();
    expect(reportOf({ ...welcome, methods }, { log: { browser: 'loud' } }, undefined).browserLog).toEqual({
      accepts: true,
    });
  });

  it('takes the local history’s term and size as the contract’s `companion.state` vectors say them', () => {
    const states = (VECTORS['companion.state.json'] as { response: { result: unknown } }[]).map(v => v.response.result);
    expect(states.length).toBeGreaterThan(0);
    for (const state of states)
      expect(reportOf(welcome, state, undefined).history).toEqual({
        days: 5,
        maxBytes: 536_870_912,
        ownProjects: 0,
      });
  });

  it('takes the local history only in the contract’s shape; a companion older than the setting has none', () => {
    const history = (value: unknown) => reportOf(welcome, { history: value }, undefined).history;
    expect(history({ days: 30, maxBytes: 1_073_741_824, ownProjects: 2 })).toEqual({
      days: 30,
      maxBytes: 1_073_741_824,
      ownProjects: 2,
    });
    expect(reportOf(welcome, {}, undefined).history).toBeUndefined();
    expect(history(undefined)).toBeUndefined();
    expect(history('5 days')).toBeUndefined();
    expect(history({ days: 0, maxBytes: 536_870_912, ownProjects: 0 })).toBeUndefined();
    expect(history({ days: '5', maxBytes: 536_870_912, ownProjects: 0 })).toBeUndefined();
    expect(history({ days: 5, maxBytes: '512 MiB', ownProjects: 0 })).toBeUndefined();
    expect(history({ days: 5, maxBytes: 536_870_912, ownProjects: -1 })).toBeUndefined();
    expect(history({ days: 5, maxBytes: 536_870_912, ownProjects: 1.5 })).toBeUndefined();
    expect(history({ days: 5, maxBytes: 536_870_912 })).toBeUndefined();
  });

  it('takes what the contract says, in plain fields', () => {
    const report = reportOf(
      welcome,
      {
        deletePolicy: 'trash',
        openFiles: { executes: 'read' },
        paused: false,
        env: { capturedAt: 1_700_000_000_000, path: ['/usr/bin', '/bin'] },
        problems: ['The server is restarting.'],
        server: { state: 'running', version: '0.1.44' },
      },
      [{ createdVia: 'terminal', displayPath: '~/work', mode: 'write', name: 'Work', projects: 2 }],
    );
    expect(report).toEqual({
      companion: '0.1.0',
      server: '0.1.44',
      serverState: 'running',
      folders: [{ createdVia: 'terminal', displayPath: '~/work', mode: 'write', name: 'Work', projects: 2 }],
      executes: 'read',
      deletePolicy: 'trash',
      paused: false,
      environment: { capturedAt: 1_700_000_000_000, path: ['/usr/bin', '/bin'] },
      problems: ['The server is restarting.'],
      limits: { maxTextBytes: 8_388_608 },
    });
  });

  it('leaves out what is absent or not in the contract’s shape — nothing guessed', () => {
    const report = reportOf(
      { companion: '0.0.9', limits: { maxTextBytes: -1, maxOpenFiles: 'many' } },
      { deletePolicy: 'shred', openFiles: {}, paused: 'no', env: { path: 'x' }, problems: [1] },
      [{ name: 'Half a folder' }],
    );
    expect(report).toEqual({ companion: '0.0.9', limits: {} });
    expect(reportOf(welcome, undefined, undefined)).toEqual({
      companion: '0.1.0',
      server: '0.1.44',
      limits: { maxTextBytes: 8_388_608 },
    });
  });
});

describe('reading it from the companion', () => {
  const granted: PermissionGate = {
    contains: () => Promise.resolve(true),
    request: () => Promise.resolve(true),
    usable: () => true,
    onAdded: () => () => undefined,
    onRemoved: () => () => undefined,
  };

  it('null while it is not connected', async () => {
    const fake = fakeCompanion();
    fake.next = 'not-found';
    const connection = createConnection({
      permission: granted,
      openLink: fake.openLink,
      extension: '1',
      reload: vi.fn(),
    });
    await connection.start();
    expect(await readCompanion(connection)).toBeNull();
  });

  it('connected: its state and its trusted folders, asked only because its welcome lists them', async () => {
    const fake = fakeCompanion();
    const connection = createConnection({
      permission: granted,
      openLink: fake.openLink,
      extension: '1',
      reload: vi.fn(),
    });
    await connection.start();
    const report = await readCompanion(connection);
    expect(report).toMatchObject({ companion: '0.1.0', deletePolicy: 'unavailable', executes: 'edit', paused: false });
    expect(report?.folders?.length).toBeGreaterThan(0);
    connection.dispose();
    const older = fakeCompanion({ methods: 'stage3' });
    const second = createConnection({ permission: granted, openLink: older.openLink, extension: '1', reload: vi.fn() });
    await second.start();
    const less = await readCompanion(second);
    expect(less?.folders).toBeUndefined();
    const sent = older.ports.flatMap(p => p.sent).map(f => (f as { method?: string }).method);
    expect(sent).not.toContain('locations.list');
    second.dispose();
  });
});
