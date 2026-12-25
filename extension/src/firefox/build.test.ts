// @vitest-environment node
/**
 * The Firefox build's changes as functions (extension/build/firefox.ts): the manifest converted from Chrome's own, the
 * build's links, the words laid over a catalogue. The built folder is held by scripts/firefox/validate-build.mjs, the
 * running add-on by scripts/firefox/e2e.mjs. Node, not jsdom: the manifest's module loads the crxjs plugin.
 */
import {
  catalogueOf,
  FIREFOX_ID,
  FIREFOX_MIN_VERSION,
  firefoxLinks,
  firefoxSibling,
  layWords,
  toFirefoxManifest,
} from '../../build/firefox';
import exported from '../../manifest.config';
import { describe, expect, it } from 'vitest';
import type { JsonObject } from '../../build/firefox';

// defineManifest returns the object it was given.
const chromeManifest = exported as unknown as JsonObject;
const LICENCE = 'https://licence.example';
const converted = (companion = false, licenceOrigin: string | undefined = LICENCE) =>
  toFirefoxManifest(chromeManifest, { companion, licenceOrigin });

describe('the Firefox manifest', () => {
  it('runs the same background script as an event page', () => {
    expect(converted().background).toEqual({ type: 'module', scripts: ['src/background/index.ts'] });
  });

  it('names the add-on, the oldest Firefox and what it sends: nothing, but the licence’s key when asked', () => {
    expect(converted().browser_specific_settings).toEqual({
      gecko: {
        id: FIREFOX_ID,
        strict_min_version: FIREFOX_MIN_VERSION,
        data_collection_permissions: { required: ['none'], optional: ['authenticationInfo'] },
      },
    });
    expect(converted().optional_host_permissions).toEqual(['https://licence.example/*']);
  });

  it('names the licence server by its host: a match pattern has no port', () => {
    expect(converted(false, 'http://127.0.0.1:4321').optional_host_permissions).toEqual(['http://127.0.0.1/*']);
  });

  it('asks for no host and declares no data in a build without a licence server', () => {
    const manifest = toFirefoxManifest(chromeManifest, { companion: false, licenceOrigin: undefined });
    expect(manifest).not.toHaveProperty('optional_host_permissions');
    expect(manifest.browser_specific_settings).toMatchObject({
      gecko: { data_collection_permissions: { required: ['none'] } },
    });
    expect(JSON.stringify(manifest)).not.toContain('authenticationInfo');
  });

  it('has an id of the form addons.mozilla.org takes', () => {
    expect(FIREFOX_ID).toMatch(/^[a-zA-Z0-9-._]*@[a-zA-Z0-9-._]+$/);
    expect(FIREFOX_ID.length).toBeLessThanOrEqual(80);
  });

  it('leaves out what Firefox has not', () => {
    for (const key of ['minimum_chrome_version', 'externally_connectable']) expect(converted()).not.toHaveProperty(key);
    expect(converted().optional_permissions).not.toContain('favicon');
  });

  it('asks for the companion’s permission only in a build with the companion', () => {
    expect(converted(false).optional_permissions).not.toContain('nativeMessaging');
    expect(converted(true).optional_permissions).toContain('nativeMessaging');
  });

  it('stays out of private windows', () => {
    expect(converted().incognito).toBe('not_allowed');
  });

  it('keeps every other key as Chrome’s manifest has it, and that manifest itself untouched', () => {
    const before = structuredClone(chromeManifest);
    const manifest = converted(true);
    const changed = new Set(['background', 'optional_permissions', 'minimum_chrome_version', 'externally_connectable']);
    for (const [key, value] of Object.entries(chromeManifest))
      if (!changed.has(key)) expect(manifest[key], key).toEqual(value);
    expect((chromeManifest.optional_permissions as string[]).filter(name => name !== 'favicon')).toEqual(
      manifest.optional_permissions,
    );
    expect(chromeManifest).toEqual(before);
  });

  it('refuses a manifest it does not know how to convert', () => {
    expect(() => toFirefoxManifest({ manifest_version: 3 }, { companion: false, licenceOrigin: undefined })).toThrow(
      /service_worker/,
    );
  });
});

describe('the Firefox build’s links', () => {
  const links = {
    site: 'https://site.example',
    store: 'https://chrome.example/id',
    storeEdge: 'https://edge.example/id',
    installScript: 'https://site.example/install.sh',
  };

  it('have no store until the add-on is published, and no install script without the companion', () => {
    expect(firefoxLinks(links, {}, false)).toEqual({ site: links.site });
    expect(firefoxLinks(links, { CEB_LINK_STORE_FIREFOX: ' ' }, true)).toEqual({
      site: links.site,
      installScript: links.installScript,
    });
  });

  it('have the add-on’s page as the store, on addons.mozilla.org only', () => {
    const page = 'https://addons.mozilla.org/firefox/addon/some-add-on/';
    expect(firefoxLinks(links, { CEB_LINK_STORE_FIREFOX: page }, false).store).toBe(page);
    expect(() => firefoxLinks(links, { CEB_LINK_STORE_FIREFOX: 'https://example.org/x' }, false)).toThrow(
      /CEB_LINK_STORE_FIREFOX/,
    );
    expect(() => firefoxLinks(links, { CEB_LINK_STORE_FIREFOX: `${page}?src=x` }, false)).toThrow(/query/);
  });
});

describe('the Firefox words', () => {
  it('know the shell’s and the tools’ catalogues by their files', () => {
    expect(catalogueOf('/w', '/w/extension/src/i18n/locales/pt_BR/settings.json')).toEqual({
      code: 'pt_BR',
      area: 'settings',
    });
    expect(catalogueOf('/w', '/w/packages/tools/ui/jwt/locales/en.json')).toEqual({ code: 'en', area: 'tool-jwt' });
    expect(catalogueOf('/w', '/w/extension/src/i18n/firefox/en.json')).toBeNull();
    expect(catalogueOf('/w', '/w/extension/package.json')).toBeNull();
  });

  it('replace a message and keep the others', () => {
    const base = { a: 'A', group: { b: 'B', c: 'C' } };
    expect(layWords(base, { group: { b: 'other' } }, 'x')).toEqual({ a: 'A', group: { b: 'other', c: 'C' } });
    expect(base.group.b).toBe('B');
  });

  it('are refused for a message that is not there', () => {
    expect(() => layWords({ a: 'A' }, { b: 'B' }, 'settings')).toThrow(/settings\.b/);
    expect(() => layWords({ a: 'A' }, { a: { b: 'B' } }, 'settings')).toThrow(/settings\.a/);
  });
});

it('a module’s Firefox sibling is named after it', () => {
  expect(firefoxSibling('start/parts/index.ts')).toBe('start/parts/index.firefox.ts');
  expect(firefoxSibling('a/B.tsx')).toBe('a/B.firefox.tsx');
});
