// Holds a Firefox build to what it may be (`pnpm validate:build:firefox`, after `pnpm build:firefox`), as
// scripts/validate-build.sh holds the Chrome one: the manifest's Firefox keys, exactly the permissions the parts and
// sections declare that Firefox knows, the same content security policy, every file the manifest names, no key Firefox
// has not, and no words of another browser's store.
//
//   node scripts/firefox/validate-build.mjs [folder]       DEVTAB_FIREFOX_COMPANION=true: a build with the companion

import { at, readDefinitions, ROOT } from '../read-definitions.mjs';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dist = resolve(process.argv[2] ?? join(ROOT, 'dist-firefox'));
const companion = process.env.DEVTAB_FIREFOX_COMPANION === 'true';
const problems = [];
const hold = (ok, problem) => ok || problems.push(problem);
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

if (!existsSync(join(dist, 'manifest.json'))) {
  console.error(`No build in ${dist}: run pnpm build:firefox`);
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
const { FIREFOX_ID, FIREFOX_MIN_VERSION, FIREFOX_NAME_MAX, parts, sections } = await readDefinitions(
  `
  import { FIREFOX_ID, FIREFOX_MIN_VERSION, FIREFOX_NAME_MAX } from ${at('extension/build/firefox.ts')};
  import { partDefinitions } from ${at('extension/src/start/parts/index.firefox.ts')};
  import { declaredPermissions } from ${at('extension/src/start/part.ts')};
  import { declaredSectionPermissions } from ${at('extension/src/app/sectionPermissions.ts')};
  export default {
    FIREFOX_ID,
    FIREFOX_MIN_VERSION,
    FIREFOX_NAME_MAX,
    parts: declaredPermissions(partDefinitions()),
    sections: declaredSectionPermissions(),
  };
`,
  { external: ['node:*'] },
);

const gecko = manifest.browser_specific_settings?.gecko ?? {};
hold(gecko.id === FIREFOX_ID, `the add-on's id is ${gecko.id}, not ${FIREFOX_ID}`);
hold(gecko.strict_min_version === FIREFOX_MIN_VERSION, `strict_min_version is ${gecko.strict_min_version}`);
const collects = gecko.data_collection_permissions ?? {};
hold(same(collects.required ?? [], ['none']), 'data_collection_permissions.required is not exactly "none"');
hold(same(collects.optional ?? [], ['authenticationInfo']), 'the optional data collection is not authenticationInfo');
hold(manifest.incognito === 'not_allowed', 'the add-on runs in private windows');
hold(Array.isArray(manifest.background?.scripts) && manifest.background.type === 'module', 'no background.scripts');
for (const key of ['minimum_chrome_version', 'externally_connectable', 'key', 'update_url'])
  hold(!(key in manifest), `the manifest has ${key}`);
hold(!('service_worker' in (manifest.background ?? {})), 'the manifest has background.service_worker');

const without = names => names.filter(name => companion || name !== 'nativeMessaging');
hold(
  same(manifest.permissions, new Set(['storage', ...parts.required, ...sections.required])),
  `the required permissions are ${manifest.permissions}`,
);
hold(
  same(manifest.optional_permissions, new Set([...parts.optional, ...without(sections.optional)])),
  `the optional permissions are ${manifest.optional_permissions}`,
);
hold(!('host_permissions' in manifest), 'the manifest asks for a host at install');

const policy = Object.fromEntries(
  (manifest.content_security_policy?.extension_pages ?? '').split('; ').map(line => {
    const [name, ...values] = line.split(' ');
    return [name, values];
  }),
);
hold(same(policy['script-src'] ?? [], ["'self'", "'wasm-unsafe-eval'"]), `script-src is ${policy['script-src']}`);
hold(same(policy['default-src'] ?? [], ["'none'"]), `default-src is ${policy['default-src']}`);
const reached = (policy['connect-src'] ?? []).filter(value => value !== "'self'");
hold(
  reached.length === (manifest.optional_host_permissions ?? []).length &&
    reached.every(origin => manifest.optional_host_permissions.includes(`${origin.replace(/:\d+$/, '')}/*`)),
  `connect-src reaches ${reached}, the optional hosts are ${manifest.optional_host_permissions}`,
);

const files = [
  ...(manifest.background?.scripts ?? []),
  ...Object.values(manifest.icons ?? {}),
  manifest.action?.default_popup,
  manifest.chrome_url_overrides?.newtab,
  manifest.options_ui?.page,
].filter(Boolean);
for (const file of files)
  hold(existsSync(join(dist, file.split(/[?#]/)[0])), `the manifest names ${file}, which is not in the build`);

for (const code of readdirSync(join(dist, '_locales'))) {
  const words = JSON.parse(readFileSync(join(dist, '_locales', code, 'messages.json'), 'utf8'));
  const name = [...(words.extensionName?.message ?? '')].length;
  const description = [...(words.extensionDescription?.message ?? '')].length;
  hold(name > 0 && name <= FIREFOX_NAME_MAX, `the name in ${code} is ${name} characters, at most ${FIREFOX_NAME_MAX}`);
  hold(description > 0 && description <= 132, `the description in ${code} is ${description} characters, at most 132`);
}

const scripts = readdirSync(dist, { recursive: true })
  .map(String)
  .filter(name => name.endsWith('.js') || name.endsWith('.html'));
for (const name of scripts) {
  const text = readFileSync(join(dist, name), 'utf8');
  for (const word of ['chromewebstore.google.com', 'microsoftedge.microsoft.com', '/_favicon/', 'ws://localhost'])
    hold(!text.includes(word), `${name} has ${word}`);
  if (!companion) hold(!text.includes('/install.sh'), `${name} has the companion's install script`);
}

if (problems.length > 0) {
  console.error(`The Firefox build in ${dist} is not what it may be:\n${problems.map(p => `  - ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(
  `The Firefox build in ${dist} holds: ${FIREFOX_ID}, Firefox ${FIREFOX_MIN_VERSION}, ${scripts.length} scripts and pages`,
);
