import { createToasts, TOAST_MS, TOASTS_SHOWN_MAX } from './attentionToasts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ToastNotice } from './attentionWire';

const notice = (id: string, kind: ToastNotice['kind'] = 'message', title = 'Build'): ToastNotice => ({
  id,
  kind,
  title,
  body: 'All tests passed',
  tabId: 7,
  windowId: 3,
});
const words = () => ({ go: 'Go to terminal', close: 'Close notification', more: (n: number) => `+${n} more` });

const setup = () => {
  const went: ToastNotice[] = [];
  const toasts = createToasts({ doc: document, words, go: n => went.push(n) });
  const box = () => document.querySelector<HTMLElement>('[data-attention-toasts]');
  const shown = () =>
    [...document.querySelectorAll<HTMLElement>('[data-attention-toast]')]
      .filter(e => !e.hidden)
      .map(e => e.dataset['attentionToast']);
  return { toasts, went, box, shown };
};

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('the notification over the pages', () => {
  it('shows the newest three and «+2 more» for five panes; the same pane takes its old place (toast_stack)', () => {
    const t = setup();
    for (const id of ['a', 'b', 'c', 'd', 'e']) t.toasts.show(notice(id));
    expect(TOASTS_SHOWN_MAX).toBe(3);
    expect(t.shown()).toEqual(['e', 'd', 'c']);
    const more = t.box()!.querySelector<HTMLButtonElement>('.attention-toast-more')!;
    expect(more.hidden).toBe(false);
    expect(more.textContent).toBe('+2 more');
    t.toasts.show(notice('c'));
    expect(t.toasts.ids()).toEqual(['c', 'e', 'd', 'b', 'a']);
    more.click();
    expect(t.shown()).toEqual(['c', 'e', 'd', 'b', 'a']);
    expect(more.hidden).toBe(true);
  });

  it('puts every word in as text: no element comes from a program’s title (toast_text_plain)', () => {
    const t = setup();
    t.toasts.show(notice('x', 'message', '<img src=x onerror=alert(1)>'));
    expect(document.querySelectorAll('img')).toHaveLength(0);
    expect(t.box()!.querySelector('.attention-toast-title')!.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('is a polite status that never takes the focus', () => {
    const t = setup();
    const before = document.activeElement;
    t.toasts.show(notice('a'));
    const toast = t.box()!.querySelector('[data-attention-toast]')!;
    expect(toast.getAttribute('role')).toBe('status');
    expect(toast.getAttribute('aria-live')).toBe('polite');
    expect(document.activeElement).toBe(before);
  });

  it('goes after TOAST_MS, not while the pointer is on it; a waiting one stays', async () => {
    vi.useFakeTimers();
    const t = setup();
    t.toasts.show(notice('wait', 'waiting'));
    t.toasts.show(notice('done', 'finished'));
    const done = document.querySelector<HTMLElement>('[data-attention-toast="done"]')!;
    done.dispatchEvent(new Event('pointerenter'));
    await vi.advanceTimersByTimeAsync(TOAST_MS * 2);
    expect(t.toasts.ids()).toEqual(['done', 'wait']);
    done.dispatchEvent(new Event('pointerleave'));
    await vi.advanceTimersByTimeAsync(TOAST_MS);
    expect(t.toasts.ids()).toEqual(['wait']);
  });

  it('«Go to terminal» goes with it to the host; × and Esc close it; the last one takes the box away', () => {
    const t = setup();
    t.toasts.show(notice('a'));
    t.toasts.show(notice('b'));
    t.toasts.show(notice('c'));
    document.querySelector<HTMLButtonElement>('[data-attention-toast="a"] .attention-toast-go')!.click();
    expect(t.went.map(n => n.id)).toEqual(['a']);
    document.querySelector<HTMLButtonElement>('[data-attention-toast="b"] .attention-toast-close')!.click();
    expect(t.toasts.ids()).toEqual(['c']);
    const c = document.querySelector<HTMLElement>('[data-attention-toast="c"]')!;
    c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(t.toasts.ids()).toEqual([]);
    expect(t.box()).toBeNull();
  });
});
