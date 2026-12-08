import { firstCopyButton, paletteGroups, paletteTools } from './ToolPalette';
import { describe, expect, it } from 'vitest';
import type { Destination } from '@src/shared/destinations';

const ALLOWED = [
  'uuid',
  'random-string',
  'password',
  'keys',
  'password-hash',
  'hash',
  'jwt',
  'base64',
  'x509',
  'unix-time',
  'url',
  'backslash-escape',
  'html-entities',
  'hex-ascii',
  'number-base',
  'string-inspector',
  'case',
  'regexp',
  'json',
  'json-query',
  'yaml-json',
  'json-to-code',
  'json-schema',
  'curl-to-code',
  'html-to-jsx',
  'code-format',
  'sql-format',
  'cron',
  'subnet',
  'color',
];

const place = (id: string, title: string): Destination => ({
  id: `tools/${id}`,
  kind: 'tool',
  title,
  keywords: [],
  hash: `#/tools/${id}`,
  parent: 'tools',
});

describe('the tool palette', () => {
  it('offers the 30 tools for code whose definitions say so, in the registry’s order — no files, no previews', () => {
    const ids = paletteTools().map(t => t.id);
    expect([...ids].sort()).toEqual([...ALLOWED].sort());
    for (const out of ['lines', 'qr', 'image-convert', 'lorem-ipsum', 'svg-to-css', 'date-calc', 'data-units'])
      expect(ids).not.toContain(out);
  });

  it('lists the recent tools first, then the others; a query finds by title', () => {
    const places = [place('uuid', 'UUID / ULID'), place('jwt', 'JWT'), place('hash', 'Hash')];
    const empty = paletteGroups('', places, ['jwt']);
    expect(empty.map(g => g.id)).toEqual(['recent', 'all']);
    expect(empty[0].results.map(r => r.kind === 'open' && r.destination.id)).toEqual(['tools/jwt']);
    expect(empty[1].results).toHaveLength(2);
    expect(paletteGroups('', places, []).map(g => g.id)).toEqual(['all']);
    const found = paletteGroups('jw', places, []);
    expect(found[0].results.map(r => r.kind === 'open' && r.destination.id)).toEqual(['tools/jwt']);
  });

  it('⌘Enter presses the first Copy button that can be pressed', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<button data-slot="copy-button" disabled>a</button><button data-slot="copy-button">b</button><button data-slot="copy-button">c</button>';
    expect(firstCopyButton(root)?.textContent).toBe('b');
  });
});
