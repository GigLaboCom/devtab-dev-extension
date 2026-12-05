/**
 * Seam `ClipboardPermission` — the permission to read the clipboard that the menu's Paste needs (and the right button's
 * paste in `copy-on-select`): its state, a question asked when the person chooses what needs it, and the way back after
 * a «No» (docs/replaceable-behaviors.md; D79: asked at the moment of the choice, a refusal never a dead end).
 *
 * Chrome has no `navigator.permissions.request`: only a read asks (probe 5). So `ask()` reads once inside the person's
 * gesture, while the state is `prompt`, and drops what it read unread; a decided state is never touched. The state is
 * `navigator.permissions.query({name: 'clipboard-read'})`, whose `change` comes without a reload. The way back is
 * Chrome's site settings of this extension (its Clipboard row → Allow); whether a page of the extension may open that
 * address in a tab is what `openSettings` finds out — where it may not, the page shows the address to copy.
 *
 * The default, `chromeClipboardPermission`, reads the page's globals at each call; `clipboardPermissionOf` takes them
 * (the tests' stand-ins).
 */
import { navigatorClipboardReader } from './clipboardReader';
import type { ClipboardReader } from './clipboardReader';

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

/** What the default reads. */
export interface PermissionDeps {
  permissions(): Pick<Permissions, 'query'> | undefined;
  reader: ClipboardReader;
  /** The page's origin, `chrome-extension://<id>`. */
  origin(): string;
  /** `chrome.tabs.create`, where the page has it. */
  openTab?: (url: string) => Promise<unknown>;
}

const READ = { name: 'clipboard-read' } as unknown as PermissionDescriptor;

const stateOf = (value: string): ReadPermission =>
  value === 'granted' || value === 'prompt' || value === 'denied' ? value : 'unknown';

export const clipboardPermissionOf = (deps: PermissionDeps): ClipboardPermission => {
  const query = async (): Promise<PermissionStatus | null> => {
    try {
      return (await deps.permissions()?.query(READ)) ?? null;
    } catch {
      return null;
    }
  };
  const state = async (): Promise<ReadPermission> => {
    const status = await query();
    return status ? stateOf(status.state) : 'unknown';
  };
  const settingsAddress = (): string =>
    `chrome://settings/content/siteDetails?site=${encodeURIComponent(deps.origin())}`;
  return {
    state,
    watch(onState) {
      let stopped = false;
      let undo = (): void => undefined;
      void query().then(status => {
        if (stopped) return;
        if (!status) {
          onState('unknown');
          return;
        }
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
        await deps.reader.readText();
      } catch {
        // Refused or closed without an answer: the state says which.
      }
      return state();
    },
    settingsAddress,
    async openSettings() {
      if (!deps.openTab) return false;
      try {
        await deps.openTab(settingsAddress());
        return true;
      } catch {
        return false;
      }
    },
  };
};

/** The default: the page's `navigator.permissions`, `navigator.clipboard` and `chrome.tabs`. */
export const chromeClipboardPermission: ClipboardPermission = clipboardPermissionOf({
  permissions: () => globalThis.navigator?.permissions,
  reader: navigatorClipboardReader,
  origin: () => location.origin,
  openTab: url => {
    if (!globalThis.chrome?.tabs?.create) return Promise.reject(new Error('no chrome.tabs here'));
    return chrome.tabs.create({ url });
  },
});
