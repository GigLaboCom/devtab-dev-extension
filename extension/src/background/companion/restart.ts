/**
 * The extension started again for the companion's port (companion-grant-connect), as Bitwarden does after its
 * `nativeMessaging` grant (clients, apps/browser/src/background/runtime.background.ts, `reloadExtension`).
 *
 * Chrome binds an API object once per context: the members a context may not use are deleted when it first touches
 * `chrome.runtime`, and a grant later adds new namespaces but never a member to an object already made (Chromium,
 * extensions/renderer/bindings/api_binding.cc `CreateInstance`; native_extension_bindings_system.cc `GetAPIHelper`
 * caches the object, and the TODO in `UpdateBindingsForContext` says existing ones are not revisited). So the worker
 * that was running when the person allowed `nativeMessaging` keeps a `chrome.runtime` without `connectNative` until it
 * starts again — measured in Chrome for Testing 159.0.8154.6 with the build and a grant from the click, and in Chrome
 * 159.0.8154.110 with a warning-free permission: the same worker and the pages open before the grant stay without it;
 * a page opened after it, the worker stopped and started again, and the worker after `chrome.runtime.reload()` have it.
 * An extension cannot stop its own worker, and events of our tabs keep it from going idle; so it reloads the extension.
 *
 * `restart()` (the connection's `reload`, ./index.ts): after a short pause, in which the pages say what happens, the
 * pages of ours are written down — their address, window, place and pinning, the one the person used last, and on the
 * page with the companion's onboarding open the flag that opens it again (`ONBOARDING_FLAG`) — then
 * `chrome.runtime.reload()`. Chrome closes a tab of ours then (the last tab of a window stays, showing something else)
 * and a New Tab page of ours shows Chrome's own; `reopen()`, at the next start, sends each tab that is still there back
 * to its address and opens the others where they were, the used one in front.
 *
 * Never in a loop: a start after which the port's function is still missing (Chrome holds the permission) is written in
 * chrome.storage.session — gone when Chrome restarts — and `restart()` then answers false: the page says to restart
 * Chrome. A record of a restart that is not reopened within `REOPEN_WITHIN_MS` is dropped.
 */
import { APP_PAGE, ONBOARDING_FLAG } from '@src/shared/pages';
import { isTabOnboarding } from '@src/shared/tabWire';
import type { TabRegistry } from '../tabs/registry';

/** The tabs to open again after the restart (chrome.storage.local, removed by the next start). */
export const RESTART_KEY = 'companion.restart';
/** A restart after which the port's function was still missing, this browser session (chrome.storage.session). */
export const RESTART_FAILED_KEY = 'companion.restartFailed';
/** How long the pages say «restarts to connect» before the extension restarts. */
export const RESTART_PAUSE_MS = 1_200;
/** A restart's record older than this is not reopened any more (the restart never came back to it). */
export const REOPEN_WITHIN_MS = 60_000;

/** One tab of ours as written before the restart. */
export interface RestartTab {
  /** The tab's id before the restart: a tab Chrome kept is sent back to its address. */
  tabId: number;
  url: string;
  windowId: number;
  index: number;
  pinned: boolean;
}

export interface RestartRecord {
  at: number;
  tabs: RestartTab[];
  /** The tab the person used last (its id before the restart); null: none known. */
  focus: number | null;
}

interface StorageAreaLike {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
}

/** What Chrome's tabs say without the `tabs` permission: the address of a tab of ours only. */
interface TabLike {
  id?: number;
  url?: string;
  windowId: number;
  index: number;
  pinned: boolean;
  active: boolean;
}

export interface ExtensionRestartDeps {
  runtime: { reload(): void; getURL(path: string): string };
  tabs: {
    query(info: Record<string, never>): Promise<TabLike[]>;
    create(properties: {
      url: string;
      windowId?: number;
      index?: number;
      pinned?: boolean;
      active?: boolean;
    }): Promise<{ id?: number; windowId: number }>;
    update(tabId: number, properties: { url?: string; active?: boolean }): Promise<unknown>;
  };
  windows: {
    create(properties: { url: string; focused?: boolean }): Promise<{ id?: number; tabs?: { id?: number }[] }>;
    update(windowId: number, properties: { focused: boolean }): Promise<unknown>;
  };
  local: StorageAreaLike;
  /** Absent (no session area): a restart that did not help is remembered until the worker sleeps. */
  session?: StorageAreaLike;
  /** The register of our tabs: the New Tab pages of ours (their address Chrome does not give), the onboarding's tab. */
  registry?: Pick<TabRegistry, 'tabs' | 'lastActive'>;
  /** Whether this worker can open the port (`connectNative` is here). */
  usable(): boolean;
  /** Whether Chrome holds `nativeMessaging`. */
  held(): Promise<boolean>;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  pauseMs?: number;
  warn?: (what: string, error: unknown) => void;
}

export interface ExtensionRestart {
  /** Restarts the extension for the port; false when it will not (it did, and that did not help). */
  restart(): Promise<boolean>;
  /** At the worker's start: opens again the tabs a restart wrote down, and notes a restart that did not help. */
  reopen(): Promise<void>;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

/** `url` with the onboarding's flag set to `purpose`, after the query it has (kept as written), before the hash. */
export const withOnboarding = (url: string, purpose: string): string => {
  const at = url.indexOf('#');
  const head = at < 0 ? url : url.slice(0, at);
  const hash = at < 0 ? '' : url.slice(at);
  return `${head}${head.includes('?') ? '&' : '?'}${ONBOARDING_FLAG}=${encodeURIComponent(purpose)}${hash}`;
};

const readRecord = (raw: unknown, origin: string): RestartRecord | null => {
  if (!isObject(raw) || !Number.isFinite(raw.at) || !Array.isArray(raw.tabs)) return null;
  const tabs: RestartTab[] = [];
  for (const tab of raw.tabs) {
    if (!isObject(tab) || !isId(tab.tabId) || !isId(tab.windowId) || !isId(tab.index)) continue;
    if (typeof tab.url !== 'string' || !tab.url.startsWith(origin) || tab.url.length > 4_096) continue;
    tabs.push({
      tabId: tab.tabId,
      url: tab.url,
      windowId: tab.windowId,
      index: tab.index,
      pinned: tab.pinned === true,
    });
  }
  return { at: raw.at as number, tabs, focus: isId(raw.focus) ? raw.focus : null };
};

export const createExtensionRestart = (deps: ExtensionRestartDeps): ExtensionRestart => {
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const pauseMs = deps.pauseMs ?? RESTART_PAUSE_MS;
  const warn = deps.warn ?? (() => undefined);
  const origin = deps.runtime.getURL('');
  let failedHere = false;
  let reopened: Promise<void> | null = null;

  const failedBefore = async (): Promise<boolean> => {
    if (failedHere) return true;
    try {
      return Number.isFinite((await deps.session?.get(RESTART_FAILED_KEY))?.[RESTART_FAILED_KEY]);
    } catch {
      return false;
    }
  };

  /** The pages of ours now: those Chrome gives the address of, and the New Tab pages of ours the register knows. */
  const ours = async (): Promise<RestartRecord> => {
    const known = new Map((deps.registry?.tabs() ?? []).map(tab => [tab.tabId, tab]));
    const app = deps.runtime.getURL(APP_PAGE);
    const tabs: RestartTab[] = [];
    let active: number | null = null;
    for (const tab of await deps.tabs.query({})) {
      if (!isId(tab.id)) continue;
      const mine = known.get(tab.id);
      const url = tab.url?.startsWith(origin) ? tab.url : mine ? `${app}${mine.hash}` : null;
      if (!url) continue;
      const onboarding = mine?.onboarding;
      tabs.push({
        tabId: tab.id,
        url: isTabOnboarding(onboarding) ? withOnboarding(url, onboarding) : url,
        windowId: tab.windowId,
        index: tab.index,
        pinned: tab.pinned,
      });
      if (tab.active && active === null) active = tab.id;
    }
    const last = deps.registry?.lastActive()?.tabId ?? null;
    const focus = last !== null && tabs.some(t => t.tabId === last) ? last : active;
    return { at: now(), tabs, focus };
  };

  const reopenTabs = async (record: RestartRecord): Promise<void> => {
    const windows = new Map<number, number>();
    let front: { tabId: number; windowId: number } | null = null;
    const ordered = [...record.tabs].sort((a, b) => a.windowId - b.windowId || a.index - b.index);
    for (const tab of ordered) {
      let placed: { tabId: number; windowId: number } | null = null;
      try {
        // Still there (a New Tab page of ours, the last tab of a window): back to its address.
        await deps.tabs.update(tab.tabId, { url: tab.url });
        placed = { tabId: tab.tabId, windowId: windows.get(tab.windowId) ?? tab.windowId };
      } catch {
        const windowId = windows.get(tab.windowId) ?? tab.windowId;
        try {
          const made = await deps.tabs.create({
            url: tab.url,
            windowId,
            index: tab.index,
            pinned: tab.pinned,
            active: false,
          });
          if (isId(made.id)) placed = { tabId: made.id, windowId: made.windowId };
        } catch {
          try {
            // Its window is gone: a new one, where the others of that window go too.
            const made = await deps.windows.create({ url: tab.url, focused: false });
            if (isId(made.id)) windows.set(tab.windowId, made.id);
            const first = made.tabs?.[0]?.id;
            if (isId(made.id) && isId(first)) placed = { tabId: first, windowId: made.id };
          } catch (e) {
            warn('open a page again after the restart', e);
          }
        }
      }
      if (placed && tab.tabId === record.focus) front = placed;
    }
    if (!front) return;
    try {
      await deps.tabs.update(front.tabId, { active: true });
      await deps.windows.update(front.windowId, { focused: true });
    } catch {
      // asked; the system may not hand the focus over
    }
  };

  const reopen = (): Promise<void> =>
    (reopened ??= (async () => {
      let raw: unknown;
      try {
        raw = (await deps.local.get(RESTART_KEY))[RESTART_KEY];
      } catch {
        return;
      }
      if (raw === undefined) return;
      await deps.local.remove(RESTART_KEY).catch(e => warn('forget the restart', e));
      const record = readRecord(raw, origin);
      if (!record || now() - record.at > REOPEN_WITHIN_MS || record.at > now()) return;
      if (!deps.usable() && (await deps.held().catch(() => false))) {
        // Started again, and still no port's function: no second restart until Chrome restarts.
        failedHere = true;
        await deps.session?.set({ [RESTART_FAILED_KEY]: now() }).catch(e => warn('note the restart', e));
      }
      await reopenTabs(record);
    })());

  return {
    reopen,
    async restart() {
      await reopen();
      if (await failedBefore()) return false;
      await sleep(pauseMs);
      let record: RestartRecord;
      try {
        record = await ours();
        await deps.local.set({ [RESTART_KEY]: record });
      } catch (e) {
        warn('write the pages down before the restart', e);
        return false;
      }
      deps.runtime.reload();
      return true;
    },
  };
};
