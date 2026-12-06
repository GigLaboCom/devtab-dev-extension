/**
 * The notification over the extension's pages (step 25, §5.8; an HTML notification of our own is the owner's choice):
 * drawn in the bottom right corner over the page's content, on dna's tokens, by the terminal
 * page itself (its section shown, the pane not in view) or by the extension's page that is seen and has the focus (the
 * main page in any section, the start page — ./attentionToastsListen.ts, which loads this module at the first one).
 *
 *   - a title (the program's or the tab's name), a text (the program's words or ours), «Go to terminal» and ×
 *     («Close notification»): every word is `textContent`, never markup;
 *   - `role="status"`, `aria-live="polite"`; the focus is never taken; Esc closes the one that has it;
 *   - `message`, `finished`, `failed` stay TOAST_MS, the timer stopped while the pointer or the focus is on it;
 *     `waiting` stays until it is seen (`hide`) or closed;
 *   - the newest on top; TOASTS_SHOWN_MAX are shown, the others are the line «+{n} more», which shows them all;
 *     one place per pane: a new one of the same pane takes the old one's.
 *
 * Plain DOM, no React: the start page stays light. The words and the timers come from the host.
 */
import './attentionToasts.css';
import type { ToastNotice } from './attentionWire';

/** A notice that ends by itself stays this long. */
export const TOAST_MS = 8_000;
/** Shown at once; the others behind «+{n} more». */
export const TOASTS_SHOWN_MAX = 3;

export interface ToastWords {
  go: string;
  close: string;
  more(n: number): string;
}

export interface ToastTimers {
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(timer: unknown): void;
}

export interface ToastHost {
  doc: Document;
  /** Read at each drawing (the page's language). */
  words(): ToastWords;
  /** «Go to terminal» on a notice (the notice goes). */
  go(notice: ToastNotice): void;
  timers?: ToastTimers;
}

export interface Toasts {
  show(notice: ToastNotice): void;
  hide(id: string): void;
  /** The notices shown now, newest first (for the tests). */
  ids(): string[];
  dispose(): void;
}

interface Shown {
  notice: ToastNotice;
  element: HTMLElement;
  timer: unknown;
  held: boolean;
}

export const createToasts = (host: ToastHost): Toasts => {
  const { doc } = host;
  const timers: ToastTimers = host.timers ?? {
    setTimeout: (run, ms) => doc.defaultView!.setTimeout(run, ms),
    clearTimeout: timer => doc.defaultView!.clearTimeout(timer as number),
  };
  const list: Shown[] = [];
  let expanded = false;
  let box: HTMLElement | null = null;
  let more: HTMLButtonElement | null = null;

  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] => {
    const made = doc.createElement(tag);
    made.className = className;
    return made;
  };

  const container = (): HTMLElement => {
    if (box) return box;
    box = element('div', 'attention-toasts');
    box.dataset['attentionToasts'] = '';
    more = element('button', 'attention-toast-more');
    more.type = 'button';
    more.addEventListener('click', () => {
      expanded = true;
      layout();
    });
    box.append(more);
    doc.body.append(box);
    return box;
  };

  const stop = (shown: Shown): void => {
    if (shown.timer !== null) timers.clearTimeout(shown.timer);
    shown.timer = null;
  };

  const arm = (shown: Shown): void => {
    stop(shown);
    if (shown.notice.kind === 'waiting' || shown.held) return;
    shown.timer = timers.setTimeout(() => remove(shown.notice.id), TOAST_MS);
  };

  const layout = (): void => {
    if (list.length === 0) {
      box?.remove();
      box = null;
      more = null;
      expanded = false;
      return;
    }
    const at = container();
    list.forEach((shown, i) => {
      shown.element.hidden = !expanded && i >= TOASTS_SHOWN_MAX;
      at.insertBefore(shown.element, more);
    });
    const hidden = expanded ? 0 : Math.max(0, list.length - TOASTS_SHOWN_MAX);
    more!.hidden = hidden === 0;
    more!.textContent = hidden === 0 ? '' : host.words().more(hidden);
  };

  const remove = (id: string): void => {
    const at = list.findIndex(shown => shown.notice.id === id);
    if (at < 0) return;
    const [shown] = list.splice(at, 1);
    stop(shown!);
    shown!.element.remove();
    layout();
  };

  const draw = (notice: ToastNotice): Shown => {
    const words = host.words();
    const toast = element('div', 'attention-toast');
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.dataset['attentionToast'] = notice.id;
    toast.dataset['kind'] = notice.kind;
    const title = element('div', 'attention-toast-title');
    title.textContent = notice.title;
    const body = element('div', 'attention-toast-body');
    body.textContent = notice.body;
    const go = element('button', 'attention-toast-go');
    go.type = 'button';
    go.textContent = words.go;
    go.addEventListener('click', () => {
      remove(notice.id);
      host.go(notice);
    });
    const close = element('button', 'attention-toast-close');
    close.type = 'button';
    close.setAttribute('aria-label', words.close);
    close.title = words.close;
    close.textContent = '×';
    close.addEventListener('click', () => remove(notice.id));
    toast.append(title, body, go, close);
    const shown: Shown = { notice, element: toast, timer: null, held: false };
    const hold = (held: boolean) => () => {
      shown.held = held;
      if (held) stop(shown);
      else arm(shown);
    };
    toast.addEventListener('pointerenter', hold(true));
    toast.addEventListener('pointerleave', hold(false));
    toast.addEventListener('focusin', hold(true));
    toast.addEventListener('focusout', event => {
      if (!toast.contains(event.relatedTarget as Node | null)) hold(false)();
    });
    toast.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      remove(notice.id);
    });
    return shown;
  };

  return {
    show(notice) {
      const old = list.findIndex(shown => shown.notice.id === notice.id);
      if (old >= 0) {
        const [gone] = list.splice(old, 1);
        stop(gone!);
        gone!.element.remove();
      }
      const shown = draw(notice);
      list.unshift(shown);
      layout();
      arm(shown);
    },
    hide: remove,
    ids: () => list.map(shown => shown.notice.id),
    dispose() {
      for (const shown of list.splice(0)) stop(shown);
      box?.remove();
      box = null;
    },
  };
};
