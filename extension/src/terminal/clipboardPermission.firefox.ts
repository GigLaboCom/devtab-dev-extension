/**
 * Reading the clipboard in Firefox (./clipboardPermission.ts, extension/build/firefox.ts): there is no permission to
 * hold. Each read from the menu shows Firefox's own small «Paste» button at the pointer, and the text comes when the
 * person presses it; `navigator.permissions` knows no `clipboard-read`. So the state is `unknown` — the menu's Paste
 * just reads — nothing is asked ahead, and there is no setting to send the person to.
 */
import type { ClipboardPermission } from './clipboardPermission';

export { clipboardPermissionOf } from './clipboardPermission';
export type { ClipboardPermission, PermissionDeps, ReadPermission } from './clipboardPermission';

export const chromeClipboardPermission: ClipboardPermission = {
  state: () => Promise.resolve('unknown'),
  watch(onState) {
    onState('unknown');
    return () => undefined;
  },
  ask: () => Promise.resolve('unknown'),
  settingsAddress: () => 'about:preferences#permissionsData',
  openSettings: () => Promise.resolve(false),
};
