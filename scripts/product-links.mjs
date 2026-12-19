#!/usr/bin/env node
// The product's links as the build sees them: the `CEB_LINK_*` keys of the environment and the workspace's .env (the
// environment wins), checked by extension/build/productLinks.ts exactly as the build checks them, and printed:
//   { "links": { "site": "https://…", … }, "hosts": ["…", …] }
// For scripts/validate-build.sh: the links' hosts are what the built JS may hold as text besides its own list (Check
// 11), and the site is the manifest's `homepage_url` (Check 9). A key without a value is no link and no host. Run it in
// the environment the build ran in.
//
// Usage: node scripts/product-links.mjs   (exit 1 with the reason when a value is not a link)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { at, readDefinitions, ROOT } from './read-definitions.mjs';

const { version } = JSON.parse(readFileSync(join(ROOT, 'extension/package.json'), 'utf8'));

try {
  const read = await readDefinitions(
    `
    import ${at('packages/env/lib/load-env.ts')};
    import { productLinkHosts, productLinks } from ${at('extension/build/productLinks.ts')};
    const links = productLinks(process.env, ${JSON.stringify(version)});
    export default { links, hosts: productLinkHosts(links) };
  `,
    { external: ['node:*'] },
  );
  process.stdout.write(`${JSON.stringify(read)}\n`);
} catch (error) {
  console.error(`product-links: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
