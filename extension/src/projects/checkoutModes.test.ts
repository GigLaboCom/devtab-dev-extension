/**
 * Smart and Force Checkout (D76, the contract's draft: ./api/checkoutModes.draft.ts) on the scripted companion of the
 * e2e, through the companion's client as the page calls it (the demo's are in ./demo/branches.test.ts): without a mode
 * the change on disk in the way refuses the switch; `smart` brings it back — here with conflict marks, the stash and the
 * command named; `force` writes over it; a companion before the modes refuses the parameter.
 */
import { companionBackend } from './companion/backend';
import { fakeCompanion } from './companion/fakeLink';
import { createConnection } from './connection';
import { isCompanionError } from './types';
import { describe, expect, it } from 'vitest';
import type { CheckedOutWithMode } from './api/checkoutModes.draft';
import type { PermissionGate } from './permission';
import type { Params } from './types';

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
const checkout = (backend: ReturnType<typeof backendOf>, mode?: string): Promise<CheckedOutWithMode> =>
  backend.call('git.checkout', {
    project: PROJECT,
    branch: 'origin/readme-fix',
    remote: true,
    ...(mode && { mode }),
  } as Params<'git.checkout'>);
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
      conflicts: [README],
      stash: 'stash@{0}',
      command: 'cd ~/fx/repo && git stash drop',
    });
    const text = (await backend.call('file.read', { project: PROJECT, path: README })).text;
    expect(text).toBe(
      '<<<<<<< Updated upstream\n# Readme\n\nFixed upstream.\n=======\n# Readme\n\nchanged on disk\n>>>>>>> Stashed changes\n',
    );
    // Force, back to main over the marked file: its change discarded, a copy of it kept first.
    const forced = await backend.call('git.checkout', {
      project: PROJECT,
      branch: 'main',
      mode: 'force',
    } as Params<'git.checkout'>);
    expect(forced).toMatchObject({ branch: 'main', discarded: 1 });
    expect((await backend.call('file.read', { project: PROJECT, path: README })).text).toBe('# Readme\n');
    const { points } = await backend.call('history.file', { project: PROJECT, path: README });
    const kept = points.find(p => p.label === 'Before checkout');
    expect((await backend.call('history.content', { project: PROJECT, point: kept!.point })).text).toBe(text);
    backend.dispose();
  });

  it('a companion before the modes refuses the parameter; a mode that is neither is refused too', async () => {
    const older = backendOf({ checkoutModes: false });
    await older.connect();
    expect(await failure(checkout(older, 'smart'))).toMatchObject({ code: 'invalid-params', data: { field: 'mode' } });
    older.dispose();
    const backend = backendOf();
    await backend.connect();
    expect(await failure(checkout(backend, 'x'))).toMatchObject({ code: 'invalid-params', data: { field: 'mode' } });
    backend.dispose();
  });
});
