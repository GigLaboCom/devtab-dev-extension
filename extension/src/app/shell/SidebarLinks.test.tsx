/**
 * The product's links in the shell: the sidebar's two marks beside Settings (./SidebarLinks.tsx), and the ⌘K commands
 * (src/shortcuts/actions.ts) — there only while the build has their link, each opening it in a new tab.
 */
import { productLinkHandlers, SidebarLinks } from './SidebarLinks';
import { shellBehaviors, withProductLinks } from '@src/shell/behaviors';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

const ALL = {
  site: 'https://site.example',
  source: 'https://code.example/extension',
  issues: 'https://code.example/extension/issues',
};

const PRODUCT = ['product:site', 'product:source', 'product:issues'];

describe('the sidebar’s marks', () => {
  afterEach(cleanup);

  it('the site and GitHub, named for a reader and a tooltip, each in a new tab', () => {
    render(<SidebarLinks links={ALL} />);
    const site = screen.getByRole('link', { name: 'DevTab.Dev website' });
    const source = screen.getByRole('link', { name: 'Source on GitHub' });
    expect([site.getAttribute('href'), site.getAttribute('title'), site.getAttribute('target')]).toEqual([
      'https://site.example',
      'DevTab.Dev website',
      '_blank',
    ]);
    expect([source.getAttribute('href'), source.getAttribute('rel')]).toEqual([
      'https://code.example/extension',
      'noopener noreferrer',
    ]);
  });

  it('a link the build lacks is not drawn; without both, nothing', () => {
    render(<SidebarLinks links={{ source: ALL.source }} />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    cleanup();
    const { container } = render(<SidebarLinks links={{ issues: ALL.issues }} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('the product’s commands', () => {
  it('are in the shell’s list only with their link', () => {
    const ids = (links: Parameters<typeof shellBehaviors>[0]) =>
      shellBehaviors(links)
        .shortcuts.map(a => a.id)
        .filter(id => PRODUCT.includes(id));
    expect(ids(ALL)).toEqual(PRODUCT);
    expect(ids({ issues: ALL.issues })).toEqual(['product:issues']);
    expect(ids({})).toEqual([]);
    expect(withProductLinks([{ id: 'open:tools' } as never], {}).map(a => a.id)).toEqual(['open:tools']);
  });

  it('open their link in a new tab; a missing link has no handler, so the command is not offered', () => {
    const opened: string[] = [];
    const handlers = productLinkHandlers({ site: ALL.site, issues: ALL.issues }, url => opened.push(url));
    expect(handlers['product:source']).toBeUndefined();
    handlers['product:site']!();
    handlers['product:issues']!();
    expect(opened).toEqual([ALL.site, ALL.issues]);
  });
});
