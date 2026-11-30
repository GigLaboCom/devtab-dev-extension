/** What the page shows for the logic's answer (docs/tools/specs/backslash-escape.md §3, §6, §8): result, error, notes. */
import type { BackslashEscapePayload } from './history';
import type { Computed, Job } from './work';
import type { UnescapeReason } from '@workspace/tool-logic-backslash-escape';

/** What stops the result, under the input: data, worded by the component in the host's language when it is shown. */
export type Problem =
  | { kind: 'too-large' }
  | { kind: 'unfinished'; message: string }
  | { kind: 'refused'; line: number; column: number; reason: UnescapeReason };

/** A line under the result, as data. */
export type Note =
  { kind: 'kept'; kept: string[] } | { kind: 'surrogates'; count: number; first: number } | { kind: 'invalid-utf8' };

export interface Outcome {
  output: string;
  /** Under the input, with its place. */
  error: Problem | null;
  /** Under the result, one line each. */
  notes: Note[];
  /** For the history; null when there is nothing to record. */
  payload: Omit<BackslashEscapePayload, 'action'> | null;
}

export const EMPTY: Outcome = { output: '', error: null, notes: [], payload: null };

export const TOO_LARGE: Problem = { kind: 'too-large' };

export const toOutcome = (job: Job, computed: Computed): Outcome => {
  const base = {
    mode: job.mode,
    dialect: job.dialect,
    quote: job.quote,
    nonAscii: job.nonAscii,
    withQuotes: job.withQuotes,
  };
  if (computed.mode === 'escape')
    return { output: computed.text, error: null, notes: [], payload: { ...base, outcome: 'text' } };
  const { result } = computed;
  if (!result.ok) {
    const { message, line, column, reason } = result.error;
    return {
      ...EMPTY,
      error: { kind: 'refused', line, column, reason },
      payload: { ...base, outcome: 'error', error: { message, line, column } },
    };
  }
  const notes: Note[] = [];
  if (result.keptUnknown.length) notes.push({ kind: 'kept', kept: result.keptUnknown });
  if (result.loneSurrogates && result.firstLoneSurrogate !== null)
    notes.push({ kind: 'surrogates', count: result.loneSurrogates, first: result.firstLoneSurrogate });
  if (result.invalidUtf8) notes.push({ kind: 'invalid-utf8' });
  return { output: result.text, error: null, notes, payload: { ...base, outcome: 'text' } };
};
