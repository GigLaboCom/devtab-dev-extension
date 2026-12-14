// @vitest-environment node
/**
 * The declaration of `activeTab` (./permission.ts): optional, with no warning of Chrome's; a module the build, Settings
 * and the toolbar menu may load — no Native Messaging permission's module, no DOM; and «saving is on» read from Chrome.
 */
import { PROJECT_OPEN_TAB_PERMISSION, projectOpenTabSaving } from './permission';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

describe('the permission of saving an open tab', () => {
  it('activeTab is declared optional, with no warning; the module reaches neither the Native Messaging permission nor the DOM', () => {
    expect(PROJECT_OPEN_TAB_PERMISSION).toMatchObject({ name: 'activeTab', optional: true, warning: null });
    expect(PROJECT_OPEN_TAB_PERMISSION.reason.length).toBeGreaterThan(0);
    const source = readFileSync(fileURLToPath(new URL('./permission.ts', import.meta.url)), 'utf8');
    const imports = [...source.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1]);
    expect(imports).toEqual(['../../start/part']);
    expect(source).toMatch(/^import type /m);
    expect(source).not.toMatch(/nativeMessaging|from '\.\.\/permission'/);
    expect(source).not.toMatch(/\bdocument\b|\bwindow\b/);
  });

  it('saving is on exactly when activeTab is held; an error is «off»', async () => {
    const held = (answer: boolean) => ({ contains: vi.fn(async () => answer) });
    const yes = held(true);
    expect(await projectOpenTabSaving(yes)).toBe(true);
    expect(yes.contains).toHaveBeenCalledWith({ permissions: ['activeTab'] });
    expect(await projectOpenTabSaving(held(false))).toBe(false);
    expect(await projectOpenTabSaving({ contains: vi.fn(() => Promise.reject(new Error('no such permission'))) })).toBe(
      false,
    );
    expect(
      await projectOpenTabSaving({
        contains: vi.fn(() => {
          throw new Error('chrome.permissions is gone');
        }),
      }),
    ).toBe(false);
  });
});
