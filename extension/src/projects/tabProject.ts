/**
 * Whose project this tab is: while the tab's address names a project whose name is known, the main page's title starts
 * with the project's name and its icon is the project's mark (./projectMark.ts); otherwise the tab looks as it always
 * did. Two small stores of the page: `sectionProject` — what the Projects section says about the project it shows (the
 * name of one not in the recent list yet) — and `tabProject` — the tab's project put together by the shell
 * (src/app/shell/useTabProject.ts: the address, the section, the recent list, the chosen mark), which src/app/App.tsx
 * reads for the title and the icon. The tab's icon is a `<link rel="icon">` of the page's `<head>`, replaced whole when
 * it changes (`showTabIcon`); a tab that never showed a project gets none, as before. A third store,
 * `tabGroupProject`, is the project of the tab group the tab stands in (project-tab-group): the start page's name.
 *
 * In the main page's first chunk: nothing heavy is imported here, the mark's rule only as types.
 */
import type { ProjectMark } from './projectMark';

export interface TabProject {
  readonly id: string;
  readonly name: string;
  readonly mark: ProjectMark;
  /** The address of the mark's icon in the package. */
  readonly icon: string;
}

/** What the Projects section says about the project it shows. */
export interface SaidProject {
  readonly id: string;
  readonly name: string;
}

/** The extension's own icon in the package (the manifest's), for a tab that showed a project and no longer does. */
export const PRODUCT_TAB_ICON = '/icons/icon-32.png';

/** A value of the page that tells its subscribers when it changes, and only then. */
const store = <T>(same: (a: T, b: T) => boolean, start: T) => {
  let value = start;
  const listeners = new Set<() => void>();
  return {
    current: (): T => value,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    set(next: T): void {
      if (same(value, next)) return;
      value = next;
      for (const listener of [...listeners]) listener();
    },
  };
};

const sameSaid = (a: SaidProject | null, b: SaidProject | null): boolean =>
  a === b || (a !== null && b !== null && a.id === b.id && a.name === b.name);

const sameTab = (a: TabProject | null, b: TabProject | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.id === b.id &&
    a.name === b.name &&
    a.icon === b.icon &&
    a.mark.colour === b.mark.colour &&
    a.mark.letter === b.mark.letter);

const said = store<SaidProject | null>(sameSaid, null);

/** What the Projects section says: the project it shows (`say`), or none once it shows no project (`say(null)`). */
export const sectionProject = {
  current: said.current,
  subscribe: said.subscribe,
  say: (next: SaidProject | null): void => said.set(next && { id: next.id, name: next.name }),
};

/** A store of a tab's project: what it holds now, who hears it change, and its change. */
export type TabProjectStore = ReturnType<typeof store<TabProject | null>>;

/** The tab's project; null — the tab is nobody's now, or the name is not known yet. */
export const tabProject: TabProjectStore = store<TabProject | null>(sameTab, null);

/**
 * The project of the tab group this tab stands in (project-tab-group): the start page names itself after it. Set by
 * ./projectTabGroup/projectTabGroupStart.ts, read by App.tsx on the start route only. Null: in no project's group.
 */
export const tabGroupProject: TabProjectStore = store<TabProject | null>(sameTab, null);

/**
 * A name as text in the title: control characters — a terminal's escape sequences among them — become visible
 * symbols instead of acting, as the Projects section shows them (src/app/projects/text.ts `printable`).
 */
export const titleText = (text: string): string =>
  // eslint-disable-next-line no-control-regex
  text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, c => {
    const code = c.charCodeAt(0);
    return code < 0x20 ? String.fromCharCode(0x2400 + code) : code === 0x7f ? '␡' : '�';
  });

/**
 * Shows `href` as the tab's icon: a new `<link rel="icon">` in place of the one this function put before (Chrome takes
 * a replaced element, not an edited one), or at the end of `<head>`; the same address already there is left alone.
 * `null`: the extension's own icon where a project's was, nothing where there was none. No other icon link is touched.
 */
export const showTabIcon = (doc: Document, href: string | null): void => {
  const shown = doc.head.querySelector<HTMLLinkElement>('link[data-tab-icon]');
  const wanted = href ?? (shown ? PRODUCT_TAB_ICON : null);
  if (wanted === null || shown?.getAttribute('href') === wanted) return;
  const link = doc.createElement('link');
  link.setAttribute('rel', 'icon');
  link.setAttribute('type', wanted.endsWith('.svg') ? 'image/svg+xml' : 'image/png');
  link.setAttribute('href', wanted);
  link.setAttribute('data-tab-icon', '');
  if (shown) shown.replaceWith(link);
  else doc.head.append(link);
};
