/**
 * A log record as it may leave the page (seam `LogSink`, ./sink.ts): not the call's arguments but an event — a level, a
 * category, a constant English sentence of the code and a few scalar fields. What a page writes to its console stays
 * there; a sink that sends records elsewhere (the companion's log, docs: research/logging.md §3.6) gets only this.
 *
 * Every string that reaches a record is cleaned here, once: control, bidirectional and invisible characters become
 * `\u{…}`, a home folder `~`, credentials in an address and anything that looks like a token or a key `***`; a string
 * is cut to `MAX_TEXT` characters. A field whose name says it holds a secret keeps only `***`.
 */

import type { LogEntry, LogLevel } from './sink.js';

/** A field's value: a scalar only, so nothing is ever put into a record whole. */
export type LogValue = string | number | boolean | null;

export interface LogRecord {
  /** When it was written (ms since the epoch). */
  t: number;
  level: LogLevel;
  /** Where it comes from: `projects.autosave` (`CATEGORY`). */
  cat: string;
  /** A constant English sentence of the code, never a formatted string. */
  msg: string;
  fields?: Record<string, LogValue>;
  /** It was a fatal error. */
  fatal?: boolean;
}

/** The longest string of a record (the message, a field's value). */
export const MAX_TEXT = 200;
/** The most fields one record carries. */
export const MAX_FIELDS = 12;
/** A category: up to four dotted words of lower-case letters, digits and `_`. */
export const CATEGORY = /^[a-z][a-z0-9_]{0,23}(\.[a-z][a-z0-9_]{0,23}){0,3}$/;
/** A field's name. */
export const FIELD = /^[a-z][a-zA-Z0-9]{0,31}$/;

export const LEVELS: readonly LogLevel[] = ['debug', 'info', 'warn', 'error'];
/** Whether a record of `level` passes a threshold of `atLeast`. */
export const passes = (level: LogLevel, atLeast: LogLevel): boolean => LEVELS.indexOf(level) >= LEVELS.indexOf(atLeast);

// eslint-disable-next-line no-control-regex
const UNPRINTABLE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const HOME = /(^|[\s"'(=:])(?:file:\/\/)?\/(?:Users|home)\/[^/\s"')]+/g;
const CREDENTIALS = /\b([a-z][a-z0-9+.-]*:\/\/)[^/\s:@]+:[^/\s@]+@/gi;
const TOKENS =
  /-----BEGIN[A-Z ]*-----[\s\S]*?(?:-----END[A-Z ]*-----|$)|\b(?:gh[opsur]_|github_pat_|sk-|xox[abpors]-|AKIA|eyJ)[A-Za-z0-9+/_=.-]+|[A-Za-z0-9+/_=-]{33,}/g;
const SECRET_FIELD = /token|secret|passw|authorization|cookie|api_?key|credential|private/i;

/** A string as a record may carry it: cleaned and cut. */
export const cleanText = (text: string): string => {
  const cleaned = text
    .replace(UNPRINTABLE, c => `\\u{${c.codePointAt(0)!.toString(16)}}`)
    .replace(CREDENTIALS, '$1***@')
    .replace(TOKENS, '***')
    .replace(HOME, '$1~');
  return cleaned.length > MAX_TEXT ? `${cleaned.slice(0, MAX_TEXT - 1)}…` : cleaned;
};

/** A category from anything — a logger's scope (`extension:tool-settings` → `extension.tool_settings`) or a typo. */
export const categoryOf = (scope: string | undefined): string => {
  if (scope && CATEGORY.test(scope)) return scope;
  const words = (scope ?? '')
    .toLowerCase()
    .split(/[.:/]+/)
    .map(w => w.replace(/[^a-z0-9_]+/g, '_').replace(/^[^a-z]+/, ''))
    .filter(Boolean)
    .slice(0, 4)
    .map(w => w.slice(0, 24));
  return words.length ? words.join('.') : 'extension';
};

const valueOf = (value: unknown): LogValue => {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'string') return cleanText(value);
  if (value === undefined) return null;
  return typeNameOf(value);
};

/** At most `MAX_FIELDS` fields with names of the right shape, each a cleaned scalar; none: undefined. */
export const cleanFields = (
  fields: Readonly<Record<string, unknown>> | undefined,
): Record<string, LogValue> | undefined => {
  if (!fields) return undefined;
  const kept = Object.entries(fields)
    .filter(([name]) => FIELD.test(name))
    .slice(0, MAX_FIELDS)
    .map(([name, value]) => [name, SECRET_FIELD.test(name) && value !== null ? '***' : valueOf(value)] as const);
  return kept.length ? Object.fromEntries(kept) : undefined;
};

const typeNameOf = (value: unknown): string => {
  if (Array.isArray(value)) return 'Array';
  if (typeof value !== 'object' || value === null) return typeof value;
  const name = (value as { constructor?: { name?: unknown } }).constructor?.name;
  return typeof name === 'string' && /^[A-Za-z_$][\w$]{0,40}$/.test(name) ? name : 'Object';
};

const isError = (value: unknown): value is { name: unknown; message: unknown } =>
  value instanceof Error ||
  (typeof value === 'object' && value !== null && 'message' in value && 'name' in value && 'stack' in value);

/** An event's record: what `debug.event(…)` and the page's own handlers write. */
export const eventRecord = (
  level: LogLevel,
  cat: string,
  msg: string,
  fields?: Readonly<Record<string, unknown>>,
  now: number = Date.now(),
): LogRecord => {
  const kept = cleanFields(fields);
  return { t: now, level, cat: categoryOf(cat), msg: cleanText(msg) || 'event', ...(kept && { fields: kept }) };
};

/**
 * The constant part of an older call with free arguments (`debug.warn('load the plans', error)`): the first string as
 * the message, the first error as `errorName` and `errorMessage` (cleaned, cut), the other values by their type's name
 * only; never a stack, never an object's content.
 */
export const argsRecord = (
  level: LogLevel,
  scope: string | undefined,
  args: readonly unknown[],
  fatal = false,
  now: number = Date.now(),
): LogRecord => {
  const message = args.find((a): a is string => typeof a === 'string');
  const error = args.find(isError);
  const others = args.filter(a => a !== message && a !== error && typeof a !== 'string').map(typeNameOf);
  const fields: Record<string, unknown> = {
    ...(error && {
      errorName: typeof error.name === 'string' ? error.name : 'Error',
      errorMessage: typeof error.message === 'string' ? error.message : '',
    }),
    ...(others.length && { argTypes: others.join(', ') }),
  };
  return {
    ...eventRecord(level, categoryOf(scope), message ?? 'log', fields, now),
    ...(fatal && { fatal: true }),
  };
};

/** The record of a logger's entry (./sink.ts): an event as it is, a call with free arguments by its constant part. */
export const recordOf = (entry: LogEntry): LogRecord => {
  if (!entry.event) return argsRecord(entry.level, entry.scope, entry.args ?? [], entry.fatal, entry.t);
  const record = eventRecord(
    entry.level,
    entry.event.cat ?? categoryOf(entry.scope),
    entry.event.msg,
    entry.event.fields,
    entry.t,
  );
  return entry.fatal ? { ...record, fatal: true } : record;
};
