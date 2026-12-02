/**
 * The service worker's register of our tabs (./registry.ts, D63), fed by Chrome's events — none needs a permission:
 * a page's port (`TAB_PORT`) with its tab and window, `tabs.onActivated`, `tabs.onAttached` and
 * `windows.onFocusChanged`. At the worker's first run, so a port or an event that woke it reaches its listener.
 */
import { createTabRegistry } from './registry';
import { TAB_PORT } from '@src/shared/tabWire';
import type { TabRegistry } from './registry';
import type { TabPort } from '@src/shared/tabWire';

export interface TabsWorkerApi {
  runtime: Pick<typeof chrome.runtime, 'onConnect'>;
  tabs: Pick<typeof chrome.tabs, 'onActivated' | 'onAttached'>;
  windows: Pick<typeof chrome.windows, 'onFocusChanged'>;
}

export const startTabRegistry = (api: TabsWorkerApi): TabRegistry => {
  const registry = createTabRegistry();
  api.runtime.onConnect.addListener(port => {
    if (port.name === TAB_PORT) registry.attach(port as unknown as TabPort);
  });
  api.tabs.onActivated.addListener(({ tabId, windowId }) => registry.activated(tabId, windowId));
  api.tabs.onAttached.addListener((tabId, { newWindowId }) => registry.moved(tabId, newWindowId));
  api.windows.onFocusChanged.addListener(windowId => registry.focused(windowId));
  return registry;
};
