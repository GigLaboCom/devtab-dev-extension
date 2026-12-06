/**
 * A system notification from Chrome (step 25, §5.9): Web Notifications from the terminal page, with the permission the
 * extension's origin has (asked in Settings, inside the person's choice, seam `NotificationPermission`; the manifest
 * gets no `notifications`). Nothing is shown unless it is `granted`; one notification per session (`tag`), silent (the
 * sound is a channel of its own); a click brings the terminal's Chrome tab to the front, selects the pane and closes
 * it. The pane seen, its notification goes.
 */
import type { AttentionChannel } from './types';

/** What the channel needs of Web Notifications. */
export interface NotificationApi {
  readonly permission: NotificationPermission;
  new (title: string, options: NotificationOptions): Pick<Notification, 'close' | 'onclick'>;
}

export const chromeChannel = (
  api: NotificationApi | undefined,
  reveal: (pane: number) => void,
  warn: (what: string, error: unknown) => void,
): AttentionChannel => {
  const shown = new Map<number, Pick<Notification, 'close' | 'onclick'>>();
  const close = (pane: number): void => {
    shown.get(pane)?.close();
    shown.delete(pane);
  };
  return {
    tell(notice) {
      if (!api || api.permission !== 'granted') return;
      close(notice.pane);
      try {
        const notification = new api(notice.system.title, {
          body: notice.system.body,
          tag: `devtab-terminal-${notice.session ?? `pane-${notice.pane}`}`,
          silent: true,
        });
        notification.onclick = () => {
          reveal(notice.pane);
          notification.close();
          if (shown.get(notice.pane) === notification) shown.delete(notice.pane);
        };
        shown.set(notice.pane, notification);
      } catch (error) {
        warn('show a system notification', error);
      }
    },
    seen: close,
    dispose() {
      for (const pane of [...shown.keys()]) close(pane);
    },
  };
};
