/**
 * The companion's methods `scratch.*` (D58) as the page reads them: the types are the contract's own
 * (../api/types.gen.ts, made from ../api/companion-api-v1/methods/scratch.*.schema.json — the companion's contract
 * copied byte for byte), and what is here is only what the types cannot say — the methods together, the shape of an id
 * and of a language the companion takes, and a check of each answer before the page trusts it (an answer not in the
 * contract's shape is an error, never a crash).
 *
 * The page calls them only while the companion's `welcome.methods` lists all five, over the Projects page's own
 * connection (./disk.ts). It names a scratch only by the companion's `id`, never by a path.
 */
import { SCRATCH_ID_SHAPE } from './store';
import type { ScratchSummary, ScratchText } from '../api/types.gen';
import type { Method } from '../types';

export type {
  ScratchParams,
  ScratchRenameParams,
  ScratchSummary,
  ScratchText,
  ScratchWriteParams,
} from '../api/types.gen';

export const SCRATCH_METHODS = [
  'scratch.list',
  'scratch.read',
  'scratch.write',
  'scratch.rename',
  'scratch.delete',
] as const satisfies readonly Method[];

export type ScratchMethod = (typeof SCRATCH_METHODS)[number];

/** A scratch's id as the companion gives it (and as the page's own scratches have it): `s_` and 10 base32 characters. */
export const SCRATCH_ID = SCRATCH_ID_SHAPE;

/** A language id the companion keeps (`[a-z][a-z0-9_-]{0,31}`); every language of the page's editor is one. */
export const SCRATCH_LANGUAGE = /^[a-z][a-z0-9_-]{0,31}$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

/** A summary (`scratch.list`'s entries, the answer of `scratch.write` and `scratch.rename`), or null when it is not one. */
export const summaryOf = (answer: unknown): ScratchSummary | null => {
  if (!isObject(answer)) return null;
  const { id, name, language, size, created, modified, version } = answer;
  if (typeof id !== 'string' || !SCRATCH_ID.test(id)) return null;
  if (typeof name !== 'string' || !name || typeof language !== 'string' || typeof version !== 'string' || !version)
    return null;
  if (!isCount(size) || !isCount(created) || !isCount(modified)) return null;
  return { id, name, language, size, created, modified, version };
};

/** The answer of `scratch.read`, or null when it is not one. */
export const textOf = (answer: unknown): ScratchText | null => {
  const summary = summaryOf(answer);
  return summary && isObject(answer) && typeof answer.text === 'string' ? { ...summary, text: answer.text } : null;
};
