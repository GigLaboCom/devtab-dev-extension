/**
 * The line under the toolbar menu (./links.ts): the site by its address, then GitHub, out of the menu, each opened in
 * a new tab; a link the build lacks is not written, and without both there is no line.
 */
import { mountLinks } from './links';
import { beforeEach, describe, expect, it } from 'vitest';

const menu = (): Element => {
  document.body.innerHTML = '<ul id="menu" role="menu"></ul>';
  return document.getElementById('menu')!;
};

describe('the product links under the toolbar menu', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('writes «host · GitHub» after the menu, out of it, each link in a new tab', () => {
    const list = menu();
    const line = mountLinks(document, list, {
      site: 'https://site.example',
      source: 'https://code.example/extension',
      issues: 'https://code.example/extension/issues',
    })!;
    expect(line.textContent).toBe('site.example · GitHub');
    expect(list.nextElementSibling).toBe(line);
    expect(list.contains(line)).toBe(false);
    const links = [...line.querySelectorAll('a')];
    expect(links.map(a => [a.dataset.productLink, a.getAttribute('href'), a.target, a.rel])).toEqual([
      ['site', 'https://site.example', '_blank', 'noopener noreferrer'],
      ['source', 'https://code.example/extension', '_blank', 'noopener noreferrer'],
    ]);
  });

  it('one link alone, without the dot; none — no line', () => {
    expect(mountLinks(document, menu(), { source: 'https://code.example/extension' })!.textContent).toBe('GitHub');
    expect(mountLinks(document, menu(), { issues: 'https://code.example/extension/issues' })).toBeNull();
    expect(document.querySelector('.kit-menu-foot')).toBeNull();
  });
});
