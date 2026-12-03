/**
 * The demo's completion (./completions.ts): the companion's rules over files in memory — one item a name, the edited
 * file's own declarations left out, a CSS class with its dot; the entries of a path's folder, from `from`'s folder and
 * the root, folders first, no secret, no `.git`, a dot name only when asked for, nothing above the root.
 */
import { completeNames, completePaths } from './completions';
import { describe, expect, it } from 'vitest';
import type { CompletionFiles } from './completions';

const FILES: CompletionFiles = {
  entries: () =>
    Object.entries({
      'src/app.ts': 'export function saveAll() {}\nconst saveCount = 1;\nclass Saver {}\n',
      'src/repo.ts': 'export function saveAll() {}\nexport interface Repo {}\n',
      'src/style.css': '.card-title, .card { color: red }\n#top > a { }\n',
      'src/.hidden.ts': '',
      '.env': 'export const saveSecret = 1;\n',
      '.git/config': '',
      '.github/workflows/ci.yml': '',
      'README.md': '# Readme\n',
      'image.png': null,
    }),
  secret: path => /(^|\/)\.env$/.test(path),
};

const names = (prefix: string, path?: string) =>
  completeNames(FILES, { project: 'p', prefix, ...(path && { path }) }).items.map(i => `${i.name}@${i.path}`);
const paths = (prefix: string, from = 'src/app.ts') =>
  completePaths(FILES, { project: 'p', from, prefix }).items.map(i => (i.kind === 'dir' ? `${i.name}/` : i.name));

describe('the demo’s completion.names', () => {
  it('one item a name (its first file), longer than the prefix, without case; no secret file’s', () => {
    expect(names('save')).toEqual(['saveAll@src/app.ts', 'Saver@src/app.ts', 'saveCount@src/app.ts']);
    expect(names('SAVE')).toEqual(names('save'));
    expect(names('saveAll')).toEqual([]);
  });

  it('leaves out the declarations of the file being edited', () => {
    expect(names('save', 'src/app.ts')).toEqual(['saveAll@src/repo.ts']);
  });

  it('keeps a CSS class with its dot and an id with its hash', () => {
    expect(names('.card')).toEqual(['.card-title@src/style.css']);
    expect(names('#t')).toEqual(['#top@src/style.css']);
  });

  it('refuses a prefix with a dot inside, or none', () => {
    expect(() => names('a.b')).toThrow(expect.objectContaining({ code: 'invalid-params' }));
    expect(() => names('')).toThrow(expect.objectContaining({ code: 'invalid-params' }));
  });

  it('cuts at `limit` and says the answer is not complete', () => {
    const answer = completeNames(FILES, { project: 'p', prefix: 's', limit: 1 });
    expect(answer.items).toHaveLength(1);
    expect(answer.complete).toBe(false);
  });
});

describe('the demo’s completion.paths', () => {
  it('from the folder of `from` and from the root, folders first; no secret, no `.git`, no dot name unless asked', () => {
    expect(paths('')).toEqual(['src/', 'app.ts', 'image.png', 'README.md', 'repo.ts', 'style.css']);
    expect(paths('./')).toEqual(['app.ts', 'repo.ts', 'style.css']);
    expect(paths('../.')).toEqual(['.github/']);
    // A leading `/`: from the root alone.
    expect(paths('/R')).toEqual(['README.md']);
  });

  it('climbs with `..`; above the root is empty, not an error', () => {
    expect(paths('../s')).toEqual(['src/']);
    expect(paths('../../')).toEqual([]);
  });

  it('refuses an empty `from`, a backslash, a folder that is not there', () => {
    expect(() => paths('a', '')).toThrow(expect.objectContaining({ code: 'invalid-params' }));
    expect(() => paths('a\\b')).toThrow(expect.objectContaining({ code: 'invalid-params' }));
    expect(() => paths('a', 'nowhere/x.ts')).toThrow(expect.objectContaining({ code: 'not-found' }));
  });
});
