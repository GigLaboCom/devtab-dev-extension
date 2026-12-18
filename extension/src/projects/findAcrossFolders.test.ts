/**
 * «Go to file» across a project's folders (./findAcrossFolders.ts, project-folders-tree §4.9): every folder asked, one
 * list by the companion's score, each row naming its folder.
 */
import { findAcrossFolders, mergeFound } from './findAcrossFolders';
import { expect, it } from 'vitest';
import type { FoundFile } from './types';

const A = 'p_aaaaaaaaaa';
const B = 'p_bbbbbbbbbb';
const file = (path: string, score: number): FoundFile => ({ path, score, ignored: false, indices: [] });

// project-folders-tree §12.1, 9
it('Go to file asks every folder and merges by score, naming the folder', async () => {
  const asked: string[] = [];
  const found = await findAcrossFolders(
    [A, B],
    folder => {
      asked.push(folder);
      return Promise.resolve(folder === A ? [file('src/app.ts', 5), file('app.md', 1)] : [file('app/main.go', 9)]);
    },
    10,
  );
  expect(asked).toEqual([A, B]);
  expect(found.map(f => `${f.folder}:${f.path}`)).toEqual([`${B}:app/main.go`, `${A}:src/app.ts`, `${A}:app.md`]);
});

it('a tie keeps the folders’ order, then the companion’s; the list keeps the limit; a folder that fails gives nothing', async () => {
  expect(
    mergeFound(
      [
        { folder: A, files: [file('a1', 3), file('a2', 3)] },
        { folder: B, files: [file('b1', 3)] },
      ],
      2,
    ).map(f => f.path),
  ).toEqual(['a1', 'a2']);
  const found = await findAcrossFolders(
    [A, B],
    folder => (folder === A ? Promise.reject(new Error('gone')) : Promise.resolve([file('b', 1)])),
    10,
  );
  expect(found.map(f => f.folder)).toEqual([B]);
});
