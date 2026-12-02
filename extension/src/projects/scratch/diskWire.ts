/**
 * DRAFT of the companion's methods `scratch.*` (D58; the sketch of the task, docs: tasks/scratch-storage.md), typed by
 * hand until the companion has them: the schemas and the vectors the page is built against are ../api/drafts/, not the
 * companion's contract (../api/companion-api-v1/ stays its byte-for-byte copy). When the companion's contract carries
 * the methods, scripts/contract-sync.mjs brings its own files and types, and this module shrinks to re-exports from
 * ../api/types.gen.ts and ../api/drafts/ goes.
 *
 * The page calls them only while the companion's `welcome.methods` lists all five, over the Projects page's own
 * connection (./disk.ts). It names a scratch only by the companion's `id`, never by a path.
 */

export const SCRATCH_METHODS = [
  'scratch.list',
  'scratch.read',
  'scratch.write',
  'scratch.rename',
  'scratch.delete',
] as const;

export type ScratchMethod = (typeof SCRATCH_METHODS)[number];

/** One scratch as `scratch.list` names it. */
export interface ScratchSummary {
  id: string;
  /** Without its extension: the file's extension is the language's. */
  name: string;
  /** A language id of the page's editor. */
  language: string;
  /** The text's size in bytes (UTF-8). */
  size: number;
  /** When it last changed (ms since the epoch). */
  modified: number;
  /** Opaque: passed back as `baseVersion`. */
  version: string;
}

export interface ScratchText {
  text: string;
  version: string;
  name?: string;
  language?: string;
  modified?: number;
}

export interface ScratchWriteParams {
  /** Absent: a new scratch. */
  id?: string;
  name: string;
  language: string;
  text: string;
  /** The version the text was read at; absent for a new scratch. */
  baseVersion?: string;
}

export interface ScratchWritten {
  id: string;
  version: string;
}

export interface ScratchParams {
  'scratch.list': Record<string, never>;
  'scratch.read': { id: string };
  'scratch.write': ScratchWriteParams;
  'scratch.rename': { id: string; name: string };
  'scratch.delete': { id: string };
}

/** The draft's pattern of an id (the page puts it in its address). */
export const SCRATCH_ID = /^[A-Za-z0-9_-]{1,64}$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const isTime = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

/** One entry of the list, if it is in the draft's shape; null otherwise (left out). */
export const summaryOf = (entry: unknown): ScratchSummary | null => {
  if (!isObject(entry)) return null;
  const { id, name, language, size, modified, version } = entry;
  if (!isText(id) || !SCRATCH_ID.test(id) || !isText(name) || !isText(version)) return null;
  return {
    id,
    name,
    language: typeof language === 'string' ? language : '',
    size: isTime(size) ? size : 0,
    modified: isTime(modified) ? modified : 0,
    version,
  };
};

/** The answer of `scratch.read`, or null when it is not in the draft's shape. */
export const textOf = (answer: unknown): ScratchText | null => {
  if (!isObject(answer) || typeof answer.text !== 'string' || !isText(answer.version)) return null;
  return {
    text: answer.text,
    version: answer.version,
    ...(isText(answer.name) && { name: answer.name }),
    ...(typeof answer.language === 'string' && { language: answer.language }),
    ...(isTime(answer.modified) && { modified: answer.modified }),
  };
};

/** The answer of `scratch.write`, or null when it is not in the draft's shape. */
export const writtenOf = (answer: unknown): ScratchWritten | null =>
  isObject(answer) && isText(answer.id) && SCRATCH_ID.test(answer.id) && isText(answer.version)
    ? { id: answer.id, version: answer.version }
    : null;
