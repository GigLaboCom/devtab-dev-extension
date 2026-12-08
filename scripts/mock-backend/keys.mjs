// DEVTAB_MOCK_BACKEND — development only.
//
// The mock's own keys: a ROOT (`root-mock-<8 hex>`, D85) that signs the mock's key list (`GET /v1/keys`), and two
// token keys: `p1` signs, `p2` waits until a developer switches to it. Generated on first start into the ignored state
// folder (.state/mock-backend/), never committed; the ids start with `mock-` and `root-mock-`, which a store build
// refuses (Check 17). The development build bakes the root's public half (roots.json). A third token key, `unknown`,
// lives in memory only: answers signed with it carry a key id no list names.
import { randomBytes } from 'node:crypto';
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { generateSigningKey, importSigningKey } from './jws.mjs';

export const KEY_FILE = 'keys.json';
/** The root's public entry, `[{ kid, jwk }]`: what `licence:mock` bakes (extension/vite.config.ts). */
export const ROOTS_FILE = 'roots.json';
export const ROLES = Object.freeze(['p1', 'p2']);

/** A key id of the mock: `mock-<8 hex>-<role>`, within `[a-z0-9-]{1,32}`. */
const kidFor = (stamp, role) => `mock-${stamp}-${role}`;

/** Fresh keys in memory: for tests, and the base of `loadOrCreateKeys`. */
export async function generateKeys() {
  const stamp = randomBytes(4).toString('hex');
  const signing = {};
  for (const role of ROLES) signing[role] = await generateSigningKey(kidFor(stamp, role));
  return {
    root: await generateSigningKey(`root-mock-${stamp}`),
    signing,
    unknown: await generateSigningKey(kidFor(randomBytes(4).toString('hex'), 'unknown')),
  };
}

/** The public entries of both token keys, in order (what the key list names). */
export const publicEntries = keys => ROLES.map(role => keys.signing[role].publicEntry);

/** What a development build bakes: the root's public entry (LicenceConfig.roots). */
export const rootEntries = keys => [keys.root.publicEntry];

/**
 * The keys from `dir`, or new ones written there (the private file with mode 0600). `created` says which.
 */
export async function loadOrCreateKeys(dir) {
  const file = join(dir, KEY_FILE);
  let stored;
  try {
    stored = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error(`${file} cannot be read (${error.message}); delete it to start over`);
  }
  const rootsFile = join(dir, ROOTS_FILE);
  const write = async keys => {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const body = {
      note: 'The development mock backend’s own keys (scripts/mock-backend). Never commit, never use in a store build.',
      root: { kid: keys.root.kid, private: keys.root.privateJwk },
      keys: Object.fromEntries(
        ROLES.map(role => [role, { kid: keys.signing[role].kid, private: keys.signing[role].privateJwk }]),
      ),
    };
    await writeFile(file, `${JSON.stringify(body, null, 2)}\n`, { mode: 0o600 });
    await chmod(file, 0o600);
    await writeFile(rootsFile, `${JSON.stringify(rootEntries(keys), null, 2)}\n`);
  };
  if (stored) {
    const signing = {};
    for (const role of ROLES) {
      const entry = stored.keys?.[role];
      if (!entry?.kid || !entry?.private) throw new Error(`${file} has no ${role} key; delete it to start over`);
      signing[role] = await importSigningKey(entry.kid, entry.private);
    }
    const fresh = await generateKeys();
    // A state folder from before the key list: it gets a root now, kept from then on.
    const root =
      stored.root?.kid && stored.root?.private
        ? await importSigningKey(stored.root.kid, stored.root.private)
        : fresh.root;
    const keys = { root, signing, unknown: fresh.unknown };
    if (!stored.root) await write(keys);
    return { ...keys, created: !stored.root, file, rootsFile };
  }
  const keys = await generateKeys();
  await write(keys);
  return { ...keys, created: true, file, rootsFile };
}
