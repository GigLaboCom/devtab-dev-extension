// The scripted companion's scratches on disk (D58): what ./companion.mjs answers with `scratches: true` — the
// companion's methods `scratch.*` as its contract has them (extension/src/projects/api/companion-api-v1/methods/
// scratch.*.schema.json; the answers checked against its vectors, vectors/scratch.*.json, by
// extension/src/projects/scratch/places.test.ts). No file is written: a scratch is a text in memory with an id, a name,
// a language, the times and a version, as the companion's folder of scratches keeps it.
//
//   scratchMethods({ error, now, limits, changed }) → { methods, scratches, changeOnDisk, add, summaryOf }
//
// `limits` are the welcome's (`maxScratches`, `maxScratchBytes`, `maxScratchNameChars`; the contract's 200, 1 MiB and
// 100 when absent). As the companion does: an id not of its shape (`s_` and 10 base32 characters) is `not-found`; a name
// against its rules (./companion's `check_name`: 1 to the most characters, no control, invisible or bidirectional
// character, none of `/ \ : * ? " < > |`, no space or dot at either end) or a language not a lowercase word is
// `invalid-params` with the field — refused, never mended; a new scratch needs `name` and `language` and no
// `baseVersion`, a write by `id` needs `baseVersion`; `conflict` carries `currentVersion`; one more scratch than the
// most is `too-many-scratches {limit}`; a text above the bytes `too-large {size, limit}`. A version is an opaque string
// of 16 hex digits; a rename keeps it and the time of the last change. The list is by name (numbers by their value),
// then by when each was made — the companion sorts by file name, which the page does again by its own.
// `changeOnDisk(id, text)` is another program's edit of the file (a write from the older version then meets
// `conflict`); `add(spec)` puts a scratch in the folder as the companion's shortcut does (empty, plain text, the name
// `scratch`; its id back). `changed(data)` hears each change as the companion's event `scratch.changed` says it (D63:
// `{ id, deleted, version, name, language }`, the three last null when deleted; the same state never twice).

/** The methods a companion that keeps scratches announces. */
export const SCRATCH_METHODS = ['scratch.list', 'scratch.read', 'scratch.write', 'scratch.rename', 'scratch.delete'];

const ID = /^s_[a-z2-7]{10}$/;
const LANGUAGE = /^[a-z][a-z0-9_-]{0,31}$/;
// The companion's `deceptive` (control characters, its `ignorable` list, U+2028 and U+2029) and `NOT_IN_A_NAME`.
const REFUSED_IN_A_NAME =
  // Each character is refused on its own, the combining ones too.
  // eslint-disable-next-line no-control-regex, no-misleading-character-class
  /[\\/:*?"<>|\u0000-\u001f\u007f-\u009f\u2028\u2029\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\u{1bca0}-\u{1bca3}\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}]/u;
const ENDS = /^[\s\u0085.]|[\s\u0085.]$/u;
const bytes = text => new TextEncoder().encode(text).length;

export const scratchMethods = ({ error, now = Date.now, limits = {}, changed = () => undefined }) => {
  const most = () => limits.maxScratches ?? 200;
  const maxBytes = () => limits.maxScratchBytes ?? 1_048_576;
  const maxName = () => limits.maxScratchNameChars ?? 100;
  const scratches = new Map();
  let ids = 0;
  let versions = 0;
  const version = () => (++versions).toString(16).padStart(16, '0');
  const nextId = () => {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
    let n = ++ids;
    let tail = '';
    for (let i = 0; i < 10; i++, n = Math.floor(n / 32)) tail = alphabet[n % 32] + tail;
    // One in the folder already (put there under its id) is not made over.
    return scratches.has(`s_${tail}`) ? nextId() : `s_${tail}`;
  };

  const invalid = (field, message) => error('invalid-params', message, { field });
  /** The parameters a method takes, none other (the companion's `deny_unknown_fields`). */
  const only = (params, fields) => {
    for (const key of Object.keys(params ?? {}))
      if (!fields.includes(key)) throw invalid(key, `unknown field \`${key}\``);
  };
  const scratchOf = id => {
    if (typeof id !== 'string' || !ID.test(id)) throw error('not-found', 'no such scratch');
    const found = scratches.get(id);
    if (!found) throw error('not-found', 'no such scratch');
    return found;
  };
  const checkName = name => {
    if (typeof name !== 'string') throw invalid('name', 'a name is a string');
    const count = [...name].length;
    if (count === 0) throw invalid('name', "a scratch's name is not empty");
    if (count > maxName()) throw invalid('name', "a scratch's name is longer than limits.maxScratchNameChars");
    if (REFUSED_IN_A_NAME.test(name))
      throw invalid(
        'name',
        'a scratch\'s name holds no control, invisible or bidirectional character and none of / \\ : * ? " < > |',
      );
    if (ENDS.test(name)) throw invalid('name', "a scratch's name starts and ends with neither a space nor a dot");
  };
  const checkLanguage = language => {
    if (typeof language !== 'string' || !LANGUAGE.test(language))
      throw invalid('language', 'a language is a lowercase word of at most 32 characters (a–z, 0–9, _ and -)');
  };
  const summary = s => ({
    id: s.id,
    name: s.name,
    language: s.language,
    size: bytes(s.text),
    created: s.created,
    modified: s.modified,
    version: s.version,
  });
  const present = value => value !== undefined && value !== null;
  /** The last state told of each scratch: the same one is not told twice. */
  const told = new Map();
  const tell = (id, s) => {
    const data = s
      ? { id, deleted: false, version: s.version, name: s.name, language: s.language }
      : { id, deleted: true, version: null, name: null, language: null };
    const key = JSON.stringify(data);
    if (told.get(id) === key) return;
    told.set(id, key);
    changed(data);
  };

  const add = ({ id = nextId(), name = 'scratch', language = 'text', text = '' } = {}) => {
    const at = now();
    scratches.set(id, { id, name, language, text, created: at, modified: at, version: version() });
    tell(id, scratches.get(id));
    return id;
  };

  const methods = {
    'scratch.list': params => {
      only(params, []);
      return [...scratches.values()]
        .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }) || a.created - b.created)
        .map(summary);
    },
    'scratch.read': params => {
      only(params, ['id']);
      const s = scratchOf(params.id);
      return { ...summary(s), text: s.text };
    },
    'scratch.write': params => {
      only(params, ['id', 'baseVersion', 'name', 'language', 'text']);
      const { id, baseVersion, name, language, text } = params;
      if (present(id) && (typeof id !== 'string' || !ID.test(id))) throw error('not-found', 'no such scratch');
      if (present(name)) checkName(name);
      if (present(language)) checkLanguage(language);
      if (typeof text !== 'string') throw invalid('text', 'a text is a string');
      const size = bytes(text);
      if (size > maxBytes())
        throw error('too-large', 'the text is larger than the companion takes', { size, limit: maxBytes() });
      if (!present(id)) {
        if (present(baseVersion))
          throw invalid('baseVersion', 'a new scratch has no version yet: send baseVersion only with id');
        if (!present(name)) throw invalid('name', 'a new scratch needs a name');
        if (!present(language)) throw invalid('language', 'a new scratch needs a language');
        if (scratches.size >= most())
          throw error('too-many-scratches', 'the companion keeps as many scratches as it allows; delete one first', {
            limit: most(),
          });
        return summary(scratches.get(add({ name, language, text })));
      }
      if (!present(baseVersion))
        throw invalid(
          'baseVersion',
          'a write of a scratch needs the version it started from (scratch.read, scratch.list)',
        );
      const s = scratchOf(id);
      if (baseVersion !== s.version)
        throw error('conflict', 'the scratch changed since that version; nothing was written', {
          currentVersion: s.version,
        });
      Object.assign(s, {
        text,
        modified: now(),
        version: version(),
        ...(present(name) && { name }),
        ...(present(language) && { language }),
      });
      tell(s.id, s);
      return summary(s);
    },
    'scratch.rename': params => {
      only(params, ['id', 'name', 'language']);
      const { id, name, language } = params;
      if (typeof id !== 'string' || !ID.test(id)) throw error('not-found', 'no such scratch');
      checkName(name);
      if (present(language)) checkLanguage(language);
      const s = scratchOf(id);
      Object.assign(s, { name, ...(present(language) && { language }) });
      tell(s.id, s);
      return summary(s);
    },
    'scratch.delete': params => {
      only(params, ['id']);
      scratchOf(params.id);
      scratches.delete(params.id);
      tell(params.id, null);
      return {};
    },
  };

  return {
    methods,
    scratches,
    add,
    /** A scratch as `scratch.list` gives it, or null. */
    summaryOf: id => (scratches.has(id) ? summary(scratches.get(id)) : null),
    changeOnDisk(id, text) {
      const s = scratches.get(id);
      if (s) Object.assign(s, { text, modified: now(), version: version() });
      if (s) tell(id, s);
    },
  };
};
