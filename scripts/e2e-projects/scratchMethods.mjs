// The scripted companion's scratches on disk (D58): what ./companion.mjs answers with `scratches: true` — the methods
// `scratch.*` in the shapes of the extension's DRAFT (extension/src/projects/api/drafts/scratch.*.schema.json: the
// companion's contract does not have them yet; when it does, this follows the contract's own vectors). No file is
// written: a scratch is a text in memory with an id, a name, a language and a version, as the companion's folder of
// scratches would keep it.
//
//   scratchMethods({ error, now, limits }) → { methods, scratches, changeOnDisk, add }
//
// `limits` — `{ count, bytes, name }` — the most scratches, the most bytes (UTF-8) of a text, the longest name;
// `changeOnDisk(id, text)` is another program's edit of the file (a write from the older version then meets
// `conflict`); `add(spec)` puts a scratch in the folder as the companion's shortcut would (its id back).

/** The methods a companion that keeps scratches announces. */
export const SCRATCH_METHODS = ['scratch.list', 'scratch.read', 'scratch.write', 'scratch.rename', 'scratch.delete'];

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const bytes = text => new TextEncoder().encode(text).length;

export const scratchMethods = ({ error, now = Date.now, limits = {} }) => {
  const { count: maxCount = 20, bytes: maxBytes = 1_048_576, name: maxName = 100 } = limits;
  const scratches = new Map();
  let ids = 0;
  let versions = 0;
  const version = () => `v${++versions}`;
  const nextId = () => `s_disk${String(++ids).padStart(6, '0')}`;

  const scratchOf = id => {
    if (typeof id !== 'string' || !ID.test(id)) throw error('invalid-params', 'id', { field: 'id' });
    const found = scratches.get(id);
    if (!found) throw error('not-found', 'no such scratch');
    return found;
  };
  const checkName = name => {
    // eslint-disable-next-line no-control-regex
    if (typeof name !== 'string' || !name || name.length > maxName || /[\\/\u0000-\u001f]/.test(name))
      throw error('invalid-params', 'name', { field: 'name' });
  };
  const summary = s => ({
    id: s.id,
    name: s.name,
    language: s.language,
    size: bytes(s.text),
    modified: s.modified,
    version: s.version,
  });

  const add = ({ id = nextId(), name = 'scratch', language = 'text', text = '' } = {}) => {
    scratches.set(id, { id, name, language, text, modified: now(), version: version() });
    return id;
  };

  const methods = {
    'scratch.list': () => [...scratches.values()].map(summary),
    'scratch.read': ({ id }) => {
      const s = scratchOf(id);
      return { text: s.text, version: s.version, name: s.name, language: s.language, modified: s.modified };
    },
    'scratch.write': ({ id, name, language, text, baseVersion }) => {
      checkName(name);
      if (typeof language !== 'string' || !language) throw error('invalid-params', 'language', { field: 'language' });
      if (typeof text !== 'string') throw error('invalid-params', 'text', { field: 'text' });
      const size = bytes(text);
      if (size > maxBytes)
        throw error('too-large', 'the text is above the limit of a scratch', { size, limit: maxBytes });
      if (id === undefined) {
        if (scratches.size >= maxCount)
          throw error('too-many-files', `the companion keeps at most ${maxCount} scratches`, {
            size: scratches.size,
            limit: maxCount,
          });
        const made = add({ name, language, text });
        return { id: made, version: scratches.get(made).version };
      }
      const s = scratchOf(id);
      if (baseVersion !== undefined && baseVersion !== s.version)
        throw error('conflict', 'the scratch changed since that version', { currentVersion: s.version });
      Object.assign(s, { name, language, text, modified: now(), version: version() });
      return { id, version: s.version };
    },
    'scratch.rename': ({ id, name }) => {
      checkName(name);
      const s = scratchOf(id);
      Object.assign(s, { name, modified: now() });
      return {};
    },
    'scratch.delete': ({ id }) => {
      scratchOf(id);
      scratches.delete(id);
      return {};
    },
  };

  return {
    methods,
    scratches,
    add,
    changeOnDisk(id, text) {
      const s = scratches.get(id);
      if (s) Object.assign(s, { text, modified: now(), version: version() });
    },
  };
};
