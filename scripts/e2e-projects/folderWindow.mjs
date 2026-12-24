// «Choose a folder…» of the scripted companion (./companion.mjs, its option `folderWindow`): `project.chooseFolder` answers
// at once with a request's number, `project.folderChosen` says to the connection that asked how the window ended, and
// `companion.state.folderWindow` with `companion.folderWindow` say whether it can be shown. The person is the test: it
// ends the window (`choose`), and starts or closes the menu bar that shows it (`setAvailable`).
//
//   start  { available: false } — no menu bar at the start; anything else — the window can be shown
//          { closes, withinMs } — so many windows closed without a choice within that time, all pages together, and no
//          other is shown until the first of them is that long ago. The companion's own numbers may change: nothing on
//          the page counts on them

export const FOLDER_WINDOW_METHOD = 'project.chooseFolder';
export const FOLDER_WINDOW_EVENTS = ['companion.folderWindow', 'project.folderChosen'];

const CLOSES = 5;
const WITHIN_MS = 10 * 60_000;

/**
 * `add(ctx, folder)` adds a chosen folder as the companion does, for the connection that asked, and answers with `id`,
 * `class` and `via` — one its profile has already is answered the same, and `projects.changed` is not told; `tellAll`
 * sends an event to every connection.
 */
export const folderWindow = ({ error, now, start, add, send, tellAll }) => {
  let available = start?.available !== false;
  const closes = start?.closes ?? CLOSES;
  const withinMs = start?.withinMs ?? WITHIN_MS;
  let open = null;
  let count = 0;
  /** When windows were closed without a choice, oldest first. Closing one is no decline: requests stay on. */
  let closed = [];
  const event = (conn, data) => send(conn, { type: 'event', name: 'project.folderChosen', project: null, data });
  return {
    state: () => ({ available }),
    /** Whether a window is open now. */
    isOpen: () => open !== null,
    /** The menu bar started or closed. Closed, it takes its window with it. */
    setAvailable(next) {
      if (next === available) return;
      available = next;
      tellAll('companion.folderWindow', { available });
      if (!next && open) this.choose({ outcome: 'unavailable', reason: 'no-window', command: 'devtab add' });
    },
    /**
     * Ends the open window: { folder: <name> } — chosen and added; else the event's data as they are, without the
     * request ({ outcome: 'cancelled' }, { outcome: 'refused', reason }, …).
     */
    choose(end) {
      if (!open) return false;
      const { ctx, request } = open;
      open = null;
      if (end.outcome === 'cancelled') closed.push(now());
      event(
        ctx.conn,
        end.folder === undefined ? { request, ...end } : { request, outcome: 'added', ...add(ctx, end.folder) },
      );
      return true;
    },
    methods: {
      [FOLDER_WINDOW_METHOD]: (params, ctx) => {
        if (Object.keys(params ?? {}).length > 0)
          throw error('invalid-params', 'the parameters do not match the method’s schema', {
            field: Object.keys(params)[0],
          });
        if (!available)
          throw error('confirmation-unavailable', 'no window can be shown', {
            reason: 'no-window',
            command: 'devtab add',
          });
        if (open) throw error('confirmation-busy', 'a window is open already');
        closed = closed.filter(at => now() - at < withinMs);
        if (closed.length >= closes)
          throw error('rate-limited', 'the window was closed several times', {
            retryAfterMs: closed.at(-closes) + withinMs - now(),
          });
        const request = `w_${(++count)
          .toString(36)
          .padStart(10, 'a')
          .replace(/[0189]/g, 'b')}`;
        open = { ctx, request };
        return { request };
      },
    },
  };
};
