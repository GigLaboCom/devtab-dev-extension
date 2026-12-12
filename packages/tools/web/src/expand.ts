/**
 * A live tool over the whole window and back (both entries export it: live.tsx, compare.ts). The page names the
 * element that goes over the window (`stage`: its own bar with the tool's name and a close button, and the slot the tool
 * was drawn into) and draws the look; this moves nothing in the document — the tool, its state, the editor's frame
 * (an `<iframe>` moved in the document would load again) stay where they are — and only marks and unmarks:
 *
 *   stage    `data-live-expanded`, `role="dialog"`, `aria-modal`, its label: the page's stylesheet lays it over the
 *            window (position: fixed) while marked
 *   holder   the stage's place in the page (its parent unless named) keeps its height, so the page behind does not
 *            move and the visitor comes back to where they were
 *   <html>   `data-live-expanded`: the page's stylesheet locks its scrolling
 *   the rest everything else of the page is `inert` (what was inert before stays so): the keyboard and the screen
 *            reader stay in the stage
 *
 * Escape closes it — unless something inside took the key first (a list or a menu that Escape closes: Radix's layers
 * prevent the key's default when they close) — and so does the browser's Back: opening adds one entry to the session
 * history, closing otherwise takes it away again. The focus goes into the stage (the page's choice) and, on closing,
 * back to where it was (the page's expand button).
 */

export interface ExpandOptions {
  /** The stage's name for assistive technology while it is over the window (the tool's). */
  label: string;
  /** The element whose height is kept while the stage is away; the stage's parent when absent. */
  holder?: HTMLElement;
  /** Where the focus goes when the stage opens (the page's close button); the stage itself when absent. */
  focus?: () => HTMLElement | null;
  /** After every change: whether the stage is over the window now. */
  onChange?: (open: boolean) => void;
}

export interface Expandable {
  /** Whether the stage is over the window. */
  readonly open: boolean;
  /** Lays the stage over the window. */
  expand(): void;
  /** Puts it back in its place. */
  collapse(): void;
  /** Collapses, and listens no more. */
  dispose(): void;
}

const MARK = 'liveExpanded';
const HISTORY_KEY = 'devtabLiveExpanded';

/** Marks `stage` for being laid over the whole window on demand (see the head of this file). */
export const expandable = (stage: HTMLElement, options: ExpandOptions): Expandable => {
  const doc = stage.ownerDocument;
  const win = doc.defaultView!;
  let open = false;
  let made: Element[] = [];
  let back: HTMLElement | null = null;
  let held: { holder: HTMLElement; minHeight: string } | null = null;
  let saved: { role: string | null; modal: string | null; label: string | null; tabIndex: string | null } | null = null;

  /** Everything outside the stage and its ancestors that is not inert yet. */
  const outside = (): Element[] => {
    const found: Element[] = [];
    for (let node: Element = stage; node.parentElement; node = node.parentElement)
      for (const sibling of node.parentElement.children)
        if (
          sibling !== node &&
          !sibling.hasAttribute('inert') &&
          !['SCRIPT', 'STYLE', 'LINK'].includes(sibling.tagName)
        )
          found.push(sibling);
    return found;
  };

  const restore = (name: string, value: string | null) =>
    value === null ? stage.removeAttribute(name) : stage.setAttribute(name, value);

  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented || !open) return;
    event.preventDefault();
    collapse();
  };
  const onHistory = (): void => {
    if (open && !(win.history.state as Record<string, unknown> | null)?.[HISTORY_KEY]) close(false);
  };

  const close = (fromPage: boolean): void => {
    if (!open) return;
    open = false;
    delete stage.dataset[MARK];
    delete doc.documentElement.dataset[MARK];
    if (saved) {
      restore('role', saved.role);
      restore('aria-modal', saved.modal);
      restore('aria-label', saved.label);
      restore('tabindex', saved.tabIndex);
      saved = null;
    }
    for (const element of made) element.removeAttribute('inert');
    made = [];
    if (held) {
      held.holder.style.minHeight = held.minHeight;
      held = null;
    }
    doc.removeEventListener('keydown', onKey);
    // Closed on the page (the button, Escape): the history entry opening added goes too.
    if (fromPage && (win.history.state as Record<string, unknown> | null)?.[HISTORY_KEY]) win.history.back();
    if (back?.isConnected) back.focus({ preventScroll: true });
    back = null;
    options.onChange?.(false);
  };
  const collapse = (): void => close(true);

  const expand = (): void => {
    if (open) return;
    open = true;
    back = doc.activeElement instanceof win.HTMLElement ? doc.activeElement : null;
    const holder = options.holder ?? stage.parentElement;
    if (holder) {
      held = { holder, minHeight: holder.style.minHeight };
      // The object model, not a `style` attribute: a page's policy may allow no inline style.
      holder.style.minHeight = `${holder.getBoundingClientRect().height}px`;
    }
    saved = {
      role: stage.getAttribute('role'),
      modal: stage.getAttribute('aria-modal'),
      label: stage.getAttribute('aria-label'),
      tabIndex: stage.getAttribute('tabindex'),
    };
    stage.setAttribute('role', 'dialog');
    stage.setAttribute('aria-modal', 'true');
    stage.setAttribute('aria-label', options.label);
    if (!stage.hasAttribute('tabindex')) stage.tabIndex = -1;
    made = outside();
    for (const element of made) element.setAttribute('inert', '');
    stage.dataset[MARK] = '';
    doc.documentElement.dataset[MARK] = '';
    doc.addEventListener('keydown', onKey);
    win.history.pushState({ ...((win.history.state as object | null) ?? {}), [HISTORY_KEY]: true }, '');
    // The page first (it shows what is the stage's while it is over the window: its close button among it), then the
    // focus into it.
    options.onChange?.(true);
    (options.focus?.() ?? stage).focus({ preventScroll: true });
  };

  win.addEventListener('popstate', onHistory);
  return {
    get open() {
      return open;
    },
    expand,
    collapse,
    dispose: () => {
      collapse();
      win.removeEventListener('popstate', onHistory);
    },
  };
};
