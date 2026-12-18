// @vitest-environment node
/**
 * The declaration of `tabGroups` (./permission.ts): optional, with Chrome's own words; and a module Settings and the build
 * may load — no Native Messaging permission's module, no DOM.
 */
import { PROJECT_TAB_GROUP_PERMISSION } from './permission';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

describe('the permission of a project’s tab group', () => {
  it('tabGroups is declared optional with Chrome’s words; the module reaches neither the Native Messaging permission nor the DOM', () => {
    expect(PROJECT_TAB_GROUP_PERMISSION).toMatchObject({
      name: 'tabGroups',
      optional: true,
      warning: 'View and manage your tab groups',
    });
    expect(PROJECT_TAB_GROUP_PERMISSION.reason.length).toBeGreaterThan(0);
    const source = readFileSync(fileURLToPath(new URL('./permission.ts', import.meta.url)), 'utf8');
    const imports = [...source.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1]);
    expect(imports).toEqual(['../../start/part']);
    expect(source).toMatch(/^import type /m);
    expect(source).not.toMatch(/nativeMessaging|from '\.\.\/permission'/);
    expect(source).not.toMatch(/\bdocument\b|\bwindow\b/);
  });
});
