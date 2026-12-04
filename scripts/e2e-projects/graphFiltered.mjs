// The filters of the scripted companion's commit graph (./graphMethods.mjs), as the companion's `git.graph.open` takes
// them: `text` and `author` 1…200 characters without control characters (`invalid-params` with the field otherwise), a
// part of the message and of the author's name, case aside; `path` the commits that list the file or a file under the
// folder in `paths` (G-REAL's change none). A filtered history keeps the commits that match; a parent it hides is
// replaced by the nearest kept commits below it, and those edges are dashed (`dashed` lists their shas).

const control = value =>
  [...value].some(ch => ch.charCodeAt(0) < 0x20 || (ch.charCodeAt(0) >= 0x7f && ch.charCodeAt(0) <= 0x9f));

/** Throws `invalid-params` (by `error(code, message, data)`) for a text or author the companion would not take. */
export const checkFilters = ({ text, author }, error) => {
  for (const [field, value] of [
    ['text', text],
    ['author', author],
  ]) {
    if (value == null) continue;
    if (typeof value !== 'string' || value.length < 1 || value.length > 200 || control(value))
      throw error('invalid-params', `${field} is 1…200 characters without control characters`, { field });
  }
};

const matches = (c, { text, author, path }) =>
  (!text || String(c.summary).toLowerCase().includes(text.toLowerCase())) &&
  (!author || String(c.author).toLowerCase().includes(author.toLowerCase())) &&
  (!path || (c.paths ?? []).some(p => p === path || p.startsWith(`${path}/`)));

/** The commits (`{ sha, parents: [sha], … }`, newest first) a filter keeps, each with its parents among them. */
export const keptOnly = (commits, filter) => {
  const bySha = new Map(commits.map(c => [c.sha, c]));
  const kept = new Set(commits.filter(c => matches(c, filter)).map(c => c.sha));
  const below = (sha, seen) => {
    if (seen.has(sha)) return [];
    seen.add(sha);
    if (kept.has(sha)) return [sha];
    return (bySha.get(sha)?.parents ?? []).flatMap(p => below(p, seen));
  };
  return commits
    .filter(c => kept.has(c.sha))
    .map(c => {
      const parents = [];
      const dashed = [];
      for (const p of c.parents) {
        const direct = kept.has(p);
        for (const sha of direct ? [p] : below(p, new Set())) {
          if (parents.includes(sha)) continue;
          parents.push(sha);
          if (!direct) dashed.push(sha);
        }
      }
      return { ...c, parents, dashed };
    });
};
