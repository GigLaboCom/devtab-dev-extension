/**
 * The links' modules (./*.ts) stay usable by any part of the extension — the toolbar's menu (no React, no main page's
 * scripts) and the worker (no DOM): they import only one another and a project's id's pattern (../projectId.ts), reach
 * neither the companion nor the page, and say nothing of the page's globals.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const HERE = resolve(__dirname);
const MODULES = readdirSync(HERE).filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'contract.ts');
const source = (file: string) => readFileSync(resolve(HERE, file), 'utf-8');
const importsOf = (file: string): string[] =>
  [...source(file).matchAll(/^(?:import|export) [^;]*? from '([^']+)';$/gms)].map(m => m[1]!);

describe('the links’ modules', () => {
  it('the links’ modules reach neither the companion nor the page', () => {
    expect(MODULES.sort()).toEqual(['address.ts', 'open.ts', 'placement.ts', 'storage.ts', 'store.ts', 'tabs.ts']);
    for (const file of MODULES) {
      const imports = importsOf(file);
      // Only one another, and a project's id's pattern (a module without imports).
      expect(
        imports.filter(path => !path.startsWith('./') && path !== '../projectId'),
        file,
      ).toEqual([]);
      for (const path of imports)
        expect(path, `${file} imports ${path}`).not.toMatch(/backend|connection|companion|react|(^|\/)app\//);
    }
    // The opener speaks of Chrome's windows (`chrome.windows.update`); the others name neither global.
    for (const file of ['address.ts', 'store.ts', 'storage.ts', 'tabs.ts', 'placement.ts'])
      expect(source(file), file).not.toMatch(/\bwindow\b|\bdocument\b/);
  });
});
