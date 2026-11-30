/**
 * Why a conversion was refused, as data (D55): the page words it in its own language; `message` of the error stays the
 * English of the specification for whoever shows it as it is. JSON that is not JSON is the shared scanner's error and
 * has no reason: its message is the scanner's own.
 */
import { errorAt } from '@workspace/tools-shared/json-scan';
import type { CsvError, CsvReason } from './types';

/** An error at `offset` with its reason. */
export const fail = (text: string, message: string, offset: number, reason: CsvReason): CsvError => ({
  ...errorAt(text, message, offset),
  reason,
});
