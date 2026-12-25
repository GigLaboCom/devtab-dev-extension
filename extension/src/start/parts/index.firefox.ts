/**
 * The start page's parts in Firefox (./index.ts, extension/build/firefox.ts): Chrome's list without «Site icons» — an
 * extension there has no way to the browser's icons of the sites (no `favicon` permission, no `_favicon` addresses), so
 * a tile keeps its letter — and with the words of Firefox's own prompt for the parts that ask.
 *
 * The words are Firefox's, from its `extensionPermissions.ftl`; a prompt for two permissions lists both.
 */
import { fuzzyMatchingPart } from './fuzzyMatching';
import { mostVisitedPart } from './mostVisited';
import { recentlyClosedPart } from './recentlyClosed';
import { recentlyOpenedPart } from './recentlyOpened';
import { recognisePastePart } from './recognisePaste';
import { shortcutsPart } from './shortcuts';
import { toolsPart } from './tools';
import { webSearchPart } from './webSearch';
import type { StartPart } from '../part';

/** The part with Firefox's words of its prompt; its own getters (the page's language) stay getters. */
const asking = <P extends StartPart>(part: P, prompt: string): P =>
  Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(part),
      prompt: { value: prompt, enumerable: true },
    },
  ) as P;

export const START_PARTS: readonly StartPart[] = [
  webSearchPart,
  recognisePastePart,
  fuzzyMatchingPart,
  shortcutsPart,
  toolsPart,
  asking(mostVisitedPart, 'Access browsing history'),
  asking(recentlyOpenedPart, 'Access browsing history'),
  asking(recentlyClosedPart, 'Access recently closed tabs, Access browser tabs'),
];

export const partDefinitions = (): readonly StartPart[] => START_PARTS;
