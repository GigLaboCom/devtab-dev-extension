/**
 * The tools' language in this host (`ToolHost.locale`, @workspace/tools-host, D55): the page's — the one its seam
 * `LanguageSource` picked from the person's choice (Settings → General → Language) and the browser's languages
 * (src/i18n/boot.ts) — followed when this page changes it. ToolsPage puts this into every tool's host.
 */
import { getLocale, onLocaleChange } from '@src/i18n/text';
import type { ToolLocale } from '@workspace/tools-host';

export const pageLocale: ToolLocale = {
  get: getLocale,
  subscribe: listener => onLocaleChange(() => listener()),
};
