/**
 * The composition root of the Git log's table (AGENTS.md, "Replaceable Behavior"): the implementation behind its seams
 * that do not depend on the companion. The table receives them as props and never imports an implementation.
 *
 *   RefLabels  how a row's refs become plaques (./labels.ts): `pairedLabels` — the current branch first, a local branch
 *              with its remote's copy on one plaque, all tags on one, as IntelliJ's log does
 */
import { pairedLabels } from './labels';
import type { RefLabels } from './labels';

export interface GraphBehaviors {
  labels: RefLabels;
}

export const graphBehaviors: GraphBehaviors = { labels: pairedLabels };
