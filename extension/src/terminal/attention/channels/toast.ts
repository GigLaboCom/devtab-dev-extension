/**
 * The notification over the extension's pages (step 25, §5.8), from the terminal page's side: drawn in the page itself
 * while the person sees the section (the section shown, the page seen, the window focused — another tab of the
 * workspace selected), else sent on the BroadcastChannel for the extension's page that is seen and focused
 * (src/shared/attentionToastsListen.ts). One place per pane (`<page>:<pane>`). The pane seen, its notification goes
 * everywhere (`seen`). «Go to terminal» on the page's own selects the pane; on another page's, that page brings this
 * Chrome tab to the front and says `reveal`, and this page selects the pane.
 */
import { isAttentionBroadcast } from '../../../shared/attentionWire';
import type { Toasts } from '../../../shared/attentionToasts';
import type { AttentionBroadcast, ToastNotice } from '../../../shared/attentionWire';
import type { AttentionChannel } from './types';

/** The BroadcastChannel as the page uses it. */
export type AttentionBroadcastChannel = Pick<
  BroadcastChannel,
  'postMessage' | 'close' | 'addEventListener' | 'removeEventListener'
>;

export interface ToastChannelDeps {
  /** Whether the page draws it itself now (the person sees the section). */
  here(): boolean;
  /** The page's own drawer (made at its first notice); `go` is its «Go to terminal». */
  toasts(go: (notice: ToastNotice) => void): Toasts;
  channel: AttentionBroadcastChannel;
  /** This page's id among the terminal pages (the notices' ids start with it). */
  page: string;
  /** This page's Chrome tab, once known. */
  tab(): { tabId: number; windowId: number } | null;
  /** Select the pane (a «Go to terminal»). */
  reveal(pane: number): void;
}

export const toastChannel = (deps: ToastChannelDeps): AttentionChannel => {
  const prefix = `${deps.page}:`;
  const idOf = (pane: number): string => `${prefix}${pane}`;
  const paneOf = (id: string): number | null => {
    if (!id.startsWith(prefix)) return null;
    const pane = Number(id.slice(prefix.length));
    return Number.isInteger(pane) ? pane : null;
  };
  let drawn: Toasts | null = null;
  const post = (message: AttentionBroadcast): void => deps.channel.postMessage(message);

  const onMessage = (event: MessageEvent): void => {
    const data: unknown = event.data;
    if (!isAttentionBroadcast(data) || data.type !== 'reveal') return;
    const pane = paneOf(data.id);
    if (pane !== null) deps.reveal(pane);
  };
  deps.channel.addEventListener('message', onMessage);

  return {
    tell(notice) {
      const tab = deps.tab();
      const toast: ToastNotice = {
        id: idOf(notice.pane),
        kind: notice.event.kind,
        title: notice.page.title,
        body: notice.page.body,
        tabId: tab?.tabId ?? null,
        windowId: tab?.windowId ?? null,
      };
      if (deps.here()) {
        drawn ??= deps.toasts(shown => {
          const pane = paneOf(shown.id);
          if (pane !== null) deps.reveal(pane);
        });
        drawn.show(toast);
        // Another page may still show this pane's earlier one.
        post({ type: 'seen', id: toast.id });
      } else {
        drawn?.hide(toast.id);
        post({ type: 'show', notice: toast });
      }
    },
    seen(pane) {
      drawn?.hide(idOf(pane));
      post({ type: 'seen', id: idOf(pane) });
    },
    dispose() {
      deps.channel.removeEventListener('message', onMessage);
      drawn?.dispose();
      deps.channel.close();
    },
  };
};
