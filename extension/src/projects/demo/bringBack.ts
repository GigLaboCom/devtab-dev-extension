/**
 * The demo's Smart Checkout (D78): a change hidden for a switch brought back onto the other branch's text, as `git stash
 * pop` does for the simple cases — each side changed one block of lines of the text they share, and the blocks do not
 * touch: both are kept. Anything else is a conflict, written as git writes one (the other branch's lines, then the
 * person's). Pure: the demo's backend calls it.
 */

/** The block of `base`'s lines a side changed: the lines before it and after it are the same in both. */
const blockOf = (base: readonly string[], side: readonly string[]): { start: number; end: number; lines: string[] } => {
  let start = 0;
  while (start < base.length && start < side.length && base[start] === side[start]) start++;
  let tail = 0;
  while (
    tail < base.length - start &&
    tail < side.length - start &&
    base[base.length - 1 - tail] === side[side.length - 1 - tail]
  )
    tail++;
  return { start, end: base.length - tail, lines: side.slice(start, side.length - tail) };
};

const linesOf = (text: string): string[] => text.split(/(?<=\n)/);

/**
 * `mine` (the person's change of `base`) brought onto `theirs` (the other branch's): the merged text, or a conflict —
 * the text with git's marks — when the two changed the same lines. `base` null: a file new on both sides.
 */
export const bringBack = (base: string | null, mine: string, theirs: string): { text: string; conflict: boolean } => {
  if (mine === theirs || mine === base) return { text: theirs, conflict: false };
  if (theirs === base) return { text: mine, conflict: false };
  if (base !== null) {
    const b = linesOf(base);
    const m = blockOf(b, linesOf(mine));
    const t = blockOf(b, linesOf(theirs));
    // Apart (one ends before the other starts, not even touching): the later block first, so the earlier keeps its place.
    if (m.end < t.start || t.end < m.start) {
      const [first, second] = m.start < t.start ? [m, t] : [t, m];
      const merged = [...b];
      merged.splice(second.start, second.end - second.start, ...second.lines);
      merged.splice(first.start, first.end - first.start, ...first.lines);
      return { text: merged.join(''), conflict: false };
    }
  }
  const end = (text: string): string => (text === '' || text.endsWith('\n') ? text : `${text}\n`);
  return {
    text: `<<<<<<< Updated upstream\n${end(theirs)}=======\n${end(mine)}>>>>>>> Stashed changes\n`,
    conflict: true,
  };
};
