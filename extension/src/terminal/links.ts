/**
 * Links in the output (step 21), the page's side. The module finds the link under the pointer, underlines it while the
 * gesture's modifier is held and says what the person did — `link-probe` (a path the pointer stays on: is it there?),
 * `link-open` (the gesture's click or an item of the menu); the page asks the companion and opens. Three seams, chosen
 * in ./behaviors.ts:
 *
 *   LinkGesture        which modifiers are the gesture and which the second one, and what is AltGr: `modifierGesture` —
 *                      ⌘ on a Mac, Ctrl elsewhere, with Shift where the focused pane's program took the mouse; ⌥ / Alt
 *                      is the second one; Shift without ⌥ / Alt the third (⌘⇧ on a Mac; Ctrl+Shift elsewhere only
 *                      while the program has not taken the mouse — there Shift keeps the mouse at the terminal):
 *                      the default app, or the editor when the setting already is the default app; AltGr is never the
 *                      gesture (its keys come with Ctrl and Alt). The page tells
 *                      the module (`link_modifier`) on its keys, on a pointer's move with other modifiers than told,
 *                      and lets go on `blur` and `visibilitychange`
 *   AddressOpener      where a web address opens: `settingAddressOpener` — the setting `addressOpensIn`: a new Chrome
 *                      tab (the owner's decision; no companion needed), or the system's default browser through the
 *                      companion (`terminal.openAddress`); when the companion cannot (none connected, no browser, a
 *                      peer it cannot tell, the connection gone) the address opens in a Chrome tab after all, with a
 *                      line at most once a minute per pane; too many opens at once — the line, no tab
 *   PathOpenPlacement  where a file the companion opened for the editor goes: `newTabPlacement` — a new Chrome tab on the
 *                      app's `#/projects/open/<token>` (the Projects section claims the token and opens it at its line)
 *   ImagePlacement     where an image the companion opened goes (step 22): `newTabImagePlacement` — a new Chrome tab on
 *                      the app's `#/projects/images/<id>`, the viewer in the Projects section; an image too large, or
 *                      one Chrome cannot show (HEIC, TIFF), is a line instead
 *
 * Only `http` and `https` addresses up to MAX_ADDRESS_CHARS open; paths are asked about and opened only while the
 * terminal is allowed (in `watch` the module offers only «Copy path», and a click says why). The page never sends an
 * absolute path of its own: the companion gets the text the module read on the screen and decides what it names.
 */
import { TERMINAL_TEXT, imageFormatName } from './text';
import { isCompanionError } from '../projects/types';
import { MODE_MOUSE } from '@extension/terminal-wasm';
import type { CompanionError } from '../projects/types';
import type { TerminalBackend, TerminalOpenAction } from './backend/types';
import type { TerminalSettings } from './settings';
import type { LinkOptions, LinkProbe, ModuleEvent, PathAnswer, WorkspaceState } from '@extension/terminal-wasm';

/** The longest address that opens (`url.href`, characters): the companion's `maxTerminalAddressChars`. */
export const MAX_ADDRESS_CHARS = 2_048;
/** The line of an address opened in a Chrome tab in place of the system's browser: at most once a minute per pane. */
export const FALLBACK_NOTICE_GAP_MS = 60_000;

/** What the page needs of the module for the links. */
export interface LinksModule {
  setLinks(options: LinkOptions): void;
  linkModifier(held: boolean, alternate: boolean, third: boolean): void;
  paneLinkResolved(pane: number, request: number, answer: PathAnswer | null): void;
}

// ---- seam LinkGesture -------------------------------------------------------------------------------------------------

/** The modifiers of a key or a pointer's event. */
export interface ModifierState {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  getModifierState?(key: string): boolean;
}

export interface LinkHeld {
  held: boolean;
  alternate: boolean;
  /** The third gesture: the default app (the editor when the setting is the default app). */
  third: boolean;
}

export const NOT_HELD: Readonly<LinkHeld> = { held: false, alternate: false, third: false };

/** Seam `LinkGesture`: from the modifiers held now, the gesture's, the second one's and the third one's. */
export interface LinkGesture {
  /** `captured`: whether the focused pane's program took the mouse (asked only when it matters). */
  read(state: ModifierState, captured: () => boolean): LinkHeld;
}

export const modifierGesture = (mac: boolean): LinkGesture => ({
  read(state, captured) {
    // AltGr comes as Ctrl and Alt on Windows layouts: typing a character must not light the links up.
    if (state.getModifierState?.('AltGraph')) return NOT_HELD;
    if (mac) {
      const held = state.metaKey;
      return { held, alternate: held && state.altKey, third: held && state.shiftKey && !state.altKey };
    }
    if (!state.ctrlKey) return NOT_HELD;
    // Shift is the third gesture only while the program has not taken the mouse; with it, Shift keeps the mouse.
    const free = !captured();
    const held = state.shiftKey || free;
    return { held, alternate: held && state.altKey, third: free && state.shiftKey && !state.altKey };
  },
});

export interface GestureDeps {
  win: Window;
  gesture: LinkGesture;
  module: LinksModule & { state(): WorkspaceState; paneModes(pane: number): number };
  /** Whether the workspace takes the keys now (off: nothing is held). */
  active: () => boolean;
  warn?: (what: string, error: unknown) => void;
}

/** Tells the module the gesture's modifiers as they change; returns the undo. */
export const startLinkGesture = (deps: GestureDeps): (() => void) => {
  const warn = deps.warn ?? (() => undefined);
  let told: LinkHeld = NOT_HELD;
  const tell = (next: LinkHeld): void => {
    if (next.held === told.held && next.alternate === told.alternate && next.third === told.third) return;
    told = next;
    try {
      deps.module.linkModifier(next.held, next.alternate, next.third);
    } catch (error) {
      warn('tell the module the link gesture', error);
    }
  };
  const captured = (): boolean => {
    const pane = deps.module.state().focusedPane;
    return pane !== null && (deps.module.paneModes(pane) & MODE_MOUSE) !== 0;
  };
  const onModifiers = (event: KeyboardEvent | PointerEvent): void =>
    tell(deps.active() ? deps.gesture.read(event, captured) : NOT_HELD);
  // A move asks the gesture only when a modifier is down or one was told: a plain move costs nothing.
  const onMove = (event: PointerEvent): void => {
    if (told.held || event.metaKey || event.ctrlKey) onModifiers(event);
  };
  const letGo = (): void => tell(NOT_HELD);
  deps.win.addEventListener('keydown', onModifiers, true);
  deps.win.addEventListener('keyup', onModifiers, true);
  deps.win.addEventListener('pointermove', onMove, { capture: true, passive: true });
  deps.win.addEventListener('blur', letGo);
  deps.win.document.addEventListener('visibilitychange', letGo);
  return () => {
    deps.win.removeEventListener('keydown', onModifiers, true);
    deps.win.removeEventListener('keyup', onModifiers, true);
    deps.win.removeEventListener('pointermove', onMove, { capture: true });
    deps.win.removeEventListener('blur', letGo);
    deps.win.document.removeEventListener('visibilitychange', letGo);
  };
};

// ---- seam AddressOpener -----------------------------------------------------------------------------------------------

/** Seam `AddressOpener`: opens an address the person clicked in a pane (checked: `http` / `https`, not too long). */
export interface AddressOpener {
  open(url: string, pane: number): Promise<void>;
}

export interface AddressOpenerDeps {
  setting: () => TerminalSettings['addressOpensIn'];
  /** A new Chrome tab on the address, in front (`chrome.tabs.create`: no opener). */
  openTab: (url: string) => void;
  backend: Pick<TerminalBackend, 'offer' | 'openAddress'>;
  /** The terminal's position as the section shows it (null: off, or not known). */
  position: () => 'allow' | 'watch' | null;
  notice: (text: string) => void;
  now: () => number;
}

export type AddressOpenerFactory = (deps: AddressOpenerDeps) => AddressOpener;

export const settingAddressOpener: AddressOpenerFactory = deps => {
  /** When each pane last said that the address opened in a Chrome tab. */
  const told = new Map<number, number>();
  const inChrome = (url: string, pane: number): void => {
    deps.openTab(url);
    const now = deps.now();
    const last = told.get(pane);
    if (last !== undefined && now - last < FALLBACK_NOTICE_GAP_MS) return;
    told.set(pane, now);
    deps.notice(TERMINAL_TEXT.links.systemBrowserFallback);
  };
  return {
    async open(url, pane) {
      if (deps.setting() !== 'system') {
        deps.openTab(url);
        return;
      }
      // No companion to ask: it is not asked.
      if (deps.backend.offer() !== 'full' || deps.position() === null) {
        inChrome(url, pane);
        return;
      }
      try {
        await deps.backend.openAddress(url);
      } catch (error) {
        // Over the companion's limit a tab would go round it.
        if (isCompanionError(error) && error.code === 'rate-limited') deps.notice(TERMINAL_TEXT.links.tooFast);
        else inChrome(url, pane);
      }
    },
  };
};

// ---- seam PathOpenPlacement -------------------------------------------------------------------------------------------

/** Seam `PathOpenPlacement`: where a file the companion opened for the editor goes, by its one-time token. */
export interface PathOpenPlacement {
  place(token: string): void;
}

export type PathOpenPlacementFactory = (deps: { openTab: (url: string) => void; appUrl: string }) => PathOpenPlacement;

export const newTabPlacement: PathOpenPlacementFactory = ({ openTab, appUrl }) => ({
  place: token => openTab(`${appUrl}#/projects/open/${token}`),
});

// ---- seam ImagePlacement (step 22) ------------------------------------------------------------------------------------

/** Seam `ImagePlacement`: where an image the companion opened from a path goes, by its id (`i_…`). */
export interface ImagePlacement {
  place(image: string): void;
}

export type ImagePlacementFactory = (deps: { openTab: (url: string) => void; appUrl: string }) => ImagePlacement;

export const newTabImagePlacement: ImagePlacementFactory = ({ openTab, appUrl }) => ({
  place: image => openTab(`${appUrl}#/projects/images/${image}`),
});

// ---- the module's events ----------------------------------------------------------------------------------------------

export interface PageLinksDeps {
  module: LinksModule;
  backend: Pick<TerminalBackend, 'resolvePath' | 'findPath' | 'openPath'>;
  position: () => 'allow' | 'watch' | null;
  /** The session a pane shows (null: none). */
  session: (pane: number) => string | null;
  settings: () => TerminalSettings;
  opener: AddressOpener;
  placement: PathOpenPlacement;
  /** Step 22: where an image opened from a path goes. */
  imagePlacement: ImagePlacement;
  /** A line over the workspace. */
  notice: (text: string) => void;
  /** The system's file manager, as a line names it (in the page's language now). */
  fileManager: () => string;
  warn?: (what: string, error: unknown) => void;
}

/** What the section takes for the links: the seams (./behaviors.ts) and how the page opens a Chrome tab. */
export interface SectionLinks {
  gesture: LinkGesture;
  addressOpener: AddressOpenerFactory;
  placement: PathOpenPlacement;
  /** Step 22: where an image opened from a path goes. */
  imagePlacement: ImagePlacement;
  openTab: (url: string) => void;
  /** The system's file manager by name (./text.ts `fileManagerName`). */
  fileManager: () => string;
}

export interface PageLinks {
  /** `set_links` from the position and the settings now: at the start, on a move between `watch` and `allow`, on a change. */
  apply(): void;
  onModuleEvent(event: ModuleEvent): void;
}

/** The command that allows the terminal, named in the line of `watch` (never translated). */
const ALLOW_COMMAND = TERMINAL_TEXT.commands.allow;

const PATH_ACTIONS: ReadonlySet<string> = new Set<TerminalOpenAction>(['editor', 'reveal', 'system']);

const MIB = 1024 * 1024;

/**
 * Step 22: `too-large {size, limit}` of an image, in MiB with one decimal. The size is rounded up to the tenth, so a
 * file just over the limit never reads as the limit itself («5.1 MiB», not «5.0 MiB; images up to 5.0 MiB»).
 */
const imageTooLarge = (error: CompanionError, fileManager: string): string => {
  const data = (error.data ?? {}) as { size?: unknown; limit?: unknown };
  const number = (value: unknown): number => (typeof value === 'number' ? value : 0);
  const size = (Math.ceil((number(data.size) / MIB) * 10) / 10) * MIB;
  return TERMINAL_TEXT.images.tooLarge(
    TERMINAL_TEXT.images.megabytes(size),
    TERMINAL_TEXT.images.megabytes(number(data.limit)),
    fileManager,
  );
};

/** Step 22: `unsupported-image {format}` — the format as people name it (HEIC, TIFF). */
const imageUnsupported = (error: CompanionError): string => {
  const format = (error.data as { format?: unknown } | undefined)?.format;
  return TERMINAL_TEXT.images.unsupported(typeof format === 'string' ? imageFormatName(format) : '');
};

export const startPageLinks = (deps: PageLinksDeps): PageLinks => {
  const warn = deps.warn ?? (() => undefined);
  const text = TERMINAL_TEXT.links;
  let applied = '';

  const resolved = (pane: number, request: number, answer: PathAnswer | null): void => {
    try {
      deps.module.paneLinkResolved(pane, request, answer);
    } catch (error) {
      warn('hand the module a path’s answer', error);
    }
  };

  /**
   * A window's probe (paths with blanks): `terminal.findPath`; a companion without it — stage 0's path under the
   * pointer through `terminal.resolvePath`, as before. `too-slow` and any error are «could not tell» (null): the module
   * keeps nothing and a later hover asks again.
   */
  const findPath = async (session: string, ask: Extract<LinkProbe, { hover: number }>): Promise<PathAnswer | null> => {
    try {
      const found = await deps.backend.findPath(session, {
        text: ask.text,
        hover: ask.hover,
        starts: ask.starts,
        bases: ask.bases,
        views: ask.views,
      });
      if (!found.found) return found.reason === 'too-slow' ? null : { found: false };
      return {
        found: true,
        kind: found.kind,
        line: found.line ?? null,
        column: found.column ?? null,
        start: found.start,
        end: found.end,
        view: found.view,
        base: found.base ?? null,
        ...(found.image && { image: true }),
      };
    } catch (error) {
      if (!isCompanionError(error) || error.code !== 'unknown-method') return null;
      return ask.fallback === null ? { found: false } : resolvePath(session, ask.fallback);
    }
  };

  const resolvePath = async (session: string, target: string): Promise<PathAnswer | null> => {
    try {
      const found = await deps.backend.resolvePath(session, target);
      return found.found
        ? {
            found: true,
            kind: found.kind,
            line: found.line ?? null,
            column: found.column ?? null,
            ...(found.image && { image: true }),
          }
        : { found: false };
    } catch {
      // An error, the companion's limit included: no underline; the next hover asks again.
      return null;
    }
  };

  const probe = async (ask: LinkProbe): Promise<void> => {
    const { pane, request } = ask;
    const session = deps.position() === 'allow' ? deps.session(pane) : null;
    if (session === null) return resolved(pane, request, null);
    resolved(
      pane,
      request,
      ask.hover === undefined ? await resolvePath(session, ask.text) : await findPath(session, ask),
    );
  };

  const openAddress = (pane: number, target: string): void => {
    let url: URL;
    try {
      url = new URL(target);
    } catch {
      return deps.notice(text.scheme);
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return deps.notice(text.scheme);
    if (url.href.length > MAX_ADDRESS_CHARS) return deps.notice(text.tooLong);
    deps.opener.open(url.href, pane).catch(error => warn('open an address', error));
  };

  const openPath = async (
    pane: number,
    target: string,
    action: TerminalOpenAction,
    base: string | undefined,
  ): Promise<void> => {
    if (deps.position() !== 'allow') return deps.notice(text.watchPaths(ALLOW_COMMAND));
    const session = deps.session(pane);
    if (session === null) return deps.notice(text.missing);
    try {
      const opened = await deps.backend.openPath(session, target, action, base ?? null);
      if (opened.opened === 'editor') deps.placement.place(opened.token);
      else if (opened.opened === 'image') deps.imagePlacement.place(opened.image);
      // An answer the page does not know opens nothing.
      else if (opened.opened !== 'reveal' && opened.opened !== 'system') deps.notice(text.missing);
    } catch (error) {
      switch (isCompanionError(error) ? error.code : null) {
        // Step 22: an image the viewer would not show — a line, no tab (a tab without the picture is a dead end).
        case 'too-large':
          return deps.notice(imageTooLarge(error as CompanionError, deps.fileManager()));
        case 'unsupported-image':
          return deps.notice(imageUnsupported(error as CompanionError));
        case 'not-found':
        case 'session-gone':
          return deps.notice(text.missing);
        case 'reveal-unavailable':
          return deps.notice(text.revealFailed(deps.fileManager()));
        case 'open-unavailable':
          return deps.notice(text.systemOpenFailed);
        case 'rate-limited':
          return deps.notice(text.tooFast);
        case 'terminal-not-allowed':
          return deps.notice(text.watchPaths(ALLOW_COMMAND));
        default:
          warn('open a path', error);
      }
    }
  };

  return {
    apply() {
      const settings = deps.settings();
      const options: LinkOptions = {
        plainText: settings.linksInText,
        paths: deps.position() === 'allow' ? 'confirm' : 'copy-only',
        pathClick: settings.pathClick,
      };
      const said = JSON.stringify(options);
      if (said === applied) return;
      try {
        deps.module.setLinks(options);
        applied = said;
      } catch (error) {
        warn('give the module the links’ options', error);
      }
    },
    onModuleEvent(event) {
      if (event.name === 'link-probe') {
        void probe(event.detail);
      } else if (event.name === 'link-open') {
        const { pane, kind, target, action, base } = event.detail;
        if (kind === 'address') openAddress(pane, target);
        else if (PATH_ACTIONS.has(action)) void openPath(pane, target, action as TerminalOpenAction, base);
      }
    },
  };
};
