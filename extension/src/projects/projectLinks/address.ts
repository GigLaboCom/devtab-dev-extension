/**
 * How a project's links (project-links) read a web address: the one rule of what is kept, what name an address gets
 * when the person gives none, and how it is shown so that its site cannot be hidden. Only http and https: every other
 * scheme is refused here, before anything could open it; the address is kept as `URL` writes it (the host in lower
 * case and ASCII, the path in percent form), and so is it shown.
 *
 * Pure: no DOM, no `chrome`, no React — the links' store reads it on any page of the extension and in its worker. The
 * limits of what is read are here, and the store (./store.ts) names them for the others.
 */

/**
 * Links a project keeps, at most; and the addresses one paste or one drop gives, at most. A limit of the storage only
 * (project-parts §4.13, D99 «жесткого нет ничего»): the list is one record of chrome.storage.local, read and written
 * whole at each change — a thousand addresses of PROJECT_LINK_ADDRESS_MAX are about 2 MiB, a fifth of the profile's
 * 10 MiB; past that one project's list would take the others' room.
 */
export const PROJECT_LINKS_MAX = 1_000;
/** A link's name, in UTF-16 units at most (as a scratch's name). */
export const PROJECT_LINK_NAME_MAX = 100;
/** A link's address, in characters of `url.href` at most (as an address in the terminal's output). */
export const PROJECT_LINK_ADDRESS_MAX = 2048;
/** The text of one paste or one drop that is read, in UTF-16 units; the rest is cut before it is read. */
export const PROJECT_LINKS_TEXT_MAX = 1_000_000;
/** Longer than this, an address is not even parsed. */
const PARSE_MAX = 8192;

/** Why an address is not kept. */
export type LinkAddressRefusal = 'not-address' | 'scheme' | 'credentials' | 'too-long' | 'own-page';

export type LinkAddress =
  { readonly ok: true; readonly url: string } | { readonly ok: false; reason: LinkAddressRefusal };

// The schemes are written apart from any host: an address in the build is a remote reference to its checks.
const HTTP = 'http:';
const HTTPS = 'https:';
const SLASHES = '//';

// eslint-disable-next-line no-control-regex
const SPACE_OR_CONTROL = /[\s\u0000-\u001f\u007f-\u009f]/u;
/** `scheme://` at the start. */
const WITH_SLASHES = /^[a-z][a-z\d+.-]*:\/\//i;
/** `word:` at the start: the word, and what follows. */
const WORD_COLON = /^([a-z][a-z\d+.-]*):(.*)$/is;
/** A port right after the colon: one to five digits, then the end, `/`, `?` or `#`. */
const PORT_AFTER = /^\d{1,5}(?:[/?#]|$)/;
const PORT_AT_END = /:\d{1,5}$/;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
/** What a pasted or dropped piece may carry around an address. */
const TRAILING = /[.,;:!?)\]}>'"]+$/;
const LEADING = /^[<([{'"]+/;
const STARTS_WEB = /^https?:\/\//i;

const no = (reason: LinkAddressRefusal): LinkAddress => ({ ok: false, reason });

/** The part before the path, the query or the fragment. */
const hostPart = (text: string): string => {
  const end = text.search(/[/?#]/);
  return end < 0 ? text : text.slice(0, end);
};

/** Whether text without a scheme looks like a site: a dot, `localhost`, a port, or an IPv6 host in brackets. */
const looksLikeSite = (host: string): boolean =>
  host.includes('.') || /^localhost$/i.test(host) || PORT_AT_END.test(host) || host.startsWith('[');

/** http for the machine's own and the local network's addresses — they are seldom served over TLS; https otherwise. */
const schemeFor = (host: string): string => {
  const site = host.slice(host.lastIndexOf('@') + 1);
  if (site.startsWith('[')) return HTTP;
  const name = site.replace(PORT_AT_END, '').toLowerCase();
  return name === 'localhost' || name.endsWith('.localhost') || IPV4.test(name) ? HTTP : HTTPS;
};

/**
 * Reads an address the person gave (typed, pasted, dropped) or a record holds: `{ ok, url }` with the address as
 * `URL.href` writes it, or why it is not kept. `own` — where the extension's own pages start (`chrome-extension://<id>/`),
 * or null.
 */
export const readLinkAddress = (input: string, own: string | null): LinkAddress => {
  const text = input.trim();
  if (!text || SPACE_OR_CONTROL.test(text)) return no('not-address');
  if (text.length > PARSE_MAX) return no('too-long');
  let candidate: string;
  const colon = WORD_COLON.exec(text);
  if (WITH_SLASHES.test(text)) candidate = text;
  else if (colon && !PORT_AFTER.test(colon[2]!)) {
    // A scheme without `//`: `javascript:`, `data:`, `mailto:`, `about:` … — or http's own written short.
    if (!/^https?$/i.test(colon[1]!)) return no('scheme');
    candidate = text;
  } else {
    const host = hostPart(text);
    if (!looksLikeSite(host)) return no('not-address');
    candidate = schemeFor(host) + SLASHES + text;
  }
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return no('not-address');
  }
  if (url.protocol !== HTTP && url.protocol !== HTTPS)
    return no(own && url.href.startsWith(own) ? 'own-page' : 'scheme');
  if (url.username || url.password) return no('credentials');
  if (!url.hostname) return no('not-address');
  if (url.href.length > PROJECT_LINK_ADDRESS_MAX) return no('too-long');
  return { ok: true, url: url.href };
};

/**
 * The addresses in a text of several pieces (a paste, a drop): cut at PROJECT_LINKS_TEXT_MAX, split at spaces and line
 * ends, a `text/uri-list`'s comment lines (`#`) skipped, the punctuation around a piece stripped; only the pieces that
 * start with `http://` or `https://` — a word with a dot (`readme.md`) is not an address here —, the first
 * PROJECT_LINKS_MAX of them, as written. Each is then read by `readLinkAddress`.
 */
export const linkAddressesIn = (text: string): string[] => {
  const found: string[] = [];
  for (const line of text.slice(0, PROJECT_LINKS_TEXT_MAX).split(/\r\n|[\r\n]/)) {
    if (line.trimStart().startsWith('#')) continue;
    for (const raw of line.split(/\s+/)) {
      const piece = raw.replace(LEADING, '').replace(TRAILING, '');
      if (!STARTS_WEB.test(piece)) continue;
      found.push(piece);
      if (found.length >= PROJECT_LINKS_MAX) return found;
    }
  }
  return found;
};

/** At most `max` UTF-16 units, never half of a surrogate pair. */
const cut = (text: string, max: number): string => {
  if (text.length <= max) return text;
  const code = text.charCodeAt(max - 1);
  return text.slice(0, code >= 0xd800 && code <= 0xdbff ? max - 1 : max);
};

/**
 * The name an address gets when the person gives none: its host without a leading `www.` and its path without the
 * last `/` — never the query or the fragment (they may carry keys). The page's title is never asked for.
 */
export const defaultLinkName = (url: string): string => {
  try {
    const { host, pathname } = new URL(url);
    return cut(host.replace(/^www\./i, '') + pathname.replace(/\/$/, ''), PROJECT_LINK_NAME_MAX);
  } catch {
    return cut(url, PROJECT_LINK_NAME_MAX);
  }
};

/**
 * A name the person gave, cleaned: control characters out, runs of spaces one space, the ends trimmed, cut at
 * PROJECT_LINK_NAME_MAX. Empty: nothing was given — the caller takes `defaultLinkName`.
 */
export const cleanLinkName = (input: string): string =>
  cut(
    input
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    PROJECT_LINK_NAME_MAX,
  ).trimEnd();

/** An address as a row shows it: `http://` said (https is not), the host whole, the rest — cut at its end if need be. */
export interface LinkAddressParts {
  /** `http://` for http; empty for https. */
  readonly scheme: string;
  /** `url.host`, the port with it: never cut. */
  readonly host: string;
  /** The path, the query and the fragment; a lone `/` is nothing. */
  readonly rest: string;
}

export const linkAddressParts = (url: string): LinkAddressParts => {
  try {
    const parsed = new URL(url);
    const rest = parsed.pathname + parsed.search + parsed.hash;
    return {
      scheme: parsed.protocol === HTTP ? HTTP + SLASHES : '',
      host: parsed.host,
      rest: rest === '/' ? '' : rest,
    };
  } catch {
    return { scheme: '', host: url, rest: '' };
  }
};
