/**
 * The toolbar menu's first item while terminals need attention (step 25, §5.7): «Terminals waiting: {count}», the
 * count the service worker adds up from every terminal page (`ATTENTION_QUERY`, src/background/attentionBadge.ts);
 * choosing it brings forward the Chrome tab whose mark waits longest (`tabs.update`, `windows.update` — no permission),
 * or the Terminal section when no tab is named. No item at 0, or when the worker does not answer.
 *
 * Only relative imports of plain modules, as items.ts.
 */
import { POPUP_TEXT } from './text';
import { ATTENTION_QUERY, isAttentionAnswer } from '../shared/attentionWire';
import { openTarget } from '../toolbar/target';
import type { FromTab } from '../shared/pages';
import type { MenuApi, MenuItem } from './items';

/** What the item needs to ask the worker and bring a tab forward. */
export interface AttentionMenuApi {
  runtime: Pick<typeof chrome.runtime, 'sendMessage'>;
}

/** The item, or null when nothing waits. */
export const attentionItem = async (api: AttentionMenuApi): Promise<MenuItem | null> => {
  const answer: unknown = await api.runtime.sendMessage({ type: ATTENTION_QUERY });
  if (!isAttentionAnswer(answer) || answer.count === 0) return null;
  const { count, oldest } = answer;
  return {
    id: 'terminal-attention',
    get title() {
      return POPUP_TEXT.terminalsWaiting(count);
    },
    opens: { route: '#/terminal' },
    open: async (menu: MenuApi) => {
      if (oldest) {
        await menu.tabs.update(oldest.tabId, { active: true });
        await menu.windows.update(oldest.windowId, { focused: true });
        return;
      }
      const [current] = await menu.tabs.query({ active: true, currentWindow: true });
      await openTarget({ route: '#/terminal' }, menu, current as FromTab | undefined);
    },
  };
};
