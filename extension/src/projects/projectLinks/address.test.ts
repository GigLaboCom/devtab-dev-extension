/** How a project's link reads an address (./address.ts): what is kept, what is refused and why, its name, how it shows. */
import {
  PROJECT_LINK_ADDRESS_MAX,
  PROJECT_LINK_NAME_MAX,
  PROJECT_LINKS_MAX,
  PROJECT_LINKS_TEXT_MAX,
  cleanLinkName,
  defaultLinkName,
  linkAddressParts,
  linkAddressesIn,
  readLinkAddress,
} from './address';
import { describe, expect, it } from 'vitest';

const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const kept = (input: string) => {
  const read = readLinkAddress(input, OWN);
  return read.ok ? read.url : `refused: ${read.reason}`;
};
const refused = (input: string) => {
  const read = readLinkAddress(input, OWN);
  return read.ok ? `kept: ${read.url}` : read.reason;
};

describe('a project link’s address', () => {
  it('an address with http or https is kept as the URL writes it', () => {
    expect(kept('https://tracker.example.com/browse/API-142')).toBe('https://tracker.example.com/browse/API-142');
    expect(kept('  http://ci.example.com/pipelines/main  ')).toBe('http://ci.example.com/pipelines/main');
    expect(kept('http://jira/browse/X')).toBe('http://jira/browse/X');
    expect(kept('http://[::1]:8080/')).toBe('http://[::1]:8080/');
    expect(kept('https://docs.example.com')).toBe('https://docs.example.com/');
    // http's own scheme written without the slashes is still http.
    expect(kept('https:docs.example.com/a')).toBe('https://docs.example.com/a');
  });

  it('an address without a scheme gets https, or http for localhost, an IPv4 or an IPv6 host', () => {
    expect(kept('tracker.example.com/browse/API-142')).toBe('https://tracker.example.com/browse/API-142');
    expect(kept('tracker.example.com:8443/x?y=1#z')).toBe('https://tracker.example.com:8443/x?y=1#z');
    expect(kept('localhost:3000')).toBe('http://localhost:3000/');
    expect(kept('localhost')).toBe('http://localhost/');
    expect(kept('api.localhost:5173/health')).toBe('http://api.localhost:5173/health');
    expect(kept('127.0.0.1:8080/x')).toBe('http://127.0.0.1:8080/x');
    expect(kept('10.0.0.5:8080/x')).toBe('http://10.0.0.5:8080/x');
    expect(kept('[::1]:8080/x')).toBe('http://[::1]:8080/x');
    expect(kept('jira:8080/browse')).toBe('https://jira:8080/browse');
  });

  it('a word without a dot, a port or brackets is not an address; spaces and control characters are not either', () => {
    for (const text of [
      '',
      '   ',
      'jira',
      'hello world',
      'a\tb.example.com',
      'x.example.com/\u0000',
      'a.example.com\u0085',
    ])
      expect(refused(text), JSON.stringify(text)).toBe('not-address');
    expect(refused('jira/browse/X')).toBe('not-address');
  });

  it('other schemes are refused before anything could open them: javascript, data, file, chrome, about, view-source, blob, ftp, mailto', () => {
    for (const text of [
      'javascript:alert(1)',
      'JavaScript:alert(document.cookie)',
      'data:text/html,<b>x</b>',
      'file:///etc/hosts',
      'file:/etc/hosts',
      'chrome://settings',
      'about:blank',
      'view-source:https://example.com/',
      'blob:https://example.com/uuid',
      'ftp://files.example.com/a',
      'mailto:someone@example.com',
      'chrome-extension://another0another0another0another0/page.html',
    ])
      expect(refused(text), text).toBe('scheme');
  });

  it('a user name or a password in the address is refused', () => {
    expect(refused('https://user:pass@host.example.com/x')).toBe('credentials');
    expect(refused('https://user@host.example.com/x')).toBe('credentials');
    expect(refused('user@host.example.com/x')).toBe('credentials');
    expect(refused('http://:secret@host.example.com/')).toBe('credentials');
  });

  it('an address of this extension’s own pages is refused as its own', () => {
    expect(refused(`${OWN}src/app/index.html#/projects`)).toBe('own-page');
    expect(readLinkAddress(`${OWN}src/app/index.html`, null)).toEqual({ ok: false, reason: 'scheme' });
  });

  it('longer than 2,048 characters is refused; past 8,192 it is not even parsed', () => {
    const base = 'https://example.com/';
    const fits = base + 'a'.repeat(PROJECT_LINK_ADDRESS_MAX - base.length);
    expect(kept(fits)).toBe(fits);
    expect(refused(`${fits}a`)).toBe('too-long');
    // Past 8,192 the answer comes before URL is asked: even what could not be an address says too-long.
    expect(refused(`${'x'.repeat(8193)}`)).toBe('too-long');
    expect(refused(`javascript:${'x'.repeat(8193)}`)).toBe('too-long');
  });

  it('host names are kept in lower case and ASCII, the path in percent form', () => {
    expect(kept('HTTPS://Tracker.EXAMPLE.com/Browse/API-142')).toBe('https://tracker.example.com/Browse/API-142');
    expect(kept('https://пример.example.com/путь?q=да')).toBe(
      'https://xn--e1afmkfd.example.com/%D0%BF%D1%83%D1%82%D1%8C?q=%D0%B4%D0%B0',
    );
    expect(kept('bücher.example.com/a%20b')).toBe('https://xn--bcher-kva.example.com/a%20b');
  });

  it('several addresses: only pieces with http or https, a uri-list’s comments skipped, punctuation around them stripped, the text cut at a million', () => {
    expect(
      linkAddressesIn(
        [
          '# a comment of text/uri-list: https://skipped.example.com/',
          'see https://a.example.com/x, and (http://b.example.com/y).',
          'readme.md v1.2 docs.example.com/deploy javascript:alert(1) "https://c.example.com/z"',
          '  <https://d.example.com/w>;',
          'HTTPS://E.example.com/',
        ].join('\r\n'),
      ),
    ).toEqual([
      'https://a.example.com/x',
      'http://b.example.com/y',
      'https://c.example.com/z',
      'https://d.example.com/w',
      'HTTPS://E.example.com/',
    ]);
    // Past the limit (project-parts §4.13: PROJECT_LINKS_MAX, a thousand, no longer fifty): the rest is not read.
    const many = Array.from({ length: PROJECT_LINKS_MAX + 20 }, (_, i) => `https://s${i}.example.com/`).join('\n');
    expect(linkAddressesIn(many)).toHaveLength(PROJECT_LINKS_MAX);
    expect(linkAddressesIn(many)[0]).toBe('https://s0.example.com/');
    // What lies past the million is never read.
    const far = `${' '.repeat(PROJECT_LINKS_TEXT_MAX - 5)} https://late.example.com/`;
    expect(linkAddressesIn(far)).toEqual([]);
    expect(linkAddressesIn(`https://early.example.com/ ${far}`)).toEqual(['https://early.example.com/']);
  });

  it('the default name is the host without www and the path, never the query or the fragment', () => {
    expect(defaultLinkName('https://tracker.example.com/browse/API-142?token=secret#frag')).toBe(
      'tracker.example.com/browse/API-142',
    );
    expect(defaultLinkName('https://www.example.com/')).toBe('example.com');
    expect(defaultLinkName('http://localhost:3000/')).toBe('localhost:3000');
    expect(defaultLinkName('https://docs.example.com/deploy/')).toBe('docs.example.com/deploy');
    expect(defaultLinkName(`https://example.com/${'p'.repeat(300)}`)).toHaveLength(PROJECT_LINK_NAME_MAX);
  });

  it('a name given is cleaned: control characters out, spaces joined, cut at 100 without splitting a pair; empty — the default', () => {
    expect(cleanLinkName('  Tracker:\u0007  API-142\n\tnow  ')).toBe('Tracker: API-142 now');
    expect(cleanLinkName('a\u0085b\u009bc')).toBe('a b c');
    expect(cleanLinkName(' \u0000\u001b ')).toBe('');
    const pairs = `${'a'.repeat(PROJECT_LINK_NAME_MAX - 1)}😀`;
    expect(cleanLinkName(pairs)).toBe('a'.repeat(PROJECT_LINK_NAME_MAX - 1));
    expect(cleanLinkName('😀'.repeat(60))).toHaveLength(PROJECT_LINK_NAME_MAX);
    expect(cleanLinkName('<img src=x onerror=alert(1)>')).toBe('<img src=x onerror=alert(1)>');
  });

  it('an address is shown as its host whole and the rest; http is said, https is not', () => {
    expect(linkAddressParts('https://tracker.example.com/browse/API-142?x=1#y')).toEqual({
      scheme: '',
      host: 'tracker.example.com',
      rest: '/browse/API-142?x=1#y',
    });
    expect(linkAddressParts('http://localhost:3000/')).toEqual({ scheme: 'http://', host: 'localhost:3000', rest: '' });
    const long = 'login.example.com.something-long.attacker.test';
    expect(linkAddressParts(`https://${long}/a`)).toEqual({ scheme: '', host: long, rest: '/a' });
  });
});
