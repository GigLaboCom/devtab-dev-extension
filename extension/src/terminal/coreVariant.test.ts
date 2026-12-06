/**
 * Seam `TerminalCoreVariant`: which ready terminal module the build ships is the build variant
 * DEVTAB_VARIANT=terminalCore:<core>, a part with no root in src/ (packages/terminal-wasm/scripts/sync.sh reads it,
 * the manifest's `default` without it). The build's parser takes the pair next to the parts that do have roots.
 */
import { OUTSIDE_PARTS, parseVariants } from '../../build/variants';
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = resolve(__dirname, '..');

describe('the terminal core variant', () => {
  it('is a part chosen outside the sources: no root in src/', () => {
    expect(OUTSIDE_PARTS.has('terminalCore')).toBe(true);
    expect(existsSync(resolve(SRC, 'terminalCore', 'index.ts'))).toBe(false);
  });

  it('parses alone and next to parts with roots', () => {
    expect(parseVariants('terminalCore:alacritty', SRC).get('terminalCore')).toBe('alacritty');
    const both = parseVariants('projects:noDemo,terminalCore:ghostty', SRC);
    expect([...both]).toEqual([
      ['projects', 'noDemo'],
      ['terminalCore', 'ghostty'],
    ]);
  });

  it('leaves the other rules as they were', () => {
    expect(() => parseVariants('terminalCore:alacritty,terminalCore:ghostty', SRC)).toThrow(/twice/);
    expect(() => parseVariants('terminalCore:alacritty-c', SRC)).toThrow(/<part>:<variant>/);
    expect(() => parseVariants('noSuchPart:x', SRC)).toThrow(/no composition root/);
  });
});
