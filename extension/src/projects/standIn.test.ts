/**
 * Seam `StandIn` (./standIn.ts) and its root (./index.ts): the default is without the demo and brings no backend, no
 * notice and no import of ./demo; the build's override reaches the root's one line. Behind the page,
 * `chosenBackend` without a stand-in is the companion's in every state: nothing listed before it is connected, its
 * projects once it is — as with the demo.
 */
import { standIn } from './index';
import { chosenBackend, projectsBehaviors } from './behaviors';
import { fakeCompanion } from './companion/fakeLink';
import { createConnection } from './connection';
import { noDemo } from './noDemo';
import { withDemo } from './withDemo';
import { ROOT_LINE, parseVariants, writtenChoice } from '../../build/variants';
import { DemoNotice } from '../app/projects/DemoNotice';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PermissionGate } from './permission';

const HERE = resolve(__dirname);
const SRC = resolve(HERE, '..');

const permission = (granted: boolean): PermissionGate => ({
  contains: () => Promise.resolve(granted),
  request: () => Promise.resolve(granted),
  usable: () => granted,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
});

const connection = (granted: boolean) =>
  createConnection({
    permission: permission(granted),
    openLink: fakeCompanion().openLink,
    extension: '1.0.0',
    reload: () => undefined,
  });

/** What a module imports, by its import lines (type-only ones included). */
const importsOf = (file: string): string[] =>
  [...readFileSync(resolve(HERE, file), 'utf-8').matchAll(/^import [^;]*? from '([^']+)';$/gms)].map(m => m[1]!);

describe('the root of the stand-in', () => {
  it('names no demo by default (D36, D48)', () => {
    expect(standIn).toBe(noDemo);
    expect(writtenChoice(resolve(HERE, 'index.ts'))).toBe('noDemo');
    expect(projectsBehaviors().backend.id).toBe('companion');
    expect(projectsBehaviors().notice).toBeUndefined();
  });

  it('is switched by the build without editing it: DEVTAB_VARIANT=projects:withDemo', () => {
    expect(parseVariants('projects:withDemo', SRC).get('projects')).toBe('withDemo');
    const source = readFileSync(resolve(HERE, 'index.ts'), 'utf-8');
    const switched = source.replace(
      ROOT_LINE,
      (_all, _was: string, name: string) => `export { withDemo as ${name} } from './withDemo';`,
    );
    expect(switched).toContain("export { withDemo as standIn } from './withDemo';");
  });
});

describe('withDemo', () => {
  it('brings the demo’s backend, a new one with its own state for each page, and its notice', async () => {
    const [one, two] = [withDemo.backend!(), withDemo.backend!()];
    expect(one).not.toBe(two);
    expect(one.name).toBe('demo');
    expect(one.capabilities().demo).toBe(true);
    expect((await one.call('projects.list', {})).length).toBeGreaterThan(0);
    expect(withDemo.notice).toBe(DemoNotice);
    one.dispose();
    two.dispose();
  });

  it('names its folders — the ids of its projects, the same on every page — and its words for them (demo-projects)', async () => {
    const folders = withDemo.folders!;
    const backend = withDemo.backend!();
    const listed = (await backend.call('projects.list', {})).map(p => p.id);
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.every(id => folders.has(id))).toBe(true);
    expect(listed).toContain('p_demo0ledgr');
    expect(folders.has('p_abcdefgh23')).toBe(false);
    expect([folders.group(), folders.line(), folders.note()].every(text => text.length > 0)).toBe(true);
    backend.dispose();
  });
});

describe('noDemo', () => {
  it('brings nothing, and imports nothing of the demo or its notice', () => {
    expect(noDemo.id).toBe('noDemo');
    expect(noDemo.backend).toBeUndefined();
    expect(noDemo.notice).toBeUndefined();
    expect(noDemo.folders).toBeUndefined();
    expect(projectsBehaviors().standInFolders).toBeUndefined();
    expect(importsOf('noDemo.ts')).toEqual(['./standIn']);
    // The seam itself names no implementation either.
    expect(importsOf('standIn.ts').every(path => !/demo|Demo/.test(path))).toBe(true);
  });

  it('behind the page: no permission → the companion’s backend, offering nothing and listing nothing', async () => {
    const backend = chosenBackend(connection(false), noDemo.backend?.());
    await backend.connect();
    expect(backend.status().state).toBe('no-permission');
    expect(backend.name).toBe('companion');
    expect(backend.capabilities()).toEqual({ methods: [], demo: false });
    await expect(backend.call('projects.list', {})).rejects.toThrow();
    backend.dispose();
  });

  it('with the companion connected: the companion’s projects, as with the demo', async () => {
    const without = chosenBackend(connection(true), noDemo.backend?.());
    const withIt = chosenBackend(connection(true), withDemo.backend!());
    await without.connect();
    await withIt.connect();
    expect(without.status().state).toBe('ready');
    expect(without.name).toBe(withIt.name);
    expect(without.capabilities()).toEqual(withIt.capabilities());
    expect(await without.call('projects.list', {})).toEqual(await withIt.call('projects.list', {}));
    without.dispose();
    withIt.dispose();
  });
});
