/**
 * A project's id (project-entity §4.2): one pattern — `p_` the companion's folders became, `e_` made here — read the
 * same by every module, and the new id a project made here gets.
 */
import {
  FOLDER_ID_PATTERN,
  PROJECT_ID_PATTERN,
  folderMemoryKey,
  folderMemoryKeyParts,
  isFolderId,
  isProjectId,
  newProjectId,
} from './projectId';
import { REOPENABLE } from '../start/settings';
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const SRC = resolve(__dirname, '..');

/** Every module of extension/src, tests left out. */
const modules = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return modules(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });

describe('a project’s id', () => {
  it('p_ and e_ ids with base32 are project ids; anything else is not', () => {
    for (const id of ['p_abcdefgh23', 'p_demo0ledgr', 'e_k3m9qa2x7d', 'p_a', `e_${'a'.repeat(32)}`])
      expect(isProjectId(id), id).toBe(true);
    for (const id of ['', 'p_', 'e_', 'x_abcdefgh23', 'P_ABC', 'p_abc-def', `p_${'a'.repeat(33)}`, 'new', 'scratches'])
      expect(isProjectId(id), id).toBe(false);
    for (const value of [undefined, null, 42, {}, ['p_abc']]) expect(isProjectId(value)).toBe(false);
    // A folder's id is only what the companion gives: never an id made here.
    expect(isFolderId('p_abcdefgh23')).toBe(true);
    expect(isFolderId('e_k3m9qa2x7d')).toBe(false);
    expect(FOLDER_ID_PATTERN.test('p_demo0ledgr')).toBe(true);
  });

  it('a new id is e_ and ten base32 characters, and never one already taken', () => {
    expect(newProjectId()).toMatch(/^e_[a-z2-7]{10}$/);
    expect(isProjectId(newProjectId())).toBe(true);
    // A random source that gives the same bytes twice, then others: the taken id is passed over.
    let calls = 0;
    const random = (bytes: Uint8Array): Uint8Array => bytes.fill(calls++ < 2 ? 0 : 1);
    const taken = new Set(['e_aaaaaaaaaa']);
    expect(newProjectId(random, id => taken.has(id))).toBe('e_bbbbbbbbbb');
    expect(calls).toBe(3);
    // One that never gives another: no id, said by an error, never a taken one.
    expect(() =>
      newProjectId(
        bytes => bytes.fill(0),
        () => true,
      ),
    ).toThrow();
  });

  it("a folder memory key is the folder's id (shared) or project~folder (a project's own); anything else is not one", () => {
    expect(folderMemoryKey('p_abcdefgh23')).toBe('p_abcdefgh23');
    expect(folderMemoryKey('p_abcdefgh23', 'e_k3m9qa2x7d')).toBe('e_k3m9qa2x7d~p_abcdefgh23');
    expect(folderMemoryKeyParts('p_abcdefgh23')).toEqual({ folder: 'p_abcdefgh23' });
    expect(folderMemoryKeyParts('e_k3m9qa2x7d~p_abcdefgh23')).toEqual({
      folder: 'p_abcdefgh23',
      project: 'e_k3m9qa2x7d',
    });
    expect(folderMemoryKeyParts('p_abcdefgh23~p_abcdefgh23')).toEqual({
      folder: 'p_abcdefgh23',
      project: 'p_abcdefgh23',
    });
    for (const key of ['e_k3m9qa2x7d', 'p_a~e_b', 'p_a~p_b~p_c', '~p_abc', 'p_abc~', '../x', '', 'p_ABC'])
      expect(folderMemoryKeyParts(key), key).toBeNull();
  });

  it('no module of extension/src outside this one, the tests and the terminal protocol spells the p_ pattern', () => {
    const allowed = new Set(['projects/projectId.ts', 'shared/terminalProtocol.ts']);
    const spelled = modules(SRC)
      .filter(path => !allowed.has(relative(SRC, path)))
      // `p_` of a project, not the end of another id's prefix (`ep_` of an editor profile).
      .filter(path => /(?<![a-z])p_\[a-z0-9\]/.test(readFileSync(path, 'utf8')))
      .map(path => relative(SRC, path));
    expect(spelled).toEqual([]);
  });

  // project-parts §12.1, 11 (with app/route.test.ts): `~<folder>` after the id.
  it('route-boot.js and REOPENABLE take the same ids as the pattern, and a folder after `~`', () => {
    const boot = readFileSync(resolve(SRC, '../public/route-boot.js'), 'utf8');
    const body = PROJECT_ID_PATTERN.source.slice(1, -1);
    const folder = FOLDER_ID_PATTERN.source.slice(1, -1);
    expect(boot).toContain(`projects(?:\\/${body}(?:~${folder})?)?`);
    expect(REOPENABLE.source).toContain(`projects(?:\\/${body}(?:~${folder})?)?`);
    for (const id of ['p_abcdefgh23', 'e_k3m9qa2x7d', 'e_k3m9qa2x7d~p_abcdefgh23'])
      expect(REOPENABLE.test(`#/projects/${id}`), id).toBe(true);
    expect(REOPENABLE.test('#/projects/x_abcdefgh23')).toBe(false);
    expect(REOPENABLE.test('#/projects/new')).toBe(false);
    expect(REOPENABLE.test('#/projects/e_k3m9qa2x7d~e_k3m9qa2x7d')).toBe(false);
  });
});
