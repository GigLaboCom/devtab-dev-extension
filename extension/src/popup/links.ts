/**
 * The small line under the toolbar menu: «devtab.dev · GitHub» — the product's site, named by its address, and its
 * source; links of the build (src/shared/productLinks.ts), each opened in a new tab. Out of the menu (role menu): a
 * reader and the keys meet it after the items, by Tab. A link the build lacks is not written; without both, no line.
 * Made here, not in index.html: the page carries no address of its own (scripts/validate-build.sh, check 11).
 */
import { POPUP_TEXT } from './text';
import { EXTERNAL, siteHost } from '@src/shared/productLinks';
import type { ProductLinks } from '@src/shared/productLinks';

export const mountLinks = (doc: Document, after: Element, links: ProductLinks): HTMLElement | null => {
  const host = siteHost(links);
  const items: [string, string, string][] = [];
  if (links.site && host) items.push(['site', links.site, host]);
  if (links.source) items.push(['source', links.source, POPUP_TEXT.links.source]);
  if (items.length === 0) return null;
  const line = doc.createElement('p');
  line.className = 'kit-menu-foot';
  line.dataset.productLinks = '';
  items.forEach(([id, href, text], index) => {
    if (index > 0) line.append(' · ');
    const a = doc.createElement('a');
    a.href = href;
    a.target = EXTERNAL.target;
    a.rel = EXTERNAL.rel;
    a.textContent = text;
    a.dataset.productLink = id;
    line.append(a);
  });
  after.after(line);
  return line;
};
