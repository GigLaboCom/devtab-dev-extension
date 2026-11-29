/**
 * The Settings page's own search: the settings of every tab that match a query, best first — by their titles, their
 * words and their descriptions, with the finder's matcher (src/shared/fuzzy.ts: case and diacritics do not count, a
 * letter wrong, missing or swapped is forgiven, words in another order match). Pure.
 */
import { SETTING_PLACE, settingEntries, settingPlaces } from './catalog';
import { fold } from '@src/shared/finder';
import { fuzzyMatcher } from '@src/shared/fuzzy';
import type { SettingEntry, SettingsContext } from './catalog';
import type { Destination } from '@src/shared/destinations';
import type { Match } from '@src/shared/finder';
import type { StartPart } from '@src/start/part';

/** At most this many rows: a short list, not the page again. */
export const MAX_SETTING_MATCHES = 8;

export interface SettingMatch {
  entry: SettingEntry;
  /** The setting as a place: its area, its address, its quiet note. */
  place: Destination;
  match: Match;
  /** Spans of the description that hold a word of the query, to mark. */
  marked: ReadonlyArray<readonly [number, number]>;
}

/** Where the words of the query stand in a text (from two letters on), ascending and not overlapping. */
export const spansOf = (query: string, text: string): Array<[number, number]> => {
  const folded = fold(text);
  const spans: Array<[number, number]> = [];
  const words = fold(query)
    .split(/\s+/)
    .filter(w => w.length >= 2);
  for (const word of words)
    for (let at = folded.indexOf(word); at >= 0; at = folded.indexOf(word, at + word.length))
      spans.push([at, at + word.length]);
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  return spans.filter((s, i) => !spans.slice(0, i).some(p => s[0] < p[1]));
};

export const searchSettings = (
  query: string,
  context: SettingsContext,
  parts?: readonly StartPart[],
  limit = MAX_SETTING_MATCHES,
): SettingMatch[] => {
  if (!query.trim()) return [];
  const places = settingPlaces(context, { describe: true, ...(parts && { parts }) });
  const entries = new Map(settingEntries(parts).map(e => [`${SETTING_PLACE}${e.id}`, e]));
  return fuzzyMatcher.match(query, places, limit).map(({ destination, match }) => {
    const entry = entries.get(destination.id)!;
    // The description is one of its keywords here: said as marked words in the row, not as "matches …".
    const byDescription = match.keyword === entry.description;
    return {
      entry,
      place: destination,
      match: byDescription ? { positions: match.positions } : match,
      marked: spansOf(query, entry.description),
    };
  });
};
