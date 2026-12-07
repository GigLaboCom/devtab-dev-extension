/**
 * The extension's pages that draw a terminal's notification for it (step 25, §5.8): the main page in any section and
 * the start page listen on the BroadcastChannel `devtab-terminal-attention` (same origin, no permission); a terminal
 * page sends a notification there when its own Chrome tab is not seen (or its section is hidden), and the page that is
 * seen and whose window has the focus draws it — the drawer (./attentionToasts.ts) loaded at the first one, so the
 * start page stays light. A notification seen in the terminal goes (`seen`). «Go to terminal» brings the terminal's
 * Chrome tab to the front (`tabs.update`, `windows.update`, no permission) and tells the terminal page (`reveal`),
 * which selects the pane. When no page of ours is seen, nobody draws it: the marks, the count and, if chosen, a system
 * notification remain (Settings says so).
 */
import { ATTENTION_CHANNEL, isAttentionBroadcast } from './attentionWire';
import type { Toasts, ToastWords } from './attentionToasts';
import type { AttentionBroadcast, ToastNotice } from './attentionWire';

export interface ToastListenDeps {
  win: Window;
  /** The page's BroadcastChannel (the tests' fake). */
  channel?: () => Pick<BroadcastChannel, 'postMessage' | 'close' | 'addEventListener' | 'removeEventListener'>;
  /** Loads the drawer and the words (a chunk of their own). */
  load: () => Promise<{
    create(host: { doc: Document; words(): ToastWords; go(notice: ToastNotice): void }): Toasts;
    words(): ToastWords;
  }>;
  /** Brings a Chrome tab to the front. */
  front(tabId: number, windowId: number): Promise<void>;
  warn?: (what: string, error: unknown) => void;
}

/** Listens until the returned undo. */
export const listenForToasts = (deps: ToastListenDeps): (() => void) => {
  const warn = deps.warn ?? (() => undefined);
  const channel = (deps.channel ?? (() => new BroadcastChannel(ATTENTION_CHANNEL)))();
  const doc = deps.win.document;
  let toasts: Promise<Toasts> | null = null;
  let disposed = false;

  const drawer = (): Promise<Toasts> =>
    (toasts ??= deps.load().then(m =>
      m.create({
        doc,
        words: m.words,
        go: notice => {
          if (notice.tabId !== null && notice.windowId !== null)
            deps.front(notice.tabId, notice.windowId).catch(error => warn('bring the terminal to the front', error));
          channel.postMessage({ type: 'reveal', id: notice.id } satisfies AttentionBroadcast);
        },
      }),
    ));

  const seenHere = (): boolean => doc.visibilityState === 'visible' && doc.hasFocus();

  const onMessage = (event: MessageEvent): void => {
    const data: unknown = event.data;
    if (disposed || !isAttentionBroadcast(data)) return;
    if (data.type === 'show') {
      if (!seenHere()) return;
      drawer().then(
        drawn => drawn.show(data.notice),
        error => warn('draw a notification', error),
      );
    } else if (data.type === 'seen' && toasts) void toasts.then(drawn => drawn.hide(data.id));
  };
  channel.addEventListener('message', onMessage);
  return () => {
    disposed = true;
    channel.removeEventListener('message', onMessage);
    channel.close();
    void toasts?.then(drawn => drawn.dispose());
  };
};
