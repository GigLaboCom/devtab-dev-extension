/**
 * Smart and Force Checkout (D78, `mode` of `git.checkout`, `changes` of its answer) on the scripted companion of the
 * e2e, through the companion's client as the page calls it (the demo's are in ./demo/branches.test.ts): without a mode
 * the change on disk in the way refuses the switch; `smart` brings it back — here with conflict marks, the stash and the
 * command named; `force` writes over it; the files in the way get copies, one group of the local history; a companion
 * before the modes refuses the parameter.
 */
import { companionBackend } from './companion/backend';
import { fakeCompanion } from './companion/fakeLink';
import { createConnection } from './connection';
import { isCompanionError } from './types';
import { describe, expect, it } from 'vitest';
import type { PermissionGate } from './permission';
import type { CheckedOut, CheckoutMode } from './types';

const PROJECT = 'p_abcdefgh23';
const README = 'docs/readme.md';

const permission: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};
const backendOf = (options: Parameters<typeof fakeCompanion>[0] = {}) =>
  companionBackend(
    createConnection({
      permission,
      openLink: fakeCompanion(options).openLink,
      extension: '1.0.0',
      reload: () => undefined,
    }),
  );
const checkout = (backend: ReturnType<typeof backendOf>, mode?: CheckoutMode): Promise<CheckedOut> =>
  backend.call('git.checkout', { project: PROJECT, branch: 'origin/readme-fix', remote: true, ...(mode && { mode }) });
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => null,
    (e: unknown) => (isCompanionError(e) ? { code: e.code, data: e.data } : e),
  );

describe('the scripted companion’s checkout modes', () => {
  it('without a mode: refused, the file named; smart: the change back with conflict marks; force: written over', async () => {
    const backend = backendOf();
    await backend.connect();
    expect(await failure(checkout(backend))).toMatchObject({
      code: 'branch-unavailable',
      data: { reason: 'local-changes', paths: [README] },
    });
    const done = await checkout(backend, 'smart');
    expect(done).toMatchObject({
      branch: 'readme-fix',
      created: true,
      changes: {
        mode: 'smart',
        paths: [README],
        outside: 0,
        group: 'Before switching main → readme-fix',
        restored: false,
        conflicts: [README],
        conflictsOutside: 0,
        command: 'cd ~/fx/repo && git status',
      },
    });
    expect(done.changes?.stash).toMatch(/^[0-9a-f]{40}$/);
    const text = (await backend.call('file.read', { project: PROJECT, path: README })).text;
    expect(text).toBe(
      '<<<<<<< Updated upstream\n# Readme\n\nFixed upstream.\n=======\n# Readme\n\nchanged on disk\n>>>>>>> Stashed changes\n',
    );
    // Force, back to main over the marked file: its change discarded, a copy of it kept first.
    const forced = await backend.call('git.checkout', { project: PROJECT, branch: 'main', mode: 'force' });
    expect(forced).toMatchObject({
      branch: 'main',
      changes: { mode: 'force', paths: [README], restored: false, group: 'Before switching readme-fix → main' },
    });
    expect((await backend.call('file.read', { project: PROJECT, path: README })).text).toBe('# Readme\n');
    const { points } = await backend.call('history.file', { project: PROJECT, path: README });
    const kept = points.filter(p => p.label === 'Before checkout');
    expect(kept.map(p => p.group)).toEqual([
      'Before switching readme-fix → main',
      'Before switching main → readme-fix',
    ]);
    expect(kept[0]!.timeMs).toBe(forced.changes!.groupTimeMs);
    expect((await backend.call('history.content', { project: PROJECT, point: kept[0]!.point })).text).toBe(text);
    backend.dispose();
  });

  it('a companion before the modes refuses the parameter; a mode that is neither is refused too', async () => {
    const older = backendOf({ checkoutModes: false });
    await older.connect();
    expect(await failure(checkout(older, 'smart'))).toMatchObject({ code: 'invalid-params', data: { field: 'mode' } });
    older.dispose();
    const backend = backendOf();
    await backend.connect();
    expect(await failure(checkout(backend, 'x' as CheckoutMode))).toMatchObject({
      code: 'invalid-params',
      data: { field: 'mode' },
    });
    backend.dispose();
  });
});
