/**
 * The composition root of the Git log's table (AGENTS.md, "Replaceable Behavior"): the implementation behind its seams
 * that do not depend on the companion. The table receives them as props and never imports an implementation.
 *
 *   RefLabels        how a row's refs become plaques (./labels.ts): `pairedLabels` — the current branch first, a local
 *                    branch with its remote's copy on one plaque, all tags on one, as IntelliJ's log does
 *   RowHighlighter   which rows stand out (./highlights.ts): `ideHighlighters` — the current branch's tinted, my
 *                    commits' author in bold, merges muted, as an IDE's «Highlight» menu
 *   HighlightMemory  where the highlighters turned off are kept (./highlights.ts): `pageMemory` — until the page closes
 */
import { ideHighlighters, pageMemory } from './highlights';
import { pairedLabels } from './labels';
import type { HighlightMemory, RowHighlighter } from './highlights';
import type { RefLabels } from './labels';

export interface GraphBehaviors {
  labels: RefLabels;
  highlighters: readonly RowHighlighter[];
  highlightMemory: HighlightMemory;
}

export const graphBehaviors: GraphBehaviors = {
  labels: pairedLabels,
  highlighters: ideHighlighters,
  highlightMemory: pageMemory(),
};
