/**
 * Seam `LicenceConfig`: the host a text names, the configurations (the store build's names the live server and site
 * and takes no currency for trials), the root's choice, and the origin the manifest's CSP
 * allows for each choice (build/licenceOrigin.ts).
 */
import { licence } from './index';
import { hostOf } from './config';
import { local } from './local';
import { mock } from './mock';
import { production } from './production';
import { test as testConfig } from './test';
import { licenceOrigin, siteOrigin } from '../../build/licenceOrigin';
import { licenceServer, serverOrigin, serverSite } from '../../build/licenceServers';
import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SRC = resolve(__dirname, '..');

describe('hostOf', () => {
  it.each([
    ['https://licence.example.invalid', 'licence.example.invalid'],
    ['http://127.0.0.1:8790', '127.0.0.1'],
    [undefined, undefined],
    ['not an address', undefined],
  ])('%s → %s', (origin, host) => {
    expect(hostOf({ origin })).toBe(host);
  });
});

describe('the configurations', () => {
  it('production: the live API and site, the two production roots, no currency for trials', () => {
    expect(production).toMatchObject({
      id: 'production',
      origin: 'https://devtab.dev/api',
      payHosts: ['devtab.dev'],
      siteUrl: 'https://devtab.dev/pro/',
      testCurrencies: [],
    });
    expect(production.roots.map(k => k.kid)).toEqual(['root-1', 'root-2']);
    expect(JSON.stringify(production.roots)).not.toContain('"d"');
    expect(production.marks).toBeUndefined();
    expect(production.transport({ local: {} as never })).toBe(fetch);
  });

  it('the root names production', () => {
    expect(licence).toBe(production);
  });

  it('test: the fake address, the one test root, the scripted server, XTS, and its mark', () => {
    expect(testConfig).toMatchObject({
      id: 'test',
      origin: 'https://licence-fake.invalid',
      payHosts: ['web.example.invalid'],
      siteUrl: 'https://web.example.invalid/pro/',
      testCurrencies: ['XTS'],
      marks: ['DEVTAB_LICENCE_TEST'],
    });
    expect(testConfig.roots).toHaveLength(1);
    expect(testConfig.roots[0].kid).toMatch(/^root-test-/);
    expect('keys' in testConfig).toBe(false);
    expect(testConfig.transport({ local: {} as never })).not.toBe(fetch);
  });

  it('mock: the loopback address, the mock’s root, the browser’s fetch, XTS, and both marks', () => {
    expect(mock).toMatchObject({
      id: 'mock',
      origin: 'http://127.0.0.1:8790',
      payHosts: ['web.example.invalid'],
      siteUrl: 'https://web.example.invalid/pro/',
      testCurrencies: ['XTS'],
      marks: ['DEVTAB_LICENCE_TEST', 'DEVTAB_MOCK_BACKEND'],
    });
    expect(mock.roots.map(k => k.kid)).toEqual(['root-mock-vitest00']);
    expect(mock.transport({ local: {} as never })).toBe(fetch);
  });

  it('local: the real API’s values from the build, the browser’s fetch, real currencies only, and both marks', () => {
    expect(local).toMatchObject({
      id: 'local',
      origin: 'http://127.0.0.1:4321/api',
      payHosts: ['127.0.0.1:4321'],
      siteUrl: 'http://127.0.0.1:4321/pro/',
      testCurrencies: [],
      marks: ['DEVTAB_LICENCE_TEST', 'DEVTAB_LICENCE_SERVER'],
    });
    expect(local.roots.map(k => k.kid)).toEqual(['root-test-vitest01']);
    expect(local.transport({ local: {} as never })).toBe(fetch);
  });
});

describe('a real server’s build values (build/licenceServers.ts)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'licence-server-'));
  const keysFile = join(dir, 'roots.json');
  writeFileSync(
    keysFile,
    JSON.stringify({
      keys: [
        { kid: 'root-test-abc', jwk: { kty: 'EC', crv: 'P-256', x: 'X', y: 'Y', d: 'PRIVATE' } },
        // A token key is never taken as a root.
        { kid: 'test-abc', jwk: { kty: 'EC', crv: 'P-256', x: 'X', y: 'Y' } },
      ],
    }),
  );

  it('defaults: the API under the site’s /api (D86), the site on 127.0.0.1:4321, its host first, public fields only', () => {
    const server = licenceServer('local', { DEVTAB_LICENCE_ROOTS_FILE: keysFile });
    expect(server).toMatchObject({
      origin: 'http://127.0.0.1:4321/api',
      site: 'http://127.0.0.1:4321',
      payHosts: ['127.0.0.1:4321'],
      roots: [{ kid: 'root-test-abc', jwk: { kty: 'EC', crv: 'P-256', x: 'X', y: 'Y' } }],
    });
    expect(JSON.stringify(server.roots)).not.toContain('PRIVATE');
  });

  it('overrides by variables; loopback only; a missing roots file fails with the hint', () => {
    const env = {
      DEVTAB_LICENCE_ROOTS_FILE: keysFile,
      DEVTAB_LICENCE_ORIGIN: 'http://127.0.0.1:9080/',
      DEVTAB_SITE_ORIGIN: 'http://localhost:4322',
      DEVTAB_PAY_HOSTS: 'pay.example.invalid',
    };
    expect(licenceServer('local', env)).toMatchObject({
      origin: 'http://127.0.0.1:9080',
      site: 'http://localhost:4322',
      payHosts: ['localhost:4322', 'pay.example.invalid'],
    });
    expect(() => licenceServer('local', { ...env, DEVTAB_LICENCE_ORIGIN: 'https://api.devtab.dev' })).toThrow(
      /DEVTAB_LICENCE_ORIGIN/,
    );
    expect(() => licenceServer('local', { DEVTAB_LICENCE_ROOTS_FILE: join(dir, 'none.json') })).toThrow(/api-dev/);
    expect(serverOrigin('local', {})).toBe('http://127.0.0.1:4321/api');
    expect(serverOrigin('local', { DEVTAB_LICENCE_ORIGIN: 'http://localhost:8080/api/' })).toBe(
      'http://localhost:8080/api',
    );
    expect(() => serverOrigin('local', { DEVTAB_LICENCE_ORIGIN: 'http://localhost:8080/other' })).toThrow(/with \/api/);
    expect(() => serverSite('local', { DEVTAB_SITE_ORIGIN: 'http://localhost:4321/api' })).toThrow(
      /DEVTAB_SITE_ORIGIN/,
    );
  });
});

describe('the origin the manifest’s CSP allows', () => {
  it('as written (production): the site’s, without /api; licence:mock — the mock’s; licence:test — none (its server is a script)', () => {
    expect(licenceOrigin(SRC, undefined)).toBe('https://devtab.dev');
    expect(licenceOrigin(SRC, 'edition:fixedFree')).toBe('https://devtab.dev');
    expect(licenceOrigin(SRC, 'edition:licensed,licence:mock')).toBe('http://127.0.0.1:8790');
    expect(licenceOrigin(SRC, 'edition:licensed,licence:test')).toBeUndefined();
    expect(licenceOrigin(SRC, 'licence:production')).toBe('https://devtab.dev');
    // The CSP names the origin, without the API's /api.
    expect(licenceOrigin(SRC, 'edition:licensed,licence:local')).toBe('http://127.0.0.1:4321');
    expect(siteOrigin(SRC, 'edition:licensed,licence:local', undefined)).toBe('http://127.0.0.1:4321');
  });

  it('the site whose pages may talk to the worker: the configuration’s, or DEVTAB_SITE_ORIGIN', () => {
    expect(siteOrigin(SRC, undefined, undefined)).toBe('https://devtab.dev');
    expect(siteOrigin(SRC, 'licence:production', undefined)).toBe('https://devtab.dev');
    expect(siteOrigin(SRC, 'edition:licensed,licence:mock', undefined)).toBe('https://web.example.invalid');
    expect(siteOrigin(SRC, 'edition:licensed,licence:test', undefined)).toBe('https://web.example.invalid');
    expect(siteOrigin(SRC, 'licence:mock', 'http://localhost:4321')).toBe('http://localhost:4321');
    expect(siteOrigin(SRC, undefined, 'https://site.example.invalid')).toBe('https://site.example.invalid');
    for (const bad of ['http://site.example.invalid', 'https://site.example.invalid/pro/', 'localhost:4321']) {
      expect(() => siteOrigin(SRC, undefined, bad)).toThrow(/DEVTAB_SITE_ORIGIN/);
    }
  });

  it('refuses a configuration it does not know, and a variant spec that is not one', () => {
    expect(() => licenceOrigin(SRC, 'licence:staging')).toThrow(/not one the manifest knows/);
    expect(() => licenceOrigin(SRC, 'licence:mock,licence:test')).toThrow(/twice/);
    expect(() => licenceOrigin(SRC, 'licence')).toThrow(/DEVTAB_VARIANT/);
  });
});
