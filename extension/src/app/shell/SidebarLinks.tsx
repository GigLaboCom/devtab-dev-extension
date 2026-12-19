/**
 * The foot of the sidebar, beside Settings: the product's site and its source on GitHub, two small marks with their
 * names as tooltips and labels — links of the build (src/shared/productLinks.ts), each opened in a new tab. A link the
 * build lacks is not drawn; without both, nothing is. Hidden in the collapsed sidebar (@workspace/dna/shell.css).
 */
import { SHELL_TEXT } from './text';
import { EXTERNAL, PRODUCT_LINKS } from '@src/shared/productLinks';
import { PRODUCT_LINK_COMMANDS } from '@src/shortcuts/actions';
import { GlobeIcon } from 'lucide-react';
import type { ProductLinks } from '@src/shared/productLinks';
import type { ReactElement, ReactNode } from 'react';

/**
 * What the product's commands do (src/shortcuts/actions.ts, ⌘K): open their link in a new tab, as the sidebar's marks
 * do; a command whose link the build lacks has no handler, so it is not offered.
 */
export const productLinkHandlers = (
  links: ProductLinks,
  open: (url: string) => void = url => void window.open(url, '_blank', 'noopener'),
): Record<string, (() => void) | undefined> =>
  Object.fromEntries(
    Object.entries(PRODUCT_LINK_COMMANDS).map(([id, link]) => {
      const url = links[link];
      return [id, url ? () => open(url) : undefined];
    }),
  );

/** The GitHub mark (Octicons' mark-github), inline in the text's colour: no picture from GitHub. */
export const GitHubMark = (): ReactElement => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
  </svg>
);

export const SidebarLinks = ({ links = PRODUCT_LINKS }: { links?: ProductLinks }): ReactElement | null => {
  const items: { id: string; href: string; label: string; icon: ReactNode }[] = [];
  if (links.site) items.push({ id: 'site', href: links.site, label: SHELL_TEXT.links.site, icon: <GlobeIcon /> });
  if (links.source)
    items.push({ id: 'source', href: links.source, label: SHELL_TEXT.links.source, icon: <GitHubMark /> });
  if (items.length === 0) return null;
  return (
    <>
      {items.map(item => (
        <a
          key={item.id}
          className="kit-sidebar-link"
          href={item.href}
          {...EXTERNAL}
          aria-label={item.label}
          title={item.label}
          data-product-link={item.id}>
          {item.icon}
        </a>
      ))}
    </>
  );
};
