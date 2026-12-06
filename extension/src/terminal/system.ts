/**
 * Which desktop system this browser runs on, for the words that name the system's own parts — its file manager is
 * Finder on a Mac, File Explorer on Windows and the file manager elsewhere (step 21). `navigator.userAgentData.platform`
 * where Chrome gives it (`macOS`, `Windows`, `Linux`, `Chrome OS`), otherwise `navigator.platform`.
 */
export type DesktopSystem = 'mac' | 'windows' | 'linux';

/** What is read of the navigator (a test gives its own). */
export interface SystemNavigator {
  userAgentData?: { platform?: string } | undefined;
  platform?: string;
  userAgent?: string;
}

export const desktopSystemOf = (
  nav: SystemNavigator = globalThis.navigator as unknown as SystemNavigator,
): DesktopSystem => {
  const platform = nav.userAgentData?.platform || nav.platform || nav.userAgent || '';
  if (/mac|iphone|ipad/i.test(platform)) return 'mac';
  if (/win/i.test(platform)) return 'windows';
  return 'linux';
};
