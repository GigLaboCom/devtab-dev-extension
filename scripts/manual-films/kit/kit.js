// What the drawn windows share. A window says what was done in it by `kit.tell(event)`; the take reads the events between
// two frames (windows.mjs) and does what they mean, for real.
/* global window -- a script of the drawn windows */
window.kit = {
  events: [],
  tell(event) {
    this.events.push(event);
  },
  /** What was done since it was last asked. */
  take() {
    return this.events.splice(0);
  },
};
