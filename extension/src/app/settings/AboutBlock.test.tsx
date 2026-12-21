/**
 * Settings → About (./AboutBlock.tsx): the version, which opens its release, then the build's links, each in a new tab;
 * a link the build lacks is not drawn, and without any the block is the version alone. The rating goes to the store the
 * extension came from: Microsoft Edge Add-ons for Edge's id, the Chrome Web Store otherwise. The search finds the block
 * by its words.
 */
import { AboutBlock } from './AboutBlock';
import { searchSettings } from './search';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { SettingsContext } from './catalog';

const ALL = {
  site: 'https://site.example',
  source: 'https://code.example/extension',
  sourceCompanion: 'https://code.example/companion',
  sourceSite: 'https://code.example/site',
  issues: 'https://code.example/extension/issues',
  release: 'https://code.example/extension/releases/tag/v1.2.3',
  store: 'https://store.example/extension',
  storeEdge: 'https://edge-store.example/addons/detail/lkegjfaeaokdejijbkjlmmmifkmopcll',
};

afterEach(cleanup);

describe('Settings → About', () => {
  it('the version, which opens its release, and every link, each opened in a new tab', () => {
    render(<AboutBlock links={ALL} version="1.2.3" />);
    expect(screen.getByRole('heading', { name: 'About DevTab.Dev' })).toBeTruthy();
    expect(document.querySelector('[data-about-version]')!.textContent).toBe('1.2.3');
    const links = screen.getAllByRole('link');
    expect(links.map(a => [a.textContent, a.getAttribute('href')])).toEqual([
      ['1.2.3', ALL.release],
      ['site.example', ALL.site],
      ['extension', ALL.source],
      ['companion', ALL.sourceCompanion],
      ['website', ALL.sourceSite],
      ['What’s new in this version', ALL.release],
      ['Report a problem', ALL.issues],
      ['Rate on Chrome Web Store', ALL.store],
    ]);
    expect(
      links.every(a => a.getAttribute('target') === '_blank' && a.getAttribute('rel') === 'noopener noreferrer'),
    ).toBe(true);
    expect(document.querySelector('[data-about-link="source"]')!.textContent).toBe(
      'Source on GitHubextensioncompanionwebsite',
    );
  });

  it('a link the build lacks is not drawn; without any, the version alone', () => {
    render(<AboutBlock links={{ issues: ALL.issues }} version="1.2.3" />);
    expect(screen.getAllByRole('link').map(a => a.textContent)).toEqual(['Report a problem']);
    cleanup();
    render(<AboutBlock links={{}} version="1.2.3" />);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(document.querySelector('[data-setting="about-links"]')).toBeNull();
    expect(document.querySelector('[data-setting="about-version"]')!.textContent).toBe('Version1.2.3');
    cleanup();
    render(<AboutBlock links={{ release: ALL.release }} />);
    expect(document.querySelector('[data-about-version]')!.textContent).toBe('—');
    expect(screen.getAllByRole('link').map(a => a.textContent)).toEqual(['What’s new in this version']);
  });

  it('the rating goes to the store the extension came from: Edge’s by its id, the Chrome Web Store otherwise', () => {
    const rating = () => document.querySelector('[data-about-link="store"] a');
    render(<AboutBlock links={ALL} version="1.2.3" id="lkegjfaeaokdejijbkjlmmmifkmopcll" />);
    expect([rating()!.textContent, rating()!.getAttribute('href')]).toEqual([
      'Rate on Microsoft Edge Add-ons',
      ALL.storeEdge,
    ]);
    cleanup();
    for (const id of ['abcdefghijklmnopabcdefghijklmnop', undefined]) {
      render(<AboutBlock links={ALL} version="1.2.3" id={id} />);
      expect([rating()!.textContent, rating()!.getAttribute('href')]).toEqual(['Rate on Chrome Web Store', ALL.store]);
      cleanup();
    }
    render(<AboutBlock links={{ storeEdge: ALL.storeEdge }} version="1.2.3" />);
    expect(rating()).toBeNull();
  });

  it('the search finds it: the version, the site, a problem to report', () => {
    const context: SettingsContext = {
      has: { newTab: true, shell: true, editor: true, shortcuts: true, licence: false },
    };
    for (const query of ['version', 'github', 'report a problem', 'chrome web store', 'edge add-ons'])
      expect(searchSettings(query, context)[0]?.place.area, query).toBe('About');
  });
});
