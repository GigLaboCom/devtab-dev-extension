/**
 * The count on the toolbar button (step 25, §5.7): a light port to the service worker (`ATTENTION_PORT`,
 * src/background/attentionBadge.ts), opened with the first count and told each change. The worker going (it sleeps
 * when idle, or starts again) closes the port: while the page has something to count it connects again at once and
 * says its count, which wakes the worker; at 0 it waits for the next count.
 */
import { ATTENTION_PORT } from '../../../shared/attentionWire';
import type { AttentionCount } from '../../../shared/attentionWire';
import type { AttentionChannel } from './types';

export const badgeChannel = (
  runtime: Pick<typeof chrome.runtime, 'connect'>,
  warn: (what: string, error: unknown) => void,
): AttentionChannel => {
  let port: chrome.runtime.Port | null = null;
  let last: AttentionCount | null = null;
  let disposed = false;

  const open = (): chrome.runtime.Port => {
    const opened = runtime.connect({ name: ATTENTION_PORT });
    opened.onDisconnect.addListener(() => {
      if (port !== opened) return;
      port = null;
      if (!disposed && last && last.count > 0) send();
    });
    return opened;
  };

  const send = (): void => {
    if (!last || disposed) return;
    try {
      port ??= open();
      port.postMessage(last);
    } catch (error) {
      port = null;
      warn('tell the count to the toolbar button', error);
    }
  };

  return {
    count(count, since) {
      if (last?.count === count && last.since === since) return;
      if (!last && count === 0) return;
      last = { type: 'count', count, since };
      send();
    },
    dispose() {
      disposed = true;
      const open = port;
      port = null;
      open?.disconnect();
    },
  };
};
