// pathInFolder (./paths.mjs): a file's path inside the bundle's folder, the same whether the folder is named through a
// link (macOS: /var → /private/var) or by its real place.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { pathInFolder } from './paths.mjs';

test('a file named by its real place is inside a folder named through a link', () => {
  const root = mkdtempSync(join(tmpdir(), 'tool-web-paths-'));
  try {
    const real = join(root, 'real');
    mkdirSync(join(real, 'assets'), { recursive: true });
    writeFileSync(join(real, 'assets', 'Font.ttf'), '');
    symlinkSync(real, join(root, 'link'));
    const out = join(root, 'link');
    const url = pathToFileURL(join(real, 'assets', 'Font.ttf'));
    assert.equal(pathInFolder(out, url), join('assets', 'Font.ttf'));
    assert.equal(pathInFolder(out, url.href), join('assets', 'Font.ttf'));
    assert.equal(pathInFolder(real, join(out, 'assets', 'Font.ttf')), join('assets', 'Font.ttf'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
