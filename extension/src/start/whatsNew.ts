/**
 * «Updated to {version} — what's new», one quiet line on the start page after an update, with its ×: the service
 * worker marks the version when Chrome says the extension was updated (`runtime.onInstalled`, reason `update`; never
 * after the first installation — src/background/productLinks.ts), the start page shows the line while the mark names
 * the version that runs, and the × or the link takes the mark off — so it is shown for one version, until the person is
 * done with it. A build without the link to what is new (src/shared/productLinks.ts) marks nothing and shows nothing.
 *
 * Kept in chrome.storage.local under `whatsNew`: `{ version }`, nothing else. A mark of another version (an update
 * whose line was never closed, then another update) is not shown and goes.
 */

/** The key in chrome.storage.local. */
export const WHATS_NEW_KEY = 'whatsNew';

/** What the line needs of chrome.storage.local. */
export interface WhatsNewArea {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
}

/** The mark of an update to `version` (the service worker, on `onInstalled` with reason `update`). */
export const markUpdate = (area: WhatsNewArea, version: string): Promise<void> =>
  area.set({ [WHATS_NEW_KEY]: { version } });

/** Whether the line is due: the mark names `version`, the one that runs. A mark of another version is taken off. */
export const whatsNewDue = async (area: WhatsNewArea, version: string): Promise<boolean> => {
  const mark = (await area.get(WHATS_NEW_KEY))[WHATS_NEW_KEY] as { version?: unknown } | undefined;
  if (mark === undefined) return false;
  if (mark?.version === version) return true;
  await area.remove(WHATS_NEW_KEY);
  return false;
};

/** The person closed the line, or followed its link: the mark goes. */
export const closeWhatsNew = (area: WhatsNewArea): Promise<void> => area.remove(WHATS_NEW_KEY);
