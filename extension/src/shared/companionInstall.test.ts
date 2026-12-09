import { companionInstallUrl, docsSite } from './companionInstall';
import { describe, expect, it } from 'vitest';

const site = (...matches: string[]) => ({ externally_connectable: { matches } });

describe('companion install link', () => {
  it('falls back to devtab.dev without a site or with the example one', () => {
    expect(docsSite({})).toBe('https://devtab.dev');
    expect(docsSite(site('https://web.example.invalid/*'))).toBe('https://devtab.dev');
  });

  it('takes the build’s site', () => {
    expect(docsSite(site('http://127.0.0.1:4321/*'))).toBe('http://127.0.0.1:4321');
  });

  it('picks the anchor by system', () => {
    expect(companionInstallUrl('mac', {})).toBe('https://devtab.dev/docs/companion/install/#macos');
    expect(companionInstallUrl('linux', {})).toBe('https://devtab.dev/docs/companion/install/#linux');
    expect(companionInstallUrl('windows', site('https://devtab.dev/*'))).toBe(
      'https://devtab.dev/docs/companion/install/#windows',
    );
  });
});
