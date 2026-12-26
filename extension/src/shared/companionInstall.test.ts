import {
  companionInstallCommand,
  companionInstallUrl,
  companionUpdateCommand,
  docsSite,
  storeExtensionId,
} from './companionInstall';
import { afterEach, describe, expect, it, vi } from 'vitest';

const site = (...matches: string[]) => ({ externally_connectable: { matches } });
const links = { site: 'https://site.example' };

describe('companion install link', () => {
  it('takes the site link of the build without a site of its own, or with the example one', () => {
    expect(docsSite({}, links)).toBe('https://site.example');
    expect(docsSite(site('https://web.example.invalid/*'), links)).toBe('https://site.example');
  });

  it('takes the build’s site over the link', () => {
    expect(docsSite(site('http://127.0.0.1:4321/*'), links)).toBe('http://127.0.0.1:4321');
    expect(docsSite(site('http://127.0.0.1:4321/*'), {})).toBe('http://127.0.0.1:4321');
  });

  it('has none in a build with neither: no address, so no link', () => {
    expect(docsSite({}, {})).toBeUndefined();
    expect(docsSite(site('https://web.example.invalid/*'), {})).toBeUndefined();
    expect(companionInstallUrl('mac', {}, {})).toBeUndefined();
  });

  it('picks the anchor by system', () => {
    expect(companionInstallUrl('mac', {}, links)).toBe('https://site.example/docs/companion/install/#macos');
    expect(companionInstallUrl('linux', {}, links)).toBe('https://site.example/docs/companion/install/#linux');
    expect(companionInstallUrl('windows', site('https://web.example/*'), {})).toBe(
      'https://web.example/docs/companion/install/#windows',
    );
  });
});

describe('companion install command', () => {
  const STORE_ID = 'mnfcfkpleneokhfpkimoogljdhighhfn';
  const OTHER_ID = 'abcdefghijklmnopabcdefghijklmnop';
  const script = 'https://site.example/install.sh';
  const store = `https://store.example/detail/name/${STORE_ID}`;
  const withScript = { installScript: script, store };

  afterEach(() => vi.unstubAllGlobals());

  it('takes the store’s id from the last part of the store link’s path', () => {
    expect(storeExtensionId({ store })).toBe(STORE_ID);
    expect(storeExtensionId({ store: `${store}/` })).toBe(STORE_ID);
    expect(storeExtensionId({})).toBeUndefined();
  });

  it('the store’s build: the script piped into sh, nothing more', () => {
    expect(companionInstallCommand('mac', STORE_ID, withScript)).toBe(`curl -fsSL ${script} | sh`);
    expect(companionInstallCommand('linux', STORE_ID, withScript)).toBe(`curl -fsSL ${script} | sh`);
  });

  it('any other build passes its own id to the script', () => {
    expect(companionInstallCommand('mac', OTHER_ID, withScript)).toBe(
      `curl -fsSL ${script} | sh -s -- --extension-id ${OTHER_ID}`,
    );
    // No store link: the build is not the store’s, whatever its id.
    expect(companionInstallCommand('linux', STORE_ID, { installScript: script })).toBe(
      `curl -fsSL ${script} | sh -s -- --extension-id ${STORE_ID}`,
    );
  });

  it('reads the running extension’s id when none is given; an id of another shape is not passed', () => {
    vi.stubGlobal('chrome', { runtime: { id: OTHER_ID } });
    expect(companionInstallCommand('mac', undefined, withScript)).toBe(
      `curl -fsSL ${script} | sh -s -- --extension-id ${OTHER_ID}`,
    );
    expect(companionInstallCommand('mac', 'not-an-id;rm', withScript)).toBe(`curl -fsSL ${script} | sh`);
  });

  it('has none on Windows, or in a build without the script’s link', () => {
    expect(companionInstallCommand('windows', OTHER_ID, withScript)).toBeUndefined();
    expect(companionInstallCommand('mac', OTHER_ID, { store })).toBeUndefined();
    expect(companionInstallCommand('linux', OTHER_ID, {})).toBeUndefined();
  });
});

describe('the command that updates an older companion', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is its own where it knows its update, else the install command, else none', () => {
    const install = 'curl -fsSL https://site.example/install.sh | sh';
    const updates = ['update.status', 'update.check', 'update.restart'];
    expect(companionUpdateCommand(updates, install)).toBe('devtab update');
    expect(companionUpdateCommand(['projects.list'], install)).toBe(install);
    // None is none, also where this very system has an install command.
    vi.stubGlobal('navigator', { platform: 'Linux x86_64' });
    expect(companionInstallCommand()).toBe(install);
    expect(companionUpdateCommand(['projects.list'], undefined)).toBeUndefined();
  });
});
