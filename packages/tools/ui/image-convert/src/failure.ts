/**
 * What went wrong, with its words left to the page (D55): the worker, the runner and the page's own drawing throw a
 * `Failure` that carries a `Say` — a code and what fills it — and the component words it in the tool's language.
 */
import { sayEnglish } from '@workspace/tool-logic-image-convert';
import type { Say } from '@workspace/tool-logic-image-convert';

export class Failure extends Error {
  constructor(readonly say: Say) {
    super(sayEnglish(say));
  }
}

/** The `Say` of whatever was thrown: a `Failure` carries one, anything else is a failure with its own English detail. */
export const sayOf = (error: unknown): Say =>
  error instanceof Failure
    ? error.say
    : { code: 'failed', detail: error instanceof Error ? error.message : String(error) };
