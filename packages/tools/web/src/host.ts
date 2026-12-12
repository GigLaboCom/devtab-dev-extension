/**
 * The host of a tool on a web page (D14: whatever depends on the host is a member of ToolHost). What the site gives a
 * tool, member by member, against the extension's:
 *
 *   history            the page's memory: the tool records as it always does, nothing outlives the page and nothing
 *                      is stored on the visitor's computer (the extension keeps it in IndexedDB, Pro, D17)
 *   settings           the page's memory too: the tool opens with its defaults on every visit (the extension keeps
 *                      the saved parameters, D21)
 *   navigation         none (`noNavigation`): there is no Compare page or other tool to send the person to here; a
 *                      tool that offers one says it cannot go
 *   automaticCopying   false: a tool copies only from its Copy buttons — nothing reaches the clipboard unasked
 *   locale             the page's language, fixed for the page's life (`fixedLocale`, D55): a page is one language
 */
import { fixedLocale, memoryHost } from '@workspace/tools-host';
import type { ToolHost, ToolSettingsStore } from '@workspace/tools-host';

export const webHost = (locale: string): ToolHost & { settings: ToolSettingsStore } => ({
  ...memoryHost(),
  automaticCopying: false,
  locale: fixedLocale(locale),
});
