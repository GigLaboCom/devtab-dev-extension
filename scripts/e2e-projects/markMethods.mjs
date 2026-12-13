// The marks of a project's history — labels to the person — for the scripted companion (./companion.mjs), by the
// companion's rules: `history.putMark`, `history.renameMark` and `history.deleteMark` in a writable project and not
// while writes are paused, a name trimmed to 1 to `limits.maxMarkNameChars` characters with no control or invisible
// character (the same name twice is allowed), at most `limits.maxMarks` marks of both kinds (`too-many-marks`), a system
// mark deleted but never renamed, and `history.changed` to the subscribed pages after each answer. The feeds carry them
// where they are asked for: a page of the project's feed its window (from its last point's time, or 0 on the last page,
// up to its cursor's time, within `since`), a file's feed the labels it reaches (a point of the file at or before each)
// with the file at each — the rule of the demo's ../../extension/src/projects/demo/marks.ts, written again here because
// this file runs without the extension's build. `put(project, { name, timeMs, kind })` is a mark from elsewhere: a label
// from the terminal (`devtab history label`, any class, any pause) or a system mark of a git operation.

export const MARK_METHODS = ['history.putMark', 'history.renameMark', 'history.deleteMark'];

const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';
const MARK_ID = /^m_[a-z2-7]{10}$/;
/** What file systems ignore (the companion's `ignorable`: zero-width, format, variation selectors, BOM), U+2028, U+2029. */
const IGNORED = [
  [0xad, 0xad],
  [0x34f, 0x34f],
  [0x61c, 0x61c],
  [0x115f, 0x1160],
  [0x17b4, 0x17b5],
  [0x180b, 0x180f],
  [0x200b, 0x200f],
  [0x2028, 0x2029],
  [0x202a, 0x202e],
  [0x2060, 0x206f],
  [0x3164, 0x3164],
  [0xfe00, 0xfe0f],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
  [0x1bca0, 0x1bca3],
  [0x1d173, 0x1d17a],
  [0xe0000, 0xe0fff],
];
const CONTROL = /\p{Cc}/u;
/** A control character, or one a file system ignores (S13: the companion's `deceptive`). */
const deceptive = char => {
  const code = char.codePointAt(0);
  return CONTROL.test(char) || IGNORED.some(([from, to]) => code >= from && code <= to);
};
const SPACE = /^\p{White_Space}$/u;

const trimmed = name => {
  let start = 0;
  let end = name.length;
  while (start < end && SPACE.test(name[start])) start++;
  while (end > start && SPACE.test(name[end - 1])) end--;
  return name.slice(start, end);
};

/** The companion's copies of what it found on disk: the file was so at their time. */
const FOUND = new Set([
  'Uncommitted when added',
  'Uncommitted when made writable',
  'Changed while away',
  'External change',
  'Deleted while away',
]);
const NO_FILE = new Set(['Deleted', 'Deleted while away', 'Before create']);
const kindOf = p => (p.source === 'commit' ? null : p.source === 'server' || FOUND.has(p.label) ? 'after' : 'before');
const stateOf = p =>
  NO_FILE.has(p.label)
    ? { state: 'absent' }
    : p.content === false
      ? { state: 'unknown' }
      : { point: p.point, state: 'version' };

/** The file at `at` by its points, newest first (history-labels §4.5); `fileNow`: a regular file is there now. */
export const stateAt = (points, at, fileNow) => {
  let last = null;
  let first = null;
  for (const point of points) {
    const kind = kindOf(point);
    if (!kind) continue;
    if (kind === 'after' ? point.timeMs <= at : point.timeMs < at) {
      if (!last || point.timeMs > last.point.timeMs) last = { point, kind };
    } else if (!first || point.timeMs <= first.point.timeMs) first = { point, kind };
  }
  if (last?.kind === 'after') return stateOf(last.point);
  if (first?.kind === 'before') return stateOf(first.point);
  if (!first && fileNow) return { state: 'now' };
  return { state: 'unknown' };
};

const newest = marks => [...marks].sort((a, b) => b.timeMs - a.timeMs || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const copy = value => JSON.parse(JSON.stringify(value));

export const markMethods = ({ projectOf, error, isMine, paused, now, limits, tell, touched }) => {
  let made = 0;
  const most = () => limits.maxMarks ?? 1000;
  const nameChars = () => limits.maxMarkNameChars ?? 100;
  const marksOf = p => (p.marks ??= []);
  const newId = p => {
    for (;;) {
      made++;
      let id = 'm_';
      for (let i = 0; i < 10; i++) id += BASE32[(made * 7 + i * 13 + (made >> 5) * (i + 1)) % 32];
      if (!marksOf(p).some(m => m.id === id)) return id;
    }
  };
  const nameOf = raw => {
    const name = trimmed(typeof raw === 'string' ? raw : '');
    const count = [...name].length;
    if (count === 0 || count > nameChars() || [...name].some(deceptive))
      throw error(
        'invalid-params',
        `a label's name is 1 to ${nameChars()} characters, with no control or invisible character`,
        { field: 'name' },
      );
    return name;
  };
  /** The page labels a writable project only, and not while writes are paused (the dispatcher's answers first). */
  const page = id => {
    const p = projectOf(id);
    if (!isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
    if (paused()) throw error('paused', 'writing is paused; nothing was written');
    return p;
  };
  const markOf = (p, id) => {
    if (typeof id !== 'string' || !MARK_ID.test(id))
      throw error('invalid-params', "a label's id is m_ and 10 base32 characters", { field: 'mark' });
    const mark = marksOf(p).find(m => m.id === id);
    if (!mark) throw error('not-found', 'no such label');
    return mark;
  };
  const changed = (id, after) => {
    touched();
    if (after) after(() => tell('history.changed', id, {}));
    else tell('history.changed', id, {});
  };
  const put = (id, { name, timeMs, kind = 'user', ...rest }) => {
    const p = projectOf(id);
    if (marksOf(p).length >= most())
      throw error('too-many-marks', `this project keeps ${most()} marks already; nothing was put`, { limit: most() });
    // The clock's time, never before the project's newest point (whose time ./companion.mjs keeps ahead of the clock).
    const time = timeMs ?? Math.max(now(), ...(p.points ?? []).map(pt => pt.timeMs));
    const mark = { id: newId(p), timeMs: time, kind, name: kind === 'user' ? nameOf(name) : name, ...rest };
    marksOf(p).push(mark);
    return mark;
  };

  const methods = {
    'history.putMark': ({ project: id, name }, { after } = {}) => {
      page(id);
      nameOf(name);
      const mark = put(id, { name });
      changed(id, after);
      return copy(mark);
    },
    'history.renameMark': ({ project: id, mark: markId, name }, { after } = {}) => {
      const p = page(id);
      const kept = nameOf(name);
      const mark = markOf(p, markId);
      if (mark.kind !== 'user')
        throw error('invalid-params', 'only a label a person put can be renamed', { field: 'mark' });
      mark.name = kept;
      changed(id, after);
      return copy(mark);
    },
    'history.deleteMark': ({ project: id, mark: markId }, { after } = {}) => {
      const p = page(id);
      const mark = markOf(p, markId);
      p.marks = marksOf(p).filter(m => m !== mark);
      changed(id, after);
      return {};
    },
  };

  return {
    methods,
    /** A mark put from elsewhere (the terminal; a system mark): told to the subscribed pages at once. */
    put(id, spec) {
      const mark = put(id, spec);
      changed(id);
      return copy(mark);
    },
    /**
     * The companion's mark of its own git operation, after the operation succeeded: told after the answer (`after`);
     * at the limit it is not kept and the operation goes on (null back).
     */
    system(id, spec, after) {
      if (marksOf(projectOf(id)).length >= most()) return null;
      const mark = put(id, spec);
      changed(id, after);
      return copy(mark);
    },
    /** The marks of one page of the project's feed. */
    window(p, { cursor, next, since }) {
      const timeOf = c => Number(c.slice(0, c.indexOf(':')));
      const hi = cursor ? timeOf(cursor) : Infinity;
      const lo = next ? timeOf(next) : 0;
      return newest(
        marksOf(p).filter(m => m.timeMs >= lo && m.timeMs < hi && (since == null || m.timeMs >= since)),
      ).map(copy);
    },
    /** The labels a file's feed reaches, with the file at each. */
    file(p, points, fileNow) {
      return newest(marksOf(p).filter(m => m.kind === 'user' && points.some(pt => pt.timeMs <= m.timeMs))).map(
        mark => ({ at: stateAt(points, mark.timeMs, fileNow), mark: copy(mark) }),
      );
    },
  };
};
