// The scripted companion's browser profiles: what ./companion.mjs answers for a companion that keeps projects and
// scratches by profile — `welcome.profile`, the methods `profiles.list`, `profile.*` and the event `profiles.changed`
// as its contract has them (extension/src/projects/api/companion-api-v1/). A page is of a profile by the number its
// `hello` names (`install`); the projects and scratches themselves are the scripted companion's, a profile holds ids.
//
//   profileMethods({ error, now, limits, projects, summaryOf, scratches, send, start })
//     → { hello, gate, holds, sees, adopt, leave, methods, profiles, rename }
//
//   hello(conn, frame)       a page said `hello`: `welcome.profile`, or undefined for a page without a number (it sees
//                            everything). A number met for the first time: a profile with everything there is when there
//                            is no other, or when the page's `hello` has no `profile` (an extension that cannot ask);
//                            else `choose`
//   gate(conn, method)       throws what the companion answers before the choice (`profile-not-chosen`) and while it
//                            cannot read whose is whose (`internal`)
//   sees(conn, kind, id)     whether the page's list has a project or a scratch
//   adopt(conn, kind, id)    a new one is of the page's profile; leave(conn, kind, id) — it goes from it: true when no
//                            other holds it, so it is to go for good
//
// `start`: { others: [{ name, projects, scratches, id?, named? }] } — profiles of other browsers there are already
// (`projects`, `scratches`: ids; absent: all there are); { unavailable: true } — its record cannot be read.

export const PROFILE_METHODS = ['profiles.list', 'profile.choose', 'profile.setName', 'profile.addProject'];
export const PROFILE_EVENT = 'profiles.changed';
export const PROFILE_LIMIT = 'maxProfileNameChars';

/** What the companion answers with no profile known: itself, its update, opened files, the choice. */
const ALWAYS = /^(companion|update|openFile)\./;
const ALWAYS_TOO = new Set([
  'page.activity',
  'page.bringForward',
  'log.write',
  'locations.list',
  'env.requestCapture',
  'profiles.list',
  'profile.choose',
]);
const NOT_IN_A_NAME =
  // Each character is refused on its own, the combining ones too.
  // eslint-disable-next-line no-control-regex
  /[\\/:*?"<>|\u0000-\u001f\u007f-\u009f\u2028\u2029\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u;
const ENDS = /^[\s\u0085.]|[\s\u0085.]$/u;

export const profileMethods = ({
  error,
  now = Date.now,
  limits = {},
  projects,
  summaryOf,
  scratches,
  send,
  start = {},
}) => {
  const profiles = new Map();
  /** By connection: its number, and `is` — a profile's id, `choose`, `unavailable`, or null: a page without a number. */
  const conns = new Map();
  const installs = new Map();
  let ids = 0;
  const nextId = () => {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
    let n = ++ids;
    let tail = '';
    for (let i = 0; i < 10; i++, n = Math.floor(n / 32)) tail = alphabet[n % 32] + tail;
    return `b_${tail}`;
  };
  const defaultName = install =>
    `DevTabDev-${[...install]
      .reduce((h, c) => ((h * 31 + c.charCodeAt(0)) >>> 0) % 65_536, 7)
      .toString(16)
      .padStart(4, '0')}`;
  const everything = () => ({ projects: new Set(projects.keys()), scratches: new Set(scratches.keys()) });
  const make = ({ id = nextId(), name, named = false, namedMs = 0, projects: some, scratches: texts }) => {
    const all = everything();
    const profile = {
      id,
      name,
      named,
      namedMs,
      seenMs: now(),
      projects: some ? new Set(some) : all.projects,
      scratches: texts ? new Set(texts) : all.scratches,
    };
    profiles.set(id, profile);
    return profile;
  };
  for (const other of start.others ?? []) make({ named: true, namedMs: now(), ...other });

  const own = p => ({ id: p.id, name: p.name, named: p.named, namedMs: p.namedMs });
  const stateOf = conn => conns.get(conn)?.is;
  const of = conn => profiles.get(stateOf(conn)) ?? null;
  const tellAll = (name, dataOf) => {
    for (const conn of conns.keys()) send(conn, { type: 'event', name, project: null, data: dataOf(conn) });
  };
  const changed = () =>
    tellAll(PROFILE_EVENT, conn => {
      const mine = of(conn);
      return { profile: mine ? own(mine) : null };
    });
  const listChanged = conn => send(conn, { type: 'event', name: 'projects.changed', project: null, data: {} });
  const wrongName = name => {
    const count = typeof name === 'string' ? [...name].length : 0;
    return count === 0 || count > (limits[PROFILE_LIMIT] ?? 100) || NOT_IN_A_NAME.test(name) || ENDS.test(name);
  };
  const notChosen = reason => {
    throw error('profile-not-chosen', 'which browser profile this page is has not been chosen yet', { reason });
  };
  const mustBeOne = conn => {
    const mine = of(conn);
    if (!mine) notChosen(stateOf(conn) === 'choose' ? 'choose' : 'no-install');
    return mine;
  };

  return {
    profiles,
    hello(conn, frame) {
      const install = typeof frame.install === 'string' ? frame.install : null;
      if (install === null) {
        conns.set(conn, { install, is: null });
        return undefined;
      }
      if (start.unavailable) {
        conns.set(conn, { install, is: 'unavailable' });
        return { state: 'unavailable' };
      }
      let mine = profiles.get(installs.get(install));
      if (!mine && profiles.size > 0 && frame.profile !== undefined) {
        conns.set(conn, { install, is: 'choose' });
        return {
          state: 'choose',
          profiles: [...profiles.values()].map(p => ({
            id: p.id,
            name: p.name,
            projects: p.projects.size,
            scratches: p.scratches.size,
            seenMs: p.seenMs,
          })),
        };
      }
      mine ??= make({ name: defaultName(install) });
      installs.set(install, mine.id);
      const { name, namedMs } = frame.profile ?? {};
      if (name !== undefined && !wrongName(name) && (!mine.named || namedMs >= mine.namedMs))
        Object.assign(mine, { name, named: true, namedMs: Math.min(namedMs, now()) });
      conns.set(conn, { install, is: mine.id });
      return { state: 'chosen', ...own(mine) };
    },
    gate(conn, method) {
      const state = stateOf(conn);
      if ((state !== 'choose' && state !== 'unavailable') || ALWAYS.test(method) || ALWAYS_TOO.has(method)) return;
      if (state === 'choose') notChosen('choose');
      throw error('internal', 'the companion could not read whose projects are whose');
    },
    sees(conn, kind, id) {
      const state = stateOf(conn);
      if (state === undefined || state === null) return true;
      return of(conn)?.[kind].has(id) === true;
    },
    adopt(conn, kind, id) {
      of(conn)?.[kind].add(id);
    },
    leave(conn, kind, id) {
      const mine = of(conn);
      if (!mine) {
        for (const p of profiles.values()) p[kind].delete(id);
        return true;
      }
      mine[kind].delete(id);
      return ![...profiles.values()].some(p => p[kind].has(id));
    },
    /** The person ran `devtab profile rename`. */
    rename(id, name, namedMs = now()) {
      Object.assign(profiles.get(id), { name, named: true, namedMs });
      changed();
    },
    methods: {
      'profiles.list': (_params, { conn }) => {
        if (stateOf(conn) === 'unavailable')
          throw error('internal', 'the companion could not read whose projects are whose');
        const mine = of(conn);
        return {
          ...(mine && { profile: mine.id }),
          profiles: [...profiles.values()].map(p => ({
            ...own(p),
            seenMs: p.seenMs,
            projects: [...p.projects]
              .filter(id => projects.has(id))
              .map(id => {
                const { name, displayPath } = summaryOf(projects.get(id));
                return { id, name, displayPath };
              }),
            scratches: p.scratches.size,
          })),
        };
      },
      'profile.choose': ({ profile: asked }, { conn }) => {
        const mine = of(conn);
        if (mine) {
          if (asked === mine.id) return own(mine);
          throw error('profile-chosen', 'this page has a browser profile already; nothing changed', {
            profile: mine.id,
          });
        }
        if (stateOf(conn) !== 'choose') notChosen('no-install');
        const { install } = conns.get(conn);
        if (asked !== undefined && !profiles.has(asked)) throw error('not-found', 'no such browser profile');
        const next =
          asked === undefined ? make({ name: defaultName(install), projects: [], scratches: [] }) : profiles.get(asked);
        installs.set(install, next.id);
        conns.set(conn, { install, is: next.id });
        queueMicrotask(() => {
          changed();
          listChanged(conn);
        });
        return own(next);
      },
      'profile.setName': ({ name }, { conn }) => {
        const mine = mustBeOne(conn);
        if (wrongName(name)) throw error('invalid-params', "a profile's name is not one it keeps", { field: 'name' });
        Object.assign(mine, { name, named: true, namedMs: now() });
        queueMicrotask(changed);
        return own(mine);
      },
      'profile.addProject': ({ project: id }, { conn }) => {
        const mine = mustBeOne(conn);
        const found = projects.get(id);
        if (!found) throw error('not-found', 'no such project');
        mine.projects.add(id);
        queueMicrotask(() => listChanged(conn));
        const { class: cls, via } = summaryOf(found);
        return { id, class: cls, via };
      },
    },
  };
};
