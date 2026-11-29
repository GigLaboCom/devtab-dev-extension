/**
 * Seam `StandIn` (./standIn.ts) and its root (./index.ts): the default names the demo; the variant without it brings no
 * backend, no notice and no import of ./demo, and the build's override reaches the root's one line. Behind the page,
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
  it('names the demo by default (the release step turns it off by this line)', () => {
    expect(standIn).toBe(withDemo);
    expect(writtenChoice(resolve(HERE, 'index.ts'))).toBe('withDemo');
    expect(projectsBehaviors().backend.id).toBe('companion-or-demo');
    expect(projectsBehaviors().notice).toBe(DemoNotice);
  });

  it('is switched by the build without editing it: DEVTAB_VARIANT=projects:noDemo', () => {
    expect(parseVariants('projects:noDemo', SRC).get('projects')).toBe('noDemo');
    const source = readFileSync(resolve(HERE, 'index.ts'), 'utf-8');
    const switched = source.replace(
      ROOT_LINE,
      (_all, _was: string, name: string) => `export { noDemo as ${name} } from './noDemo';`,
    );
    expect(switched).toContain("export { noDemo as standIn } from './noDemo';");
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
});

describe('noDemo', () => {
  it('brings nothing, and imports nothing of the demo or its notice', () => {
    expect(noDemo.id).toBe('noDemo');
    expect(noDemo.backend).toBeUndefined();
    expect(noDemo.notice).toBeUndefined();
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
