/**
 * The product's links as an input of the build (build/productLinks.ts): which values pass, which fail the build, what an
 * empty key does, the version in the release's link and its one shape, the hosts the build check lets in — and that
 * the example input the pre-build copies into `.env` passes as it is. On the pages' side: the store the running
 * extension came from, told by its id.
 */
import { installedStore, PRODUCT_LINKS, siteHost } from './productLinks';
import { FIREFOX_STORE_KEY } from '../../build/firefox';
import {
  PRODUCT_LINK_HOSTS,
  PRODUCT_LINK_KEYS,
  installScriptProblem,
  linkProblem,
  productLinkHosts,
  productLinks,
  releaseProblem,
} from '../../build/productLinks';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [SITE_HOST, CODE_HOST, STORE_HOST, EDGE_HOST] = PRODUCT_LINK_HOSTS as [string, string, string, string];
const at = (host: string, path = '') => `https://${host}${path}`;

describe('product links: the build’s input', () => {
  it('takes a plain https address on one of the hosts', () => {
    expect(linkProblem(at(SITE_HOST))).toBeUndefined();
    expect(linkProblem(at(CODE_HOST, '/owner/repository/issues'))).toBeUndefined();
    expect(linkProblem(at(STORE_HOST, '/detail/name/id'))).toBeUndefined();
    expect(linkProblem(at(EDGE_HOST, '/addons/detail/id'))).toBeUndefined();
  });

  it('refuses what is not one: another scheme or host, a port, credentials, a query, a fragment, a space', () => {
    expect(linkProblem(`http://${SITE_HOST}`)).toMatch(/https/);
    expect(linkProblem('https://elsewhere.example')).toMatch(/is not on/);
    expect(linkProblem(at(`www.${SITE_HOST}`))).toMatch(/is not on/);
    expect(linkProblem(at(`${SITE_HOST}:8443`))).toMatch(/port/);
    expect(linkProblem(`https://user:secret@${SITE_HOST}`)).toMatch(/credentials/);
    expect(linkProblem(at(SITE_HOST, '/?ref=extension'))).toMatch(/query/);
    expect(linkProblem(at(SITE_HOST, '/?utm_source=x'))).toMatch(/query/);
    expect(linkProblem(at(SITE_HOST, '/?'))).toMatch(/query/);
    expect(linkProblem(at(SITE_HOST, '/#top'))).toMatch(/fragment/);
    expect(linkProblem(at(SITE_HOST, '/a b'))).toMatch(/space/);
    expect(linkProblem('devtab')).toMatch(/not an address/);
  });

  it('an empty or missing key is no link; a bad value fails the build naming its key', () => {
    expect(productLinks({}, '1.2.3')).toEqual({});
    expect(productLinks({ [PRODUCT_LINK_KEYS.site]: '  ', [PRODUCT_LINK_KEYS.issues]: '' }, '1.2.3')).toEqual({});
    expect(() => productLinks({ [PRODUCT_LINK_KEYS.store]: 'http://elsewhere.example' }, '1.2.3')).toThrow(
      PRODUCT_LINK_KEYS.store,
    );
  });

  it('puts the build’s version into the release’s link, and only there', () => {
    const release = at(CODE_HOST, '/owner/repository/releases/tag/v{version}');
    expect(productLinks({ [PRODUCT_LINK_KEYS.release]: release }, '1.2.3')).toEqual({
      release: at(CODE_HOST, '/owner/repository/releases/tag/v1.2.3'),
    });
    expect(() => productLinks({ [PRODUCT_LINK_KEYS.site]: at(SITE_HOST, '/{version}') }, '1.2.3')).toThrow(
      PRODUCT_LINK_KEYS.release,
    );
  });

  it('the release’s link is the GitHub release of v{version}, of the source’s repository when the build has it', () => {
    const release = (repository: string) => at(CODE_HOST, `/${repository}/releases/tag/v{version}`);
    expect(releaseProblem(release('owner/extension'))).toBeUndefined();
    expect(releaseProblem(release('Owner/Extension'), at(CODE_HOST, '/owner/extension'))).toBeUndefined();
    expect(releaseProblem(release('owner/extension'), at(CODE_HOST, '/owner/extension/'))).toBeUndefined();
    expect(releaseProblem(release('owner/extension'), at(SITE_HOST))).toBeUndefined();
    expect(releaseProblem(release('owner/companion'), at(CODE_HOST, '/owner/extension'))).toMatch(/not of the source/);
    for (const other of [
      at(CODE_HOST, '/owner/extension/releases'),
      at(CODE_HOST, '/owner/extension/releases/tag/{version}'),
      at(CODE_HOST, '/owner/extension/releases/tag/v0.2.0'),
      at(CODE_HOST, '/owner/extension/releases/latest'),
      at(CODE_HOST, '/owner/extension/blob/main/CHANGELOG.md'),
      at(SITE_HOST, '/changes/v{version}'),
    ])
      expect(releaseProblem(other), other).toMatch(/releases\/tag\/v\{version\}/);
    expect(() =>
      productLinks({ [PRODUCT_LINK_KEYS.release]: at(CODE_HOST, '/owner/extension/releases/latest') }, '1.2.3'),
    ).toThrow(PRODUCT_LINK_KEYS.release);
    expect(() =>
      productLinks(
        {
          [PRODUCT_LINK_KEYS.source]: at(CODE_HOST, '/owner/extension'),
          [PRODUCT_LINK_KEYS.release]: release('owner/companion'),
        },
        '1.2.3',
      ),
    ).toThrow(/not of the source/);
  });

  it('the install script’s link is a file’s address a shell reads as it is (it goes into a command)', () => {
    expect(installScriptProblem(at(SITE_HOST, '/install.sh'))).toBeUndefined();
    expect(installScriptProblem(at(CODE_HOST, '/owner/companion/releases/latest/download/install.sh'))).toBeUndefined();
    for (const other of [
      at(SITE_HOST),
      at(SITE_HOST, '/'),
      at(SITE_HOST, '/install/'),
      at(SITE_HOST, '/install.sh;id'),
      at(SITE_HOST, '/$(id).sh'),
      at(SITE_HOST, '/install&sh'),
      at(SITE_HOST, "/it's.sh"),
      at(SITE_HOST, '/%69nstall.sh'),
    ])
      expect(installScriptProblem(other), other).toMatch(/shell/);
    const key = PRODUCT_LINK_KEYS.installScript;
    expect(productLinks({ [key]: at(SITE_HOST, '/install.sh') }, '1.2.3')).toEqual({
      installScript: at(SITE_HOST, '/install.sh'),
    });
    expect(() => productLinks({ [key]: at(SITE_HOST, '/install.sh;id') }, '1.2.3')).toThrow(key);
    expect(() => productLinks({ [key]: 'https://elsewhere.example/install.sh' }, '1.2.3')).toThrow(key);
  });

  it('the hosts the built JS may name: each link’s, once', () => {
    const links = productLinks(
      {
        [PRODUCT_LINK_KEYS.site]: at(SITE_HOST),
        [PRODUCT_LINK_KEYS.uninstall]: at(SITE_HOST, '/uninstalled/'),
        [PRODUCT_LINK_KEYS.source]: at(CODE_HOST, '/owner/repository'),
      },
      '1.2.3',
    );
    expect(productLinkHosts(links)).toEqual([SITE_HOST, CODE_HOST]);
    expect(productLinkHosts({})).toEqual([]);
  });

  it('the example input passes as it is and has every key (the pre-build copies it into .env)', () => {
    const example = readFileSync(resolve(__dirname, '../../../.example.env'), 'utf8');
    const env = Object.fromEntries(
      example
        .split('\n')
        .filter(line => /^CEB_LINK_[A-Z_]+=/.test(line))
        .map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
    );
    // The Firefox build's own link beside them (build/firefox.ts).
    expect(Object.keys(env).sort()).toEqual([...Object.values(PRODUCT_LINK_KEYS), FIREFOX_STORE_KEY].sort());
    // The GitHub links name the organization: their values are the build environment's or a local .env's.
    expect(Object.keys(productLinks(env, '1.2.3')).sort()).toEqual([
      'installScript',
      'site',
      'store',
      'storeEdge',
      'uninstall',
    ]);
    // The two stores' pages name the extension's id in each, as the last part of the path.
    const links = productLinks(env, '1.2.3');
    expect(installedStore(links.store!.split('/').at(-1), links)?.id).toBe('chrome');
    expect(installedStore(links.storeEdge!.split('/').at(-1), links)?.id).toBe('edge');
  });
});

describe('product links: the pages’ side', () => {
  it('the site’s host as it reads, none without the link', () => {
    expect(siteHost({ site: 'https://site.example' })).toBe('site.example');
    expect(siteHost({})).toBeUndefined();
    expect(siteHost()).toBe(new URL(PRODUCT_LINKS.site!).host);
  });

  it('the store the extension came from: the one whose link names its id; reviews on Chrome’s page of them', () => {
    const CHROME_ID = 'mnfcfkpleneokhfpkimoogljdhighhfn';
    const EDGE_ID = 'lkegjfaeaokdejijbkjlmmmifkmopcll';
    const links = {
      store: `https://chrome-store.example/detail/name/${CHROME_ID}`,
      storeEdge: `https://edge-store.example/addons/detail/${EDGE_ID}`,
    };
    expect(installedStore(CHROME_ID, links)).toEqual({
      id: 'chrome',
      page: links.store,
      reviews: `${links.store}/reviews`,
    });
    expect(installedStore(CHROME_ID, { store: `${links.store}/` })?.reviews).toBe(`${links.store}/reviews`);
    expect(installedStore(EDGE_ID, links)).toEqual({ id: 'edge', page: links.storeEdge, reviews: links.storeEdge });
  });

  it('no store known: an unpacked or a check build (another id), no id, or a build without the stores’ links', () => {
    const links = {
      store: 'https://chrome-store.example/detail/name/mnfcfkpleneokhfpkimoogljdhighhfn',
      storeEdge: 'https://edge-store.example/addons/detail/lkegjfaeaokdejijbkjlmmmifkmopcll',
    };
    expect(installedStore('abcdefghijklmnopabcdefghijklmnop', links)).toBeUndefined();
    expect(installedStore(undefined, links)).toBeUndefined();
    expect(installedStore('mnfcfkpleneokhfpkimoogljdhighhfn', {})).toBeUndefined();
  });
});
