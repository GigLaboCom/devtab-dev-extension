/**
 * Settings → About, the last tab: the version that runs, and the product's links — the website, the source on GitHub
 * (the extension, the companion, the website), what is new in this version, reporting a problem, rating it in the
 * store. The links are an input of the build (src/shared/productLinks.ts), each opened in a new tab; a link the build
 * lacks is not drawn, and without any the block is the version alone. The version opens what is new in it, the GitHub
 * release of its tag, as «What's new» does. The store is the one the running extension came from (`installedStore`,
 * by its id): Microsoft Edge Add-ons for Edge's, else the Chrome Web Store when the build has its link — an unpacked
 * build too. Under them, the onboardings to show again (../onboarding/Introductions.tsx).
 */
import { SETTINGS_TEXT } from './settingsText';
import { Introductions } from '../onboarding/Introductions';
import { EXTERNAL, installedStore, PRODUCT_LINKS, siteHost } from '@src/shared/productLinks';
import type { ProductLinks } from '@src/shared/productLinks';
import type { ReactElement, ReactNode } from 'react';

/** The version in the manifest; none where there is no extension around the page (a test without `chrome`). */
const manifestVersion = (): string | undefined => globalThis.chrome?.runtime?.getManifest?.().version;

/** The running extension's id; none without an extension around the page. */
const runtimeId = (): string | undefined => globalThis.chrome?.runtime?.id;

const Link = ({ href, children }: { href: string; children: ReactNode }): ReactElement => (
  <a href={href} {...EXTERNAL}>
    {children}
  </a>
);

export const AboutBlock = ({
  links = PRODUCT_LINKS,
  version = manifestVersion(),
  id = runtimeId(),
}: {
  links?: ProductLinks;
  version?: string | undefined;
  /** The running extension's id: which store it came from. */
  id?: string | undefined;
}): ReactElement => {
  const T = SETTINGS_TEXT.about;
  const sources = [
    links.source && { id: 'extension', href: links.source, label: T.sourceExtension },
    links.sourceCompanion && { id: 'companion', href: links.sourceCompanion, label: T.sourceCompanion },
    links.sourceSite && { id: 'site', href: links.sourceSite, label: T.sourceSite },
  ].filter(s => !!s);
  const host = siteHost(links);
  const items: { id: string; content: ReactNode }[] = [];
  if (links.site && host)
    items.push({
      id: 'site',
      content: (
        <>
          <span className="kit-settings-label">{T.site}</span> <Link href={links.site}>{host}</Link>
        </>
      ),
    });
  if (sources.length > 0)
    items.push({
      id: 'source',
      content: (
        <>
          <span className="kit-settings-label">{T.source}</span>
          {sources.map(s => (
            <Link key={s.id} href={s.href}>
              {s.label}
            </Link>
          ))}
        </>
      ),
    });
  if (links.release) items.push({ id: 'release', content: <Link href={links.release}>{T.release}</Link> });
  if (links.issues) items.push({ id: 'issues', content: <Link href={links.issues}>{T.issues}</Link> });
  const store = installedStore(id, links);
  if (store?.id === 'edge') items.push({ id: 'store', content: <Link href={store.page}>{T.storeEdge}</Link> });
  else if (links.store) items.push({ id: 'store', content: <Link href={links.store}>{T.store}</Link> });
  return (
    <section className="kit-settings-group" aria-labelledby="settings-about" data-settings="about">
      <h2 id="settings-about" className="kit-settings-group-title">
        {SETTINGS_TEXT.blocks.about}
      </h2>
      <div className="kit-settings-row" data-setting="about-version">
        <span className="kit-settings-label">{T.version}</span>
        <span className="kit-settings-hint" data-about-version="">
          {version && links.release ? <Link href={links.release}>{version}</Link> : (version ?? '—')}
        </span>
      </div>
      {items.length > 0 && (
        <ul className="kit-settings-links" data-setting="about-links">
          {items.map(item => (
            <li key={item.id} data-about-link={item.id}>
              {item.content}
            </li>
          ))}
        </ul>
      )}
      <Introductions />
    </section>
  );
};
