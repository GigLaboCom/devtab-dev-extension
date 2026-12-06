/**
 * The toolbar menu's first item while terminals need attention (step 25): asked of the service worker, none at 0 or
 * without an answer, «Terminals waiting: {count}», and choosing it brings forward the tab whose mark waits longest.
 */
import { attentionItem } from './attention';
import { ATTENTION_QUERY } from '@src/shared/attentionWire';
import { fakeTabs } from '@src/test/fakes';
import { reuseTab } from '@src/toolbar/reuseTab';
import { describe, expect, it } from 'vitest';

const worker = (answer: unknown) => {
  const asked: unknown[] = [];
  return {
    asked,
    runtime: {
      sendMessage: (message: unknown) => {
        asked.push(message);
        return Promise.resolve(answer);
      },
    } as unknown as Pick<typeof chrome.runtime, 'sendMessage'>,
  };
};

describe('the menu’s item of the terminals that wait', () => {
  it('is not there at 0, nor when the worker gives no answer it knows', async () => {
    expect(await attentionItem(worker({ count: 0, oldest: null }))).toBeNull();
    expect(await attentionItem(worker(undefined))).toBeNull();
    expect(await attentionItem(worker({ count: 'x' }))).toBeNull();
  });

  it('says how many wait and brings forward the tab whose mark waits longest', async () => {
    const w = worker({ count: 3, oldest: { tabId: 12, windowId: 4 } });
    const item = (await attentionItem(w))!;
    expect(w.asked).toEqual([{ type: ATTENTION_QUERY }]);
    expect(item.title).toBe('Terminals waiting: 3');
    expect(item.opens).toEqual({ route: '#/terminal' });
    const deps = { ...fakeTabs(), opener: reuseTab };
    await item.open(deps);
    expect(deps.tabs.update).toHaveBeenCalledWith(12, { active: true });
    expect(deps.windows.update).toHaveBeenCalledWith(4, { focused: true });
  });
});
