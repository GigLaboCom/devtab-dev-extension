// The scripted companion's update (the companion's update specification §5.4): what ./companion.mjs answers with
// `update` — `update.status`, `update.check` and `update.restart` as the companion's contract has them
// (extension/src/projects/api/companion-api-v1/methods/update.*.schema.json and vectors/update.*.json), and the events
// `update.changed` and `companion.restarting`. Nothing is downloaded: a version is "found" by a check when `offers`
// names it, and is then ready at once.
//
//   updateMethods({ error, now, running, start, changed, restarting }) → { methods, status, state }
//
// `start` sets the state at the start (`mode`, `state`, `version`, `waitsFor`, `never`, `unavailable`, `takenBack`, …);
// `offers` is the version the sources serve (none: nothing newer). As the companion does: the pages' checks are at
// most one per five minutes (`rate-limited {retryAfterMs}`); a restart needs a ready version, an installation that
// installs itself and a version no page asked for, and is held by sessions running programs, a git operation or a
// waiting confirmation unless `endBusySessions` (`update-unavailable {reason, waitsFor?}`); an unknown parameter is
// `invalid-params`. `changed(status)` hears each change as `update.changed` says it; `restarting(version)` the restart.

/** The methods a companion that tells the page of its update announces. */
export const UPDATE_METHODS = ['update.status', 'update.check', 'update.restart'];
/** Its events. */
export const UPDATE_EVENTS = ['companion.restarting', 'update.changed'];

const CHECK_INTERVAL_MS = 5 * 60 * 1000;

export const updateMethods = ({
  error,
  now = Date.now,
  running = '0.1.1',
  start = {},
  changed = () => undefined,
  restarting = () => undefined,
}) => {
  const { offers = null, ...initial } = start;
  const state = {
    running,
    mode: 'auto',
    modeFrom: 'default',
    channel: 'stable',
    channelFrom: 'default',
    source: 'auto',
    sourceFrom: 'default',
    takenBack: [],
    ...initial,
  };
  let checkedAt = null;
  let asked = null;
  const status = () => {
    const out = { ...state, restartable: state.state === 'ready' && !state.never && asked !== state.version };
    for (const key of Object.keys(out)) if (out[key] === undefined || out[key] === null) delete out[key];
    return out;
  };
  const only = (params, allowed) => {
    const extra = Object.keys(params ?? {}).find(k => !allowed.includes(k));
    if (extra) throw error('invalid-params', 'the parameters do not match the method’s schema', { field: extra });
  };
  const busy = w => !!w && (w.sessions > 0 || w.git > 0 || w.confirmation);
  const unavailable = (reason, message, data = {}) => error('update-unavailable', message, { reason, ...data });
  return {
    state,
    status,
    methods: {
      'update.status': params => (only(params, []), status()),
      'update.check': params => {
        only(params, []);
        if (checkedAt !== null && now() - checkedAt < CHECK_INTERVAL_MS)
          throw error('rate-limited', 'a page asked for a check a moment ago; ask again later', {
            retryAfterMs: CHECK_INTERVAL_MS - (now() - checkedAt),
          });
        checkedAt = now();
        state.checkedMs = checkedAt;
        state.checkedSource = 'service';
        if (offers && offers !== state.version && !state.never) {
          state.version = offers;
          state.versionSource = 'service';
          state.state = 'ready';
        }
        changed(status());
        return state.version
          ? { running, verdict: 'newer', version: state.version, source: 'service', asked: [{ source: 'service' }] }
          : { running, verdict: 'nothing-newer', source: 'service', asked: [{ source: 'service' }] };
      },
      'update.restart': params => {
        only(params, ['endBusySessions']);
        if (state.state !== 'ready' || !state.version)
          throw unavailable('not-ready', 'no newer version is downloaded, unpacked and checked yet');
        if (state.never) throw unavailable('never', 'this installation does not install updates itself');
        if (asked === state.version) throw unavailable('again', 'a page already asked to restart into this version');
        if (busy(state.waitsFor) && params?.endBusySessions !== true)
          throw unavailable('busy', 'the companion waits for terminal sessions; ask the person', {
            waitsFor: { ...state.waitsFor },
          });
        asked = state.version;
        state.state = 'installing';
        restarting(state.version);
        return { version: state.version };
      },
    },
  };
};
