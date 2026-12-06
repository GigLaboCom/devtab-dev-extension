/**
 * The count of terminals that need attention on the toolbar button (step 25, §5.7): every terminal page of the profile
 * holds a port (`ATTENTION_PORT`, src/shared/attentionWire.ts) and says its count at each change; the worker adds them
 * up — `action.setBadgeText` (nothing at 0, «9+» above BADGE_TEXT_MAX), the default theme's primary colour from
 * @workspace/dna (read at build time, never a literal) behind it, and the button's title «DevTab.Dev — {count}
 * terminals need attention» in the extension's language (the manifest's own title again at 0). The badge is the whole
 * button's, never one tab's: the person is mostly elsewhere. A port that closes takes its page's count away; when the
 * worker starts, the button is cleared and the pages, whose ports closed with the worker before, connect again.
 *
 * The toolbar menu asks for the count and the Chrome tab whose mark waits longest (`ATTENTION_QUERY`). No permission
 * is needed for any of it, and the manifest is not changed.
 */
import { languageSource } from '@src/i18n';
import { browserLanguages, LANGUAGE_KEY, normalizeChoice } from '@src/i18n/choice';
import { fill } from '@src/i18n/text';
import { ATTENTION_PORT, ATTENTION_QUERY, badgeText, isAttentionCount } from '@src/shared/attentionWire';
import themes from '@workspace/dna/themes.index.json';
import type { LocaleCode } from '@src/i18n/languages';
import type { PluralForms } from '@src/i18n/text';
import type { AttentionAnswer } from '@src/shared/attentionWire';

/** The button's title in each language, by its catalogue's folder (`en`, `pt_BR`, …): a few words each. */
const TITLES: Readonly<Record<string, PluralForms>> = Object.fromEntries(
  Object.entries(
    import.meta.glob<{ buttonTitle: PluralForms }>('../i18n/locales/*/terminal.json', {
      import: 'attention',
      eager: true,
    }),
  ).map(([path, attention]) => [path.split('/').at(-2)!, attention.buttonTitle]),
);

/** The default theme's colours: its primary behind the count, its background for the figures. */
const DEFAULT_THEME = themes.find(theme => theme.id === 'default-light')!;
export const BADGE_COLOURS = { background: DEFAULT_THEME.primary, text: DEFAULT_THEME.background } as const;

export interface AttentionBadgeApi {
  runtime: Pick<typeof chrome.runtime, 'onConnect' | 'onMessage' | 'getManifest'>;
  action: Pick<typeof chrome.action, 'setBadgeText' | 'setBadgeBackgroundColor' | 'setBadgeTextColor' | 'setTitle'>;
  storage: { local: Pick<chrome.storage.StorageArea, 'get'> };
}

export interface AttentionBadge {
  /** The sum now and the tab waiting longest (for the tests; the menu asks through `ATTENTION_QUERY`). */
  answer(): AttentionAnswer;
}

interface PageCount {
  count: number;
  since: number | null;
  tabId: number | null;
  windowId: number | null;
}

/** The title in the language `code`: its catalogue's forms, else English's. */
export const buttonTitle = (code: LocaleCode, count: number): string =>
  fill(TITLES[code] ?? TITLES['en'] ?? { other: '{count}' }, { count }, code);

export const startAttentionBadge = (
  api: AttentionBadgeApi,
  warn: (what: string, error: unknown) => void,
): AttentionBadge => {
  const pages = new Map<chrome.runtime.Port, PageCount>();
  const manifestTitle = (): string => api.runtime.getManifest().action?.default_title ?? '';
  let shown = -1;
  let titling = 0;

  const answer = (): AttentionAnswer => {
    let count = 0;
    let oldest: PageCount | null = null;
    for (const page of pages.values()) {
      count += page.count;
      if (page.count > 0 && page.tabId !== null && page.windowId !== null)
        if (!oldest || (page.since ?? Infinity) < (oldest.since ?? Infinity)) oldest = page;
    }
    return { count, oldest: oldest ? { tabId: oldest.tabId!, windowId: oldest.windowId! } : null };
  };

  const title = async (count: number, turn: number): Promise<void> => {
    let text = manifestTitle();
    if (count > 0) {
      let stored: unknown;
      try {
        stored = (await api.storage.local.get(LANGUAGE_KEY))[LANGUAGE_KEY];
      } catch {
        // the browser's language
      }
      text = buttonTitle(languageSource.pick(normalizeChoice(stored), browserLanguages()), count);
    }
    // A later count's title wins over this one, still on its way.
    if (turn === titling) await api.action.setTitle({ title: text });
  };

  const show = (): void => {
    const { count } = answer();
    if (count === shown) return;
    shown = count;
    const turn = ++titling;
    Promise.all([api.action.setBadgeText({ text: badgeText(count) }), title(count, turn)]).catch(error =>
      warn('show the count of terminals', error),
    );
  };

  // The worker starts: what an earlier one showed is no one's now.
  Promise.all([
    api.action.setBadgeBackgroundColor({ color: BADGE_COLOURS.background }),
    api.action.setBadgeTextColor({ color: BADGE_COLOURS.text }),
  ]).catch(error => warn('colour the count of terminals', error));
  show();

  api.runtime.onConnect.addListener(port => {
    if (port.name !== ATTENTION_PORT) return;
    const tab = port.sender?.tab;
    pages.set(port, { count: 0, since: null, tabId: tab?.id ?? null, windowId: tab?.windowId ?? null });
    port.onMessage.addListener((message: unknown) => {
      const page = pages.get(port);
      if (!page || !isAttentionCount(message)) return;
      page.count = message.count;
      page.since = message.since;
      show();
    });
    port.onDisconnect.addListener(() => {
      pages.delete(port);
      show();
    });
  });

  api.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (typeof message !== 'object' || message === null || (message as { type?: unknown }).type !== ATTENTION_QUERY)
      return undefined;
    sendResponse(answer());
    return undefined;
  });

  return { answer };
};
