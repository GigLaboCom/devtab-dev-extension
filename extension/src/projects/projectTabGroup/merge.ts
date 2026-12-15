/**
 * Two projects merged on the main page (project-parts §4.12): the service worker's queue makes the tab groups of the
 * project that went the merged-into project's — in each window, its tabs into that project's group there, or its group
 * becomes that project's. The page hands over the two projects' ids, nothing else, and waits for the worker's word; it
 * never rejects (no worker: `failed`). The groups are not given back by the merge's «Undo»: the queue does not keep whose
 * a tab was before.
 *
 * No DOM, no React: only `chrome.runtime.sendMessage`, read when it is used.
 */
import { isProjectTabGroupAnswer } from './wire';
import type { ProjectTabGroupDid, ProjectTabGroupRequest } from './wire';

/** Asks the worker to merge `from`'s tab groups into `into`'s; what became of it. */
export type ProjectTabGroupMerge = (from: string, into: string) => Promise<ProjectTabGroupDid | 'refused'>;

export const projectTabGroupMerge =
  (
    runtime: () => Pick<typeof chrome.runtime, 'sendMessage'> | null = () =>
      typeof chrome !== 'undefined' && typeof chrome.runtime?.sendMessage === 'function' ? chrome.runtime : null,
  ): ProjectTabGroupMerge =>
  async (from, into) => {
    const found = runtime();
    if (!found) return 'failed';
    const request: ProjectTabGroupRequest = { type: 'projectTabGroup/merge', v: 1, from, into };
    try {
      const answer: unknown = await found.sendMessage(request);
      return isProjectTabGroupAnswer(answer) ? answer.did : 'failed';
    } catch {
      return 'failed';
    }
  };
