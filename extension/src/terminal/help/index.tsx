/**
 * The terminal's help (tasks: the help button, what is Pro): its cheat sheet (./HelpSheet.tsx) opened by «?», the
 * action `terminal:help` (⌘/ / Ctrl+/, the prefix then `?`), the palette's «Terminal help» and a pane's menu; the
 * toolbar at the right of the tab strip with the actions menu «⌄» (./Toolbar.tsx, the setting «Show the terminal
 * toolbar»); the page's items of a pane's menu (split, the layouts, close, the help: `ModuleOptions.menu`, chosen as
 * the module's `menu-command`); the first line «Press ? or ⌘/ for the terminal's keys» until closed (./told.ts); a
 * tab's new name (./RenameTab.tsx: a double click on a tab, «Rename tab»); and, in the Terminal section's page, the
 * sheet's «Show the introduction again» (the main page's onboarding of the terminal, `terminal/onboarding`).
 *
 * The section (../section.tsx) starts it, renders its layer while the workspace is shown, hands it the module once
 * started and its events, and runs `help` and `rename-tab` through it; everything else is the registry's action, run
 * by the section as its key would run it — so an item the edition leaves out says the quiet Pro line there.
 */
import { HelpMenu } from './HelpMenu';
import { HelpSheet } from './HelpSheet';
import { actionsMenu, helpSheet, layoutItems, menuKey, paneMenu } from './model';
import { RenameTab } from './RenameTab';
import { STRIP_PX, Toolbar, TOOLBAR_PX } from './Toolbar';
import { richText } from '../../app/start/richText';
import { SHORTCUTS_TEXT } from '../../shortcuts/text';
import { TERMINAL_TEXT } from '../text';
import { useSyncExternalStore } from 'react';
import type { KeysSource, SettingsSource, TerminalEdition } from '../section';
import type { HelpInput, HelpMenuItem } from './model';
import type { RenameRequest } from './RenameTab';
import type { ToldHelp } from './told';
import type { ModuleEvent, OptionsUpdate, WorkspaceState } from '@extension/terminal-wasm';
import type { ReactElement } from 'react';

/** Where «Terminal settings» and «All shortcuts» go (both are in `TERMINAL_NAVIGABLE`). */
export const TERMINAL_SETTINGS_HASH = '#/settings/terminal';
export const SHORTCUTS_HASH = '#/settings/shortcuts';
const RENAME_WIDTH_PX = 240;

/** What the help needs of the module. */
export interface HelpModule {
  setOptions(update: OptionsUpdate): void;
  state(): WorkspaceState;
  act(action: { action: string; [key: string]: unknown }): unknown;
}

export interface HelpDeps {
  win: Window & typeof globalThis;
  mac: boolean;
  keys: KeysSource;
  edition: { current(): TerminalEdition };
  settings: SettingsSource;
  /** Whether the first line was closed; it is not shown when absent. */
  told?: ToldHelp;
  /** Whether the focused pane's notifications are muted (step 25); never, when absent. */
  muted?(): boolean;
  /** Runs an action of the registry as its key does (the section's `runAction`). */
  run(id: string): void;
  /** The keyboard back to the terminal's pane. */
  focus(): void;
  /** Settings' places (`terminal/navigate`). */
  navigate(hash: string): void;
  /** The commands the page offers the palette now (`terminal/offers`). */
  offer(ids: string[]): void;
  /** The terminal's introduction again (`terminal/onboarding`): the Terminal section's page only; no line when absent. */
  introduction?(): void;
  warn(what: string, error: unknown): void;
}

export interface TerminalHelp {
  /** The help's layer: the first line, the toolbar, the sheet, the menus, the field — while the workspace is shown. */
  element: ReactElement;
  /** The cheat sheet (the action `terminal:help`). */
  open(): void;
  /** The field for the shown tab's new name (the action `terminal:rename-tab`). */
  rename(): void;
  /** The module is there: its page items and the toolbar's end of the strip. */
  started(module: HelpModule): void;
  onModuleEvent(event: ModuleEvent): void;
  /** Whether the workspace is shown (its commands are offered to the palette only then). */
  shown(on: boolean): void;
  dispose(): void;
}

interface HelpView {
  ready: boolean;
  sheet: boolean;
  /** The actions menu «⌄». */
  menu: boolean;
  /** The layouts' submenu of a pane's menu, at its point of the page. */
  layouts: { x: number; y: number } | null;
  rename: RenameRequest | null;
}

const CLOSED: HelpView = { ready: false, sheet: false, menu: false, layouts: null, rename: null };
const NEVER_TOLD: ToldHelp = { current: () => true, subscribe: () => () => undefined, dismiss: () => undefined };

export const startHelp = (deps: HelpDeps): TerminalHelp => {
  let view: HelpView = CLOSED;
  const listeners = new Set<() => void>();
  const set = (change: Partial<HelpView>): void => {
    view = { ...view, ...change };
    for (const listener of [...listeners]) listener();
  };
  const store = {
    current: () => view,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const told = deps.told ?? NEVER_TOLD;
  let module: HelpModule | null = null;
  /** What the module was given last (`menu`, `stripEnd`). */
  let sent = '';
  let shownNow = false;
  let offered = false;
  const undo: Array<() => void> = [];

  const input = (): HelpInput => ({
    keys: deps.keys.current(),
    edition: deps.edition.current(),
    whenClosed: deps.settings.current().whenClosed,
    mac: deps.mac,
    muted: deps.muted?.() ?? false,
  });
  const helpKey = (): string => menuKey('terminal:help', deps.keys.current(), deps.mac);

  /** The module's side: the page's items of a pane's menu, the strip's end the toolbar keeps. */
  const apply = (): void => {
    if (!module) return;
    const items = paneMenu(input()).map(item => ({
      id: item.id,
      label: item.words,
      ...(item.key && { key: item.key }),
      ...(item.out && { mark: TERMINAL_TEXT.proMark, muted: true }),
      ...(item.line && { line: true }),
      ...(item.more && { more: true }),
    }));
    const update = { menu: items, stripEnd: deps.settings.current().showToolbar ? TOOLBAR_PX : 0 };
    // Only what changed: a setting of its own (the font size) gives the module nothing new from here.
    const said = JSON.stringify(update);
    if (said === sent) return;
    sent = said;
    try {
      module.setOptions(update);
    } catch (error) {
      deps.warn('give the module the help’s items', error);
    }
  };

  const offer = (): void => {
    const on = shownNow && module !== null;
    if (on === offered) return;
    offered = on;
    deps.offer(on ? ['terminal:help'] : []);
  };

  const closeAll = (): void => {
    if (view.sheet || view.menu || view.layouts || view.rename)
      set({ sheet: false, menu: false, layouts: null, rename: null });
  };

  /** The canvas's box on the page (the module's points are the canvas's). */
  const canvasBox = (): DOMRect | null =>
    deps.win.document.querySelector<HTMLElement>('body > canvas')?.getBoundingClientRect() ?? null;

  const open = (): void => {
    apply();
    set({ sheet: true, menu: false, layouts: null });
  };

  const rename = (): void => {
    if (!module) return;
    try {
      const state = module.state();
      const tab = state.tabs[state.activeTab];
      const box = canvasBox();
      if (!tab || !box) return;
      set({
        rename: {
          tab: tab.tab,
          title: tab.manualTitle ?? tab.title,
          x: Math.max(box.left + 4, box.right - RENAME_WIDTH_PX - 8),
          y: box.top + STRIP_PX + 4,
          width: RENAME_WIDTH_PX,
        },
      });
    } catch (error) {
      deps.warn('rename the tab', error);
    }
  };

  /** A tab's new name: its tab shown first (a double click already chose it), then renamed; the same name: nothing. */
  const renamed = (request: RenameRequest, title: string | null | undefined): void => {
    set({ rename: null });
    if (title !== undefined && title !== request.title && module)
      try {
        const state = module.state();
        const index = state.tabs.findIndex(tab => tab.tab === request.tab);
        if (index >= 0 && index !== state.activeTab) module.act({ action: 'selectTab', index });
        if (index >= 0) module.act({ action: 'renameTab', title });
      } catch (error) {
        deps.warn('rename the tab', error);
      }
    deps.focus();
  };

  /** An item of a menu chosen: a place of Settings, the layouts' submenu, or the registry's action. */
  const choose = (item: HelpMenuItem): void => {
    if (item.id === 'link:settings') return deps.navigate(TERMINAL_SETTINGS_HASH);
    if (item.id === 'link:shortcuts') return deps.navigate(SHORTCUTS_HASH);
    deps.focus();
    deps.run(item.id);
  };

  const onModuleEvent = (event: ModuleEvent): void => {
    if (event.name === 'menu-command') {
      const { id, x, y } = event.detail;
      if (id === 'layouts') {
        const box = canvasBox();
        set({ layouts: { x: (box?.left ?? 0) + x, y: (box?.top ?? 0) + y }, menu: false, sheet: false });
        return;
      }
      deps.run(id);
      return;
    }
    if (event.name === 'tab-rename-request') {
      const box = canvasBox();
      const { tab, title, x, y, width } = event.detail;
      set({ rename: { tab, title, x: (box?.left ?? 0) + x, y: (box?.top ?? 0) + y, width } });
    }
  };

  undo.push(deps.settings.subscribe(apply));
  undo.push(deps.keys.subscribe?.(apply) ?? (() => undefined));

  const Layer = (): ReactElement | null => {
    const now = useSyncExternalStore(store.subscribe, store.current);
    const settings = useSyncExternalStore(deps.settings.subscribe, deps.settings.current);
    const toldNow = useSyncExternalStore(told.subscribe, told.current);
    if (!now.ready) return null;
    const key = helpKey();
    return (
      <>
        {toldNow === false && (
          <div className="terminal-line" role="status" data-terminal-line="help">
            <p>
              {richText(TERMINAL_TEXT.help.firstTime(), {
                help: (
                  <button
                    type="button"
                    className="terminal-help-inline"
                    aria-label={SHORTCUTS_TEXT.commands.terminalHelp}
                    onClick={open}>
                    ?
                  </button>
                ),
                keys: <kbd>{key}</kbd>,
              })}
            </p>
            <button
              type="button"
              className="terminal-dismiss"
              aria-label={TERMINAL_TEXT.layout.dismiss}
              title={TERMINAL_TEXT.layout.dismiss}
              onClick={() => told.dismiss()}>
              ×
            </button>
          </div>
        )}
        {settings.showToolbar && (
          <Toolbar
            helpKey={key}
            menuOpen={now.menu}
            items={() => actionsMenu(input())}
            layouts={() => layoutItems(input())}
            onHelp={open}
            onMenu={on => set({ menu: on, sheet: false, layouts: null })}
            onChoose={choose}
            onMenuClosed={why => {
              if (why !== 'escape') deps.focus();
            }}
          />
        )}
        {now.sheet && (
          <HelpSheet
            sheet={helpSheet(input())}
            onClose={() => {
              set({ sheet: false });
              deps.focus();
            }}
            onSettings={() => {
              set({ sheet: false });
              deps.navigate(TERMINAL_SETTINGS_HASH);
            }}
            onShortcuts={() => {
              set({ sheet: false });
              deps.navigate(SHORTCUTS_HASH);
            }}
            {...(deps.introduction && {
              onIntroduction: () => {
                set({ sheet: false });
                deps.introduction?.();
              },
            })}
          />
        )}
        {now.layouts && (
          <HelpMenu
            label={TERMINAL_TEXT.help.layout}
            items={layoutItems(input())}
            place={{ at: now.layouts }}
            onChoose={choose}
            onClose={why => {
              set({ layouts: null });
              if (why !== 'chosen') deps.focus();
            }}
          />
        )}
        {now.rename && (
          <RenameTab key={now.rename.tab} request={now.rename} onDone={title => renamed(now.rename!, title)} />
        )}
      </>
    );
  };

  return {
    element: <Layer />,
    open,
    rename,
    started(loaded) {
      module = loaded;
      apply();
      set({ ready: true });
      offer();
    },
    onModuleEvent,
    shown(on) {
      shownNow = on;
      if (!on) closeAll();
      offer();
    },
    dispose() {
      for (const step of undo.splice(0)) step();
      listeners.clear();
    },
  };
};
