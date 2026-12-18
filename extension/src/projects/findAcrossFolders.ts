/**
 * «Go to file» across a project's folders (project-folders-tree §4.9), without React: `files.find` in each folder
 * (reads, up to the companion's limit each), one list by the companion's score — the best match first, whichever
 * folder it is in —, each row naming its folder. A folder that fails gives nothing; the others still answer.
 */
import type { FoundFile } from './types';

/** A file found in one of the folders. */
export interface FoundInFolder extends FoundFile {
  folder: string;
}

/**
 * The folders' answers as one list: by score (higher first), then by the folders' order, then by the companion's own
 * order within a folder; `limit` rows at most.
 */
export const mergeFound = (
  answers: readonly { folder: string; files: readonly FoundFile[] }[],
  limit: number,
): FoundInFolder[] =>
  answers
    .flatMap((answer, at) => answer.files.map((file, n) => ({ found: { ...file, folder: answer.folder }, at, n })))
    .sort((a, b) => b.found.score - a.found.score || a.at - b.at || a.n - b.n)
    .slice(0, Math.max(0, limit))
    .map(entry => entry.found);

/** Asks every folder (in parallel: reads) and merges what they found. Never rejects. */
export const findAcrossFolders = async (
  folders: readonly string[],
  find: (folder: string) => Promise<readonly FoundFile[]>,
  limit: number,
): Promise<FoundInFolder[]> =>
  mergeFound(
    await Promise.all(folders.map(async folder => ({ folder, files: await find(folder).catch(() => []) }))),
    limit,
  );
