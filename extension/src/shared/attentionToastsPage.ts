/**
 * The main page's and the start page's side of the terminals' notifications (step 25, §5.8): listens on the
 * BroadcastChannel (./attentionToastsListen.ts) and, at the first notification to draw, loads the drawer and the
 * terminal's words (in the page's language). A chunk of its own, asked for after the first content is painted.
 */
import { listenForToasts } from './attentionToastsListen';
import { whenTextReady } from '../i18n/text';

export const listenOnPage = (): (() => void) =>
  listenForToasts({
    win: window,
    load: async () => {
      const [drawer, text] = await Promise.all([import('./attentionToasts'), import('../terminal/text')]);
      await whenTextReady();
      const T = text.TERMINAL_TEXT.attention;
      return { create: drawer.createToasts, words: () => ({ go: T.go, close: T.close, more: T.more }) };
    },
    front: async (tabId, windowId) => {
      await chrome.tabs.update(tabId, { active: true });
      await chrome.windows.update(windowId, { focused: true });
    },
  });
