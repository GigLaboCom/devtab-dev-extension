/**
 * Rows asked for by number (`git.graph.rows {list}`): the companion takes at most `window` numbers in one call
 * (`welcome.limits.maxGraphWindow`) and at most `MAX_LIST_RUNS` runs of consecutive ones (each run is one read of its
 * server). The rows are split into the fewest calls that keep both limits, in order.
 */

/** Runs of consecutive rows in one `list` (`welcome.limits.maxGraphListRuns`). */
export const MAX_LIST_RUNS = 16;

/** The calls for these rows: sorted, without repeats, each within `window` numbers and `runs` runs. */
export const listBatches = (rows: Iterable<number>, window: number, runs = MAX_LIST_RUNS): number[][] => {
  const sorted = [...new Set(rows)].sort((a, b) => a - b);
  const most = Math.max(1, window);
  const batches: number[][] = [];
  let batch: number[] = [];
  let count = 0;
  for (const row of sorted) {
    const joins = batch.length > 0 && batch[batch.length - 1] === row - 1;
    if (batch.length >= most || (!joins && count >= runs)) {
      batches.push(batch);
      batch = [];
      count = 0;
    }
    if (batch.length === 0 || batch[batch.length - 1] !== row - 1) count += 1;
    batch.push(row);
  }
  if (batch.length) batches.push(batch);
  return batches;
};
