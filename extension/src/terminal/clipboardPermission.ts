/**
 * Seam `ClipboardPermission` — the permission to read the clipboard that the terminal menu's Paste needs: its state, a
 * question asked when the person chooses what needs it, and the way back after a «No» (D79: asked at the moment of the
 * choice, a refusal never a dead end).
 *
 * The seam is step 15's (the terminal's clipboard); this file stands in for it, with the interface that step names, so
 * Settings → Terminal (step 17) is built and checked before the two meet. Where both exist, step 15's file is the one.
 *
 * Chrome has no `navigator.permissions.request`: only a read asks. So `ask()` reads once inside the person's gesture,
 * while the state is `prompt`, and drops what it read unread; a decided state is never touched. The state is
 * `navigator.permissions.query({name: 'clipboard-read'})`, whose `change` comes without a reload. The way back is
 * Chrome's site settings of this extension (its Clipboard row → Allow).
 */

export type ReadPermission = 'granted' | 'prompt' | 'denied' | 'unknown';

export interface ClipboardPermission {
  state(): Promise<ReadPermission>;
  /** Calls `onState` now and on every change (PermissionStatus `change`, no reload). Returns the unsubscribe. */
  watch(onState: (state: ReadPermission) => void): () => void;
  /** Inside the person's gesture: when the state is `prompt`, a trial read whose result is dropped unread. The state after. */
  ask(): Promise<ReadPermission>;
  /** Where the person gives it back: Chrome's site settings of this extension. */
  settingsAddress(): string;
  /** Opens that address in a new tab if Chrome allows it (chrome.tabs.create); false — the page shows it to copy. */
  openSettings(): Promise<boolean>;
}

const READ = { name: 'clipboard-read' } as unknown as PermissionDescriptor;

const stateOf = (value: string): ReadPermission =>
  value === 'granted' || value === 'prompt' || value === 'denied' ? value : 'unknown';

const query = async (): Promise<PermissionStatus | null> => {
  try {
    return (await globalThis.navigator?.permissions?.query(READ)) ?? null;
  } catch {
    return null;
  }
};

const state = async (): Promise<ReadPermission> => {
  const status = await query();
  return status ? stateOf(status.state) : 'unknown';
};

const settingsAddress = (): string =>
  `chrome://settings/content/siteDetails?site=${encodeURIComponent(location.origin)}`;

/** The default: the page's `navigator.permissions`, `navigator.clipboard` and `chrome.tabs`. */
export const chromeClipboardPermission: ClipboardPermission = {
  state,
  watch(onState) {
    let stopped = false;
    let undo = (): void => undefined;
    void query().then(status => {
      if (stopped) return;
      if (!status) return onState('unknown');
      const changed = (): void => onState(stateOf(status.state));
      status.addEventListener('change', changed);
      undo = () => status.removeEventListener('change', changed);
      changed();
    });
    return () => {
      stopped = true;
      undo();
    };
  },
  async ask() {
    const before = await state();
    if (before !== 'prompt') return before;
    try {
      // The read is the question: Chrome asks now, and what it gives is never looked at.
      await navigator.clipboard.readText();
    } catch {
      // Refused, or closed without an answer: the state says which.
    }
    return state();
  },
  settingsAddress,
  async openSettings() {
    if (!globalThis.chrome?.tabs?.create) return false;
    try {
      await chrome.tabs.create({ url: settingsAddress() });
      return true;
    } catch {
      return false;
    }
  },
};
