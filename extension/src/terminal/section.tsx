/**
 * The terminal page as the Terminal section's iframe: it follows the companion's terminal (./sectionState.ts) and
 * shows the section's state (./standIn.tsx), loads the module only for the workspace — `watch` and `allow`; in the other
 * states the page is its DOM alone, and a module once loaded stays (`allow → off → allow` loads it once) — and speaks
 * with the section over shared/terminalProtocol.ts: it says what it learned (`terminal/seen`, also kept in
 * chrome.storage.local as `terminalLastSeen` for the sidebar of every page), hands up the main page's keys
 * (`terminal/shortcut`), asks to go to Projects (`terminal/navigate`), takes the keyboard when the section opens
 * (`terminal/focus`) and selects the tab the address names (`terminal/route`; a tab chosen in the workspace goes back
 * the same way). Everything it touches comes in `SectionDeps`, so a test gives fakes.
 */
import { followSection, lastSeenOf, WORKSPACE_KINDS } from './sectionState';
import { SectionView } from './standIn';
import { chordOf, sameChord } from '../shared/keys';
import { isToTerminal } from '../shared/terminalProtocol';
import { behindModal } from '../viewer/focusGuard';
import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import type { ConnectionStatus } from '../projects/backend';
import type { KeyChord } from '../shared/keys';
import type { FromTerminal, TerminalLastSeen } from '../shared/terminalProtocol';
import type { TerminalBackend } from './backend/types';
import type { SectionFollower, SectionState } from './sectionState';
import type { SectionActions } from './standIn';
import type { ModuleAction, ModuleEvent, WorkspaceState } from '@extension/terminal-wasm';
import type { ReactElement } from 'react';

/** The edition's `terminalSwitchInPage`, followed while the page is open. */
export interface SwitchInPage {
  current(): boolean;
  subscribe(listener: () => void): () => void;
}

/** What the section's page needs of the module once it is loaded: its actions and its state. */
export interface SectionModule {
  act(action: ModuleAction): unknown;
  state(): WorkspaceState;
}

export interface SectionDeps {
  backend: TerminalBackend;
  /** The connection's start (the follower listens first). */
  start: () => Promise<ConnectionStatus>;
  switchInPage: SwitchInPage;
  /** Loads and starts the module on the page; called once, the first time the workspace is shown. */
  startModule: () => Promise<SectionModule>;
  /** A message to the section (the parent's window, the extension's origin). */
  post: (message: FromTerminal) => void;
  /** Keeps what the page learned (chrome.storage.local, `terminalLastSeen`). */
  keep: (seen: TerminalLastSeen) => void;
  /** The page's clipboard writer, from a click. */
  write: (text: string) => Promise<void>;
  /** Where the section's DOM goes. */
  root: HTMLElement;
  /** The page's window: the section's messages and the keys. */
  win: Window & typeof globalThis;
  /** The window the section's messages come from (the parent; null for a page opened by its address). */
  parent: Window | null;
  /** The placeholder goes: the state is known, and it is not the workspace's (whose module takes it away itself). */
  hidePlaceholder: () => void;
  mac: boolean;
  /** For reports: what could not be done (the module's refusal of an action of a later step, say). */
  warn?: (what: string, error: unknown) => void;
}

export interface TerminalSection {
  follower: SectionFollower;
  /** Each event of the module (main.ts passes them on): a tab chosen in the workspace goes to the address. */
  onModuleEvent(event: ModuleEvent): void;
  dispose(): void;
}

const Root = ({
  follower,
  switchInPage,
  actions,
}: {
  follower: SectionFollower;
  switchInPage: SwitchInPage;
  actions: SectionActions;
}): ReactElement | null => {
  const state = useSyncExternalStore(follower.subscribe, follower.current);
  const pro = useSyncExternalStore(switchInPage.subscribe, switchInPage.current);
  return <SectionView state={state} switchInPage={pro} workspaceEmpty actions={actions} />;
};

export const startSection = (deps: SectionDeps): TerminalSection => {
  const follower = followSection(deps.backend, deps.start);
  const warn = deps.warn ?? (() => undefined);
  let keys: readonly KeyChord[] = [];
  let module: SectionModule | null = null;
  let loading: Promise<SectionModule> | null = null;
  /** The tab the address names (1-based), selected once the module is there. */
  let wantedTab: number | null = null;
  /** The workspace's tab last told to the section or taken from it (1-based). */
  let toldTab: number | null = null;
  let lastSeen = '';

  const selectTab = (): void => {
    if (!module || wantedTab === null) return;
    const index = wantedTab - 1;
    wantedTab = null;
    try {
      if (index !== module.state().activeTab && index < module.state().tabs.length) {
        toldTab = index + 1;
        module.act({ action: 'selectTab', index });
      }
    } catch (error) {
      warn('select the tab the address names', error);
    }
  };

  const shown = (state: SectionState): void => {
    deps.win.document.body.toggleAttribute('data-workspace', WORKSPACE_KINDS.has(state.kind));
    deps.win.document.body.dataset['section'] = state.kind;
    if (state.kind !== 'waiting' && !WORKSPACE_KINDS.has(state.kind)) deps.hidePlaceholder();
    if (WORKSPACE_KINDS.has(state.kind) && !loading) {
      loading = deps.startModule();
      loading.then(
        loaded => {
          module = loaded;
          try {
            toldTab = loaded.state().activeTab + 1;
          } catch (error) {
            warn('read the workspace', error);
          }
          selectTab();
        },
        error => warn('start the terminal module', error),
      );
    }
    const seen = lastSeenOf(state, deps.backend.offer());
    const said = JSON.stringify(seen);
    if (seen && said !== lastSeen) {
      lastSeen = said;
      deps.keep(seen);
      deps.post({ type: 'terminal/seen', ...seen });
    }
  };
  shown(follower.current());
  const undoState = follower.subscribe(shown);

  const actions: SectionActions = {
    openProjects: () => deps.post({ type: 'terminal/navigate', hash: '#/projects' }),
    setPosition: position => deps.backend.setPosition(position),
    pageSessions: async () => {
      const state = await follower.read();
      return state ? state.sessions.filter(s => s.origin === 'page' && s.state === 'running').length : 0;
    },
    copy: text => deps.write(text),
    newTerminal: () => undefined,
  };

  const focus = (): void => {
    if (behindModal(deps.win)()) return;
    deps.win.focus();
    const target =
      deps.root.querySelector<HTMLElement>('button:not([disabled])') ??
      deps.win.document.querySelector<HTMLElement>('body > canvas');
    target?.focus();
  };

  const onMessage = (event: MessageEvent): void => {
    if (deps.parent === null || event.source !== deps.parent || event.origin !== deps.win.location.origin) return;
    const data: unknown = event.data;
    if (!isToTerminal(data)) return;
    switch (data.type) {
      case 'terminal/route':
        if (data.tab !== null && data.tab !== toldTab) {
          wantedTab = data.tab;
          selectTab();
        }
        return;
      case 'terminal/keys':
        keys = data.keys;
        return;
      case 'terminal/focus':
        focus();
        return;
      case 'terminal/command':
      // The terminal's commands run on its sessions and panes, which come with a later step: none is offered yet.
    }
  };
  // Before the module's own handlers: a key of the main page goes up, not into the terminal.
  const onKey = (event: KeyboardEvent): void => {
    if (keys.length === 0 || event.isComposing) return;
    const chord = chordOf(event, deps.mac);
    if (!keys.some(key => sameChord(key, chord))) return;
    event.preventDefault();
    event.stopPropagation();
    deps.post({ type: 'terminal/shortcut', chord });
  };
  deps.win.addEventListener('message', onMessage);
  deps.win.addEventListener('keydown', onKey, true);

  const react = createRoot(deps.root);
  react.render(<Root follower={follower} switchInPage={deps.switchInPage} actions={actions} />);

  return {
    follower,
    onModuleEvent(event) {
      if (!module || (event.name !== 'layout-changed' && event.name !== 'ready')) return;
      try {
        const tab = module.state().activeTab + 1;
        if (tab !== toldTab) {
          toldTab = tab;
          deps.post({ type: 'terminal/route', tab });
        }
      } catch (error) {
        warn('read the workspace', error);
      }
    },
    dispose() {
      undoState();
      follower.dispose();
      deps.win.removeEventListener('message', onMessage);
      deps.win.removeEventListener('keydown', onKey, true);
      react.unmount();
    },
  };
};
