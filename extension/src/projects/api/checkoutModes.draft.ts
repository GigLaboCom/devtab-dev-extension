/**
 * DRAFT of the contract's `git.checkout` modes (D76: Smart Checkout and Force Checkout, as an IDE has them), kept next
 * to the contract's copy until the companion's schemas carry it; then `node scripts/contract-sync.mjs` brings the real
 * ones, the types come from `types.gen.ts` and this file goes. The demo, the scripted companion of the e2e and the page
 * are written against it.
 *
 * Without `mode` a switch the changes on disk would overwrite is refused as before (`branch-unavailable`, reason
 * `local-changes`, with the paths). With a mode the person chose:
 *   - `smart`: a copy of each file in the way first (one group of the local history), the changes hidden with the
 *     companion's own git (`stash`), the switch, the changes brought back (`stash pop`). Changes that do not come back
 *     cleanly are left with conflict marks in the files named in `conflicts`, and stay in the stash (`stash`); `command`
 *     says what to run in a terminal once they are resolved.
 *   - `force`: a copy of each file in the way first, then the switch over them: `discarded` files lost their changes
 *     (restored from the local history).
 * A secret among the files in the way is refused either way (`branch-unavailable`, reason `secret`): it is not written.
 * An older companion refuses the parameter (`invalid-params`, field `mode`).
 */
import type { Params, Result } from '../types';

export type CheckoutMode = 'smart' | 'force';

/** `git.checkout`'s parameters with the mode (draft). */
export type CheckoutWithMode = Params<'git.checkout'> & { mode?: CheckoutMode | null };

/** `git.checkout`'s answer with what a mode did (draft). */
export type CheckedOutWithMode = Result<'git.checkout'> & {
  /** `smart`: the files whose changes came back with conflicts (none or absent: every change came back). */
  conflicts?: string[];
  /** `smart` with conflicts: the stash that still holds the changes (`stash@{0}`). */
  stash?: string | null;
  /** `smart` with conflicts: what to run in a terminal once they are resolved. */
  command?: string | null;
  /** `force`: the files whose changes were discarded (their copies are in the local history). */
  discarded?: number;
};
