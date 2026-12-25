/**
 * How to install the companion, in Firefox while the companion does not know Firefox (./companionInstall.tsx,
 * extension/build/firefox.ts): there is nothing to install yet, so no command, no address and no link. The states'
 * sentences say it (src/i18n/firefoxNoCompanion).
 */
export { docsSite, storeExtensionId } from './companionInstall';
export type { CompanionInstallLinkProps } from './companionInstall';

export const companionInstallUrl = (): string | undefined => undefined;

export const companionInstallCommand = (): string | undefined => undefined;

export const CompanionInstallLink = (): null => null;
