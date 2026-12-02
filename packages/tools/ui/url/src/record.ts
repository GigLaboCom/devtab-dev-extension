/**
 * How the URL tool fills its history records (the declaration is history.ts): the payload, the label, the excerpt,
 * and which kind a record goes to. Imported by the component only, so none of it reaches the start page.
 */
import type { UrlMode, UrlStyle } from './history';
import type { UrlText } from './text';

/** Payload of schema 1. */
export type UrlPayload = { mode: UrlMode; style: UrlStyle; plusAsSpace: boolean };

/**
 * User info in a URL: `://` (or `:\\`) then anything but a path, query or fragment start, then `@`. Starts only at a
 * colon and stops at the first delimiter, so it stays linear on a long input (a scheme pattern before the colon would
 * backtrack over every run of letters).
 */
export const USER_INFO = /:(?:\/\/|\\\\)[^/?#\\\s@]*@/;

/** Does this text hold a URL with user info (a user name, a password, often a token)? Read by syntax, not by guess. */
export const carriesCredentials = (...texts: readonly string[]): boolean => texts.some(t => USER_INFO.test(t));

/** The history label, in the tool's language at the moment it is recorded. */
export const urlLabel = (TEXT: UrlText, p: UrlPayload, input: string, host?: string): string =>
  [
    TEXT.options[p.mode],
    p.mode === 'encode'
      ? { component: TEXT.entry.styleComponent, form: TEXT.entry.styleForm, whole: TEXT.entry.styleWhole }[p.style]
      : p.mode === 'decode' && p.plusAsSpace
        ? TEXT.entry.plusAsSpace
        : '',
    p.mode === 'parse' && host ? host : TEXT.entry.characters(input.length),
  ]
    .filter(Boolean)
    .join(' · ');

/** The first characters of the text, for the History list's text search. */
export const excerpt = (text: string): string => text.slice(0, 2000);

export const isMode = (v: unknown): v is UrlMode => v === 'encode' || v === 'decode' || v === 'parse';
export const isStyle = (v: unknown): v is UrlStyle => v === 'component' || v === 'form' || v === 'whole';
