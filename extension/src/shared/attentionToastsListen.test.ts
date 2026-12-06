import { createToasts } from './attentionToasts';
import { listenForToasts } from './attentionToastsListen';
import { afterEach, describe, expect, it } from 'vitest';
import type { AttentionBroadcast, ToastNotice } from './attentionWire';

const NOTICE: ToastNotice = {
  id: 'p1:2',
  kind: 'waiting',
  title: 'api',
  body: 'A program in api is waiting for an answer.',
  tabId: 7,
  windowId: 3,
};
const words = () => ({ go: 'Go to terminal', close: 'Close notification', more: (n: number) => `+${n} more` });
const flush = async (turns = 5): Promise<void> => {
  for (let i = 0; i < turns; i++) await Promise.resolve();
};

const setup = ({ visible = true, focus = true }: { visible?: boolean; focus?: boolean } = {}) => {
  const posted: AttentionBroadcast[] = [];
  const listeners: Array<(event: MessageEvent) => void> = [];
  const fronted: Array<[number, number]> = [];
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => (visible ? 'visible' : 'hidden'),
  });
  document.hasFocus = () => focus;
  const stop = listenForToasts({
    win: window,
    channel: () =>
      ({
        postMessage: (m: AttentionBroadcast) => posted.push(m),
        close: () => undefined,
        addEventListener: (_: string, l: (event: MessageEvent) => void) => listeners.push(l),
        removeEventListener: () => undefined,
      }) as unknown as BroadcastChannel,
    load: () => Promise.resolve({ create: host => createToasts(host), words }),
    front: (tabId, windowId) => {
      fronted.push([tabId, windowId]);
      return Promise.resolve();
    },
  });
  const say = (data: AttentionBroadcast) => listeners.forEach(l => l({ data } as MessageEvent));
  return { posted, fronted, say, stop };
};

afterEach(() => document.body.replaceChildren());

describe('the pages that draw a terminal’s notification (toast_where, toast_go)', () => {
  it('a page seen with the focus draws it; «Go to terminal» brings the terminal’s tab forward and says reveal', async () => {
    const t = setup();
    t.say({ type: 'show', notice: NOTICE });
    await flush();
    const toast = document.querySelector<HTMLElement>('[data-attention-toast="p1:2"]')!;
    expect(toast.textContent).toContain('A program in api is waiting for an answer.');
    toast.querySelector<HTMLButtonElement>('.attention-toast-go')!.click();
    expect(t.fronted).toEqual([[7, 3]]);
    expect(t.posted).toEqual([{ type: 'reveal', id: 'p1:2' }]);
    t.stop();
  });

  it('a page without the focus, or hidden, draws nothing', async () => {
    for (const where of [{ focus: false }, { visible: false }]) {
      const t = setup(where);
      t.say({ type: 'show', notice: NOTICE });
      await flush();
      expect(document.querySelector('[data-attention-toast]')).toBeNull();
      t.stop();
    }
  });

  it('the pane seen in the terminal takes its notification away', async () => {
    const t = setup();
    t.say({ type: 'show', notice: NOTICE });
    await flush();
    t.say({ type: 'seen', id: 'p1:2' });
    await flush();
    expect(document.querySelector('[data-attention-toast]')).toBeNull();
    t.stop();
  });
});
