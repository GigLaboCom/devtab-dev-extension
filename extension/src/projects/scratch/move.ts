/**
 * Moving scratches from one place to another (D58: «перенос между хранилищами — явным действием человека»), never on
 * its own and never with a loss. Each scratch is copied first — its name, language and text, made in the other store
 * (`create` with a seed: a name that is taken there gets the first free `name_1`, `name_2`, …, so a copy never covers
 * another scratch) — then read back, and only a copy whose text came back whole lets the original be deleted. A copy
 * the other store refuses (its limits, Chrome's sync quota, the companion gone) leaves the original where it was, and
 * the refusal is said for it; the next scratches are still tried.
 */
import type { ScratchInfo, ScratchRefusal, ScratchStore } from './store';

export interface MoveReport {
  /** Copied, checked and deleted where they were: their new state. */
  moved: ScratchInfo[];
  /** Left where they were, with why. */
  left: { scratch: ScratchInfo; refused: ScratchRefusal }[];
  /** Copied, but not deleted where they were: in both places now (nothing lost), with why. */
  doubled: { scratch: ScratchInfo; refused: ScratchRefusal }[];
}

export const moveScratches = async (
  from: ScratchStore,
  to: ScratchStore,
  only?: readonly string[],
): Promise<MoveReport> => {
  const report: MoveReport = { moved: [], left: [], doubled: [] };
  const { scratches } = await from.list();
  for (const scratch of scratches.filter(s => !only || only.includes(s.id))) {
    const text = await from.read(scratch.id).catch(() => null);
    if (text === null) {
      report.left.push({ scratch, refused: { kind: 'missing' } });
      continue;
    }
    const made = await to.create(scratch.language, { name: scratch.name, text });
    if (!made.ok) {
      report.left.push({ scratch, refused: made.refused });
      continue;
    }
    const back = await to.read(made.value.id).catch(() => null);
    if (back !== text) {
      // Not whole: the copy goes, the original stays.
      await to.remove(made.value.id);
      report.left.push({ scratch, refused: { kind: 'failed', message: 'the copy did not read back whole' } });
      continue;
    }
    const removed = await from.remove(scratch.id);
    if (removed.ok) report.moved.push(made.value);
    else report.doubled.push({ scratch, refused: removed.refused });
  }
  return report;
};
