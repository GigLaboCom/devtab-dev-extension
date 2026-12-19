/**
 * The product's links as an input of the build (build/productLinks.ts): which values pass, which fail the build, what an
 * empty key does, the version in the release's link, the hosts the build check lets in — and that the example input
 * the pre-build copies into `.env` passes as it is.
 */
import { PRODUCT_LINKS, siteHost } from './productLinks';
import {
  PRODUCT_LINK_HOSTS,
  PRODUCT_LINK_KEYS,
  linkProblem,
  productLinkHosts,
  productLinks,
} from '../../build/productLinks';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [SITE_HOST, CODE_HOST, STORE_HOST] = PRODUCT_LINK_HOSTS as [string, string, string];
const at = (host: string, path = '') => `https://${host}${path}`;

describe('product links: the build’s input', () => {
  it('takes a plain https address on one of the hosts', () => {
    expect(linkProblem(at(SITE_HOST))).toBeUndefined();
    expect(linkProblem(at(CODE_HOST, '/owner/repository/issues'))).toBeUndefined();
    expect(linkProblem(at(STORE_HOST, '/detail/name/id'))).toBeUndefined();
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

  it('the example input passes as it is and gives every link (the pre-build copies it into .env)', () => {
    const example = readFileSync(resolve(__dirname, '../../../.example.env'), 'utf8');
    const env = Object.fromEntries(
      example
        .split('\n')
        .filter(line => /^CEB_LINK_[A-Z_]+=/.test(line))
        .map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
    );
    expect(Object.keys(env).sort()).toEqual(Object.values(PRODUCT_LINK_KEYS).sort());
    expect(Object.keys(productLinks(env, '1.2.3')).sort()).toEqual(Object.keys(PRODUCT_LINK_KEYS).sort());
  });
});

describe('product links: the pages’ side', () => {
  it('the site’s host as it reads, none without the link', () => {
    expect(siteHost({ site: 'https://site.example' })).toBe('site.example');
    expect(siteHost({})).toBeUndefined();
    expect(siteHost()).toBe(new URL(PRODUCT_LINKS.site!).host);
  });
});
