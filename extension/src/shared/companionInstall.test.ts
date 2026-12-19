import { companionInstallUrl, docsSite } from './companionInstall';
import { describe, expect, it } from 'vitest';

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
