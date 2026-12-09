import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PublicKeyEntry } from '@extension/licence';

/**
 * DEVTAB_LICENCE_TEST — development builds against a REAL licence server (the site's API, `devtab-dev-web`), never a
 * store build: `licence:local` today (the API on this machine), `licence:staging` later — one more entry of SERVERS
 * and a one-line configuration in src/licence/. Each entry is only values: where the API is, where the site is, which
 * hosts the API's plan links may name, and the file of ROOT public keys that sign the API's key list (`GET /v1/keys`,
 * D85) — never the token keys themselves, which the build learns from that list. Each value may be overridden at
 * build time by its variable; the build reads the roots once and fails with the entry's hint when the file is not
 * there. The configuration reads the result through `virtual:licence-server` (vite.config.ts, licenceServerModule());
 * the manifest's CSP and `externally_connectable` read origin and site from here (./licenceOrigin.ts).
 */
export interface LicenceServerEntry {
  /**
   * DEVTAB_LICENCE_ORIGIN or this: where the API's public routes are, an origin with `/api` after it or without; the
   * worker calls `<origin>/v1/plans`, `/v1/activate`, …. Since D86 the API serves them under `/api` behind the site's
   * own origin, as production will (devtab.dev/api through the ingress): the local default is the site's dev server,
   * which proxies `/api/*` to script/api-dev (devtab-dev-web astro.config.mjs). `http://localhost:8080/api` calls the
   * API directly; `http://localhost:8080` the bare `/v1/*` it still answers for a while.
   */
  readonly origin: string;
  /** DEVTAB_SITE_ORIGIN or this: the site whose `/pro/` is the plans page and whose pages may talk to the worker. */
  readonly site: string;
  /**
   * DEVTAB_PAY_HOSTS (comma-separated) or these: hosts the plan cards may link to besides the site's own. The site's
   * own comes first: its host, or `127.0.0.1:<port>` for a loopback site, which src/plans/model.ts (payUrl) takes over
   * http. A local API started with DEVTAB_SITE_URL=http://127.0.0.1:4321 (script/local-stack of devtab-dev-web) links
   * there; one still on https://devtab.dev needs DEVTAB_PAY_HOSTS=devtab.dev.
   */
  readonly payHosts: readonly string[];
  /**
   * DEVTAB_LICENCE_ROOTS_FILE or this (from the repository root): the root PUBLIC keys, `{ keys: [{ kid, jwk }] }` with
   * `kid` root-… (one, or two while a root is replaced).
   */
  readonly rootsFile: string;
  /** What makes the roots file, said when it is missing. */
  readonly rootsHint: string;
  /** Whether the origins must be on this machine (loopback, any scheme), or must be https elsewhere. */
  readonly loopback: boolean;
}

const REPO = resolve(__dirname, '../..');

export const LICENCE_SERVERS: Readonly<Record<string, LicenceServerEntry>> = {
  local: {
    origin: 'http://127.0.0.1:4321/api',
    site: 'http://127.0.0.1:4321',
    payHosts: [],
    // The site's repository next to this one: script/api-dev makes its local TEST root there on its first start.
    rootsFile: '../devtab-dev-web/.state/signing/test-roots.json',
    rootsHint:
      'start the site API once with `script/api-dev` in devtab-dev-web (it writes .state/signing/test-roots.json), ' +
      'or name the file with DEVTAB_LICENCE_ROOTS_FILE',
    loopback: true,
  },
};

export const isLicenceServer = (id: string): boolean => Object.hasOwn(LICENCE_SERVERS, id);

const LOOPBACK = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d{1,5}$/;
const REMOTE = /^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/;
// The API's address may carry the `/api` the API serves its public routes under (D86); a site's may not.
const API_PATH = /\/api$/;

const checkedOrigin = (
  name: string,
  value: string,
  entry: LicenceServerEntry,
  id: string,
  path: RegExp | undefined = undefined,
): string => {
  const origin = value.trim().replace(/\/+$/, '');
  const bare = path ? origin.replace(path, '') : origin;
  if (!(entry.loopback ? LOOPBACK : REMOTE).test(bare))
    throw new Error(
      `${name} for licence:${id} must be ${entry.loopback ? 'http://localhost:<port> or http://127.0.0.1:<port>' : 'https://<host>[:port]'}${path ? ', with /api or without' : ''}, got "${value}"`,
    );
  return origin;
};

/** The API's address of a server configuration (an origin, `/api` after it or not); the CSP allows its origin. */
export const serverOrigin = (id: string, env: NodeJS.ProcessEnv = process.env): string => {
  const entry = LICENCE_SERVERS[id];
  return checkedOrigin('DEVTAB_LICENCE_ORIGIN', env.DEVTAB_LICENCE_ORIGIN || entry.origin, entry, id, API_PATH);
};

/** The site's origin of a server configuration (DEVTAB_SITE_ORIGIN wins). */
export const serverSite = (id: string, env: NodeJS.ProcessEnv = process.env): string => {
  const entry = LICENCE_SERVERS[id];
  return checkedOrigin('DEVTAB_SITE_ORIGIN', env.DEVTAB_SITE_ORIGIN || entry.site, entry, id);
};

/** The public fields of one root entry, or nothing: a private part (`d`), a non-root id or any other field never passes. */
const publicKey = (value: unknown): PublicKeyEntry | undefined => {
  const entry = value as { kid?: unknown; jwk?: { kty?: unknown; crv?: unknown; x?: unknown; y?: unknown } } | null;
  const { kid, jwk } = entry ?? {};
  if (typeof kid !== 'string' || !/^root-[a-z0-9-]{1,27}$/.test(kid) || !jwk || jwk.kty !== 'EC' || jwk.crv !== 'P-256')
    return undefined;
  if (typeof jwk.x !== 'string' || typeof jwk.y !== 'string') return undefined;
  return { kid, jwk: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } };
};

export interface LicenceServer {
  readonly id: string;
  readonly origin: string;
  readonly site: string;
  readonly payHosts: readonly string[];
  readonly roots: readonly PublicKeyEntry[];
  /** The file the roots came from (for the build's watcher). */
  readonly rootsFile: string;
}

/** Everything a server configuration's build needs; throws with the entry's hint when the roots are not there. */
export const licenceServer = (id: string, env: NodeJS.ProcessEnv = process.env): LicenceServer => {
  const entry = LICENCE_SERVERS[id];
  if (!entry) throw new Error(`licence:${id} is not a server configuration (build/licenceServers.ts)`);
  const origin = serverOrigin(id, env);
  const site = serverSite(id, env);
  const extra = env.DEVTAB_PAY_HOSTS ? env.DEVTAB_PAY_HOSTS.split(',').map(h => h.trim()) : entry.payHosts;
  const own = entry.loopback ? new URL(site).host : new URL(site).hostname;
  const payHosts = [...new Set([own, ...extra.filter(Boolean)])];
  const rootsFile = resolve(REPO, env.DEVTAB_LICENCE_ROOTS_FILE || entry.rootsFile);
  const fail = (why: string) => new Error(`licence:${id}: ${rootsFile} ${why} — ${entry.rootsHint}`);
  if (!existsSync(rootsFile)) throw fail('is missing');
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(rootsFile, 'utf-8'));
  } catch {
    throw fail('is not JSON');
  }
  const list = Array.isArray(raw) ? raw : (raw as { keys?: unknown } | null)?.keys;
  const roots = Array.isArray(list) ? list.map(publicKey).filter((k): k is PublicKeyEntry => k !== undefined) : [];
  if (roots.length === 0) throw fail('holds no root public P-256 key (kid root-…)');
  if (roots.length > 2) throw fail('holds more than two roots');
  return { id, origin, site, payHosts, roots, rootsFile };
};
