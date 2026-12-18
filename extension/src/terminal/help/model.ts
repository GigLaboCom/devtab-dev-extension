/**
 * What the terminal's help shows, as data: the cheat sheet's groups and the menus' items (the actions menu «⌄» and the
 * page's items of a pane's menu), built from the registry of actions (../keys/actions.ts), the keys in force (the
 * shortcuts' registry with the person's own keys), the edition and the settings. Nothing here is written by hand that
 * the registry knows: a key the person changed in Settings → Shortcuts is the key shown.
 *
 * An item behind a condition of the edition (the ready-made layouts, keeping a closed pane's session and reopening it,
 * bringing back a closed Chrome tab's sessions, the notifications of step 25 and muting them) carries the mark Pro in
 * every edition; where the edition leaves it out it is also `out` — drawn dimmed, and choosing it says the quiet Pro
 * line instead of acting.
 *
 * Pure: no React, no DOM (the tests build it as the page does).
 */
import { afterKeyLabel, joinedKeys } from './keys';
import { keyLabel } from '../../shared/keyLabels';
import { isLayoutAction, TERMINAL_ACTIONS, terminalActionTitle } from '../keys/actions';
import { TERMINAL_TEXT } from '../text';
import type { KeyChord } from '../../shared/keys';
import type { LayoutPreset, TerminalActionDefinition } from '../keys/actions';
import type { TerminalEdition } from '../section';
import type { TerminalSettings } from '../settings';

const T = TERMINAL_TEXT.help;

/** The keys in force: direct, and after the prefix (`KeysSource`). */
export interface HelpKeys {
  direct: ReadonlyMap<string, KeyChord>;
  after: ReadonlyMap<string, KeyChord>;
}

/** The condition of the edition an item is behind. */
export type ProCondition = keyof TerminalEdition;

export interface HelpInput {
  keys: HelpKeys;
  edition: TerminalEdition;
  whenClosed: TerminalSettings['whenClosed'];
  mac: boolean;
  /** Whether the focused pane's notifications are muted (step 25): «Unmute notifications» then. */
  muted?: boolean;
}

export type HelpGroupId = 'prefix' | 'panes' | 'tabs' | 'layouts' | 'sessions' | 'clipboard' | 'font' | 'help';

export interface HelpRow {
  /** The action's id (`terminal:split-right`), or a sentence's (`note:exit`). */
  id: string;
  words: string;
  /** The direct key first, then «prefix, then …»; none for a sentence. */
  keys: string[];
  /** The condition of the edition it is behind (the mark Pro), if any. */
  pro: ProCondition | null;
  /** The edition leaves it out: dimmed. */
  out: boolean;
  /** A ready-made layout's schema. */
  schema?: LayoutPreset | 'next';
  /** A sentence with the command it names (`exit`), drawn as code. */
  command?: string;
}

export interface HelpGroup {
  id: HelpGroupId;
  title: string;
  rows: HelpRow[];
}

export interface HelpSheet {
  groups: HelpGroup[];
  /** Some item is out of this edition: the quiet Pro line goes under the sheet. */
  someOut: boolean;
}

// ---- The registry -----------------------------------------------------------------------------------------------------
const byId = new Map(TERMINAL_ACTIONS.map(action => [action.id, action]));
const definition = (id: string): TerminalActionDefinition => {
  const found = byId.get(id);
  if (!found) throw new Error(`no terminal action ${id}`);
  return found;
};

/** The condition of the edition an action is behind, if any. */
export const proOf = (id: string): ProCondition | null => {
  const found = byId.get(id);
  if (!found) return null;
  if (isLayoutAction(found)) return 'terminalLayoutPresets';
  if (found.run.kind === 'reopen-closed' || found.run.kind === 'detach-pane') return 'terminalKeepOnClose';
  if (found.run.kind === 'mute') return 'terminalAttention';
  return null;
};

const outOf = (pro: ProCondition | null, edition: TerminalEdition): boolean => pro !== null && !edition[pro];

/** A ready-made layout's preset, by its action's id. */
const presetOf = (id: string): LayoutPreset | 'next' | undefined => {
  const run = byId.get(id)?.run;
  return run?.kind === 'module' && run.action.action === 'layout' ? run.action.preset : undefined;
};

/** The terminal's own words for an action where the palette's would repeat «terminal» (`New tab`, `Grid`). */
const SHORT: Readonly<Record<string, () => string>> = {
  'terminal:prefix': () => T.words.prefix,
  'terminal:new-tab': () => T.words.newTab,
  'terminal:close-tab': () => T.words.closeTab,
  'terminal:rename-tab': () => T.words.renameTab,
  'terminal:sessions': () => T.words.sessions,
  'terminal:copy': () => T.words.copy,
  // The pane's menu's words: the sheet says the item the person finds there.
  'terminal:copy-one-line': () => TERMINAL_TEXT.module.menuCopyOneLine,
  'terminal:font-bigger': () => T.words.fontBigger,
  'terminal:font-smaller': () => T.words.fontSmaller,
  'terminal:font-reset': () => T.words.fontReset,
  'terminal:palette': () => T.words.palette,
  'terminal:layout-next': () => T.words.layoutNext,
  'terminal:layout-even-horizontal': () => T.words.layoutEvenHorizontal,
  'terminal:layout-even-vertical': () => T.words.layoutEvenVertical,
  'terminal:layout-main-horizontal': () => T.words.layoutMainHorizontal,
  'terminal:layout-main-vertical': () => T.words.layoutMainVertical,
  'terminal:layout-tiled': () => T.words.layoutTiled,
};

/** The words of an action in the terminal's own help: the registry's name, or the shorter one above. */
export const actionWords = (id: string): string => SHORT[id]?.() ?? terminalActionTitle(definition(id));

/** The ready-made layouts in the registry's order, then «Next layout». */
const LAYOUT_IDS: readonly string[] = [
  ...TERMINAL_ACTIONS.filter(a => isLayoutAction(a) && a.id !== 'terminal:layout-next').map(a => a.id),
  'terminal:layout-next',
];

// ---- The keys ---------------------------------------------------------------------------------------------------------
/** «prefix, then %». */
const afterText = (key: string): string => T.afterPrefix(key);

/** The keys of one action or of several said as one row: the direct key first, then «prefix, then …». */
export const rowKeys = (ids: readonly string[], keys: HelpKeys, mac: boolean): string[] => {
  const direct = joinedKeys(
    ids.map(id => keys.direct.get(id)),
    chord => keyLabel(chord, mac),
  );
  const after = joinedKeys(
    ids.map(id => keys.after.get(id)),
    chord => afterKeyLabel(chord, mac),
  );
  return [...(direct ? [direct] : []), ...(after ? [afterText(after)] : [])];
};

/** One key for a menu's item: the direct key, else the prefix's and the key after it (`⌃⇧Space %`); empty: none. */
export const menuKey = (id: string, keys: HelpKeys, mac: boolean): string => {
  const direct = keys.direct.get(id);
  if (direct) return keyLabel(direct, mac);
  const after = keys.after.get(id);
  if (!after) return '';
  const prefix = keys.direct.get('terminal:prefix');
  const key = afterKeyLabel(after, mac);
  return prefix ? `${keyLabel(prefix, mac)} ${key}` : key;
};

// ---- The cheat sheet ---------------------------------------------------------------------------------------------------
export const helpSheet = ({ keys, edition, whenClosed, mac }: HelpInput): HelpSheet => {
  const row = (id: string, words = actionWords(id), together: readonly string[] = [id]): HelpRow => {
    const pro = proOf(id);
    const schema = presetOf(id);
    return {
      id,
      words,
      keys: rowKeys(together, keys, mac),
      pro,
      out: outOf(pro, edition),
      ...(schema && { schema }),
    };
  };
  const note = (id: string, words: string, pro: ProCondition | null = null, command?: string): HelpRow => ({
    id: `note:${id}`,
    words,
    keys: [],
    pro,
    out: outOf(pro, edition),
    ...(command && { command }),
  });
  const keeps = edition.terminalKeepOnClose && whenClosed === 'keep';
  const directions = ['left', 'right', 'up', 'down'];
  // No key by default: until the person gives it one, a sentence says where it is and what it does.
  const oneLine = row('terminal:copy-one-line');
  const copyOneLine = oneLine.keys.length > 0 ? oneLine : { ...oneLine, words: T.copyOneLine };
  // D102: the pane's menu from the keys — Shift+F10, fixed, then any key the person gave it.
  const menuRow = row('terminal:open-menu');
  const openMenu = { ...menuRow, keys: [mac ? '⇧F10' : 'Shift+F10', ...menuRow.keys] };
  const groups: HelpGroup[] = [
    {
      id: 'prefix',
      title: T.groups.prefix,
      rows: [row('terminal:prefix', actionWords('terminal:prefix')), note('prefix', T.prefixLine)],
    },
    {
      id: 'panes',
      title: T.groups.panes,
      rows: [
        row('terminal:split-right'),
        row('terminal:split-down'),
        note('half', T.splitHalf),
        row('terminal:close-pane'),
        row('terminal:end-pane'),
        note('exit', T.exit(), null, 'exit'),
        row(
          'terminal:focus-left',
          T.focus,
          directions.map(d => `terminal:focus-${d}`),
        ),
        row('terminal:next-pane', T.stepPane, ['terminal:next-pane', 'terminal:previous-pane']),
        row(
          'terminal:resize-left',
          T.resize,
          directions.map(d => `terminal:resize-${d}`),
        ),
        row('terminal:zoom'),
        row('terminal:clear'),
      ],
    },
    {
      id: 'tabs',
      title: T.groups.tabs,
      rows: [
        row('terminal:new-tab'),
        row('terminal:close-tab'),
        row('terminal:next-tab', T.stepTab, ['terminal:next-tab', 'terminal:previous-tab']),
        row(
          'terminal:tab-1',
          T.selectTab,
          Array.from({ length: 9 }, (_, i) => `terminal:tab-${i + 1}`),
        ),
        row('terminal:rename-tab'),
        note('rename', T.renameHint),
      ],
    },
    {
      id: 'layouts',
      title: T.groups.layouts,
      rows: LAYOUT_IDS.map(id => row(id)),
    },
    {
      id: 'sessions',
      title: T.groups.sessions,
      rows: [
        keeps ? note('closing', T.closingKeeps, 'terminalKeepOnClose') : note('closing', T.closingEnds),
        ...(keeps ? [] : [note('keep', T.keepSessions, 'terminalKeepOnClose')]),
        row('terminal:reopen-closed'),
        row('terminal:detach-pane'),
        row('terminal:sessions'),
        note('restore', T.restore, 'terminalRestoreAfterClose'),
        // Step 25: the notifications and muting a pane's.
        note('attention', T.attention, 'terminalAttention'),
        row('terminal:mute'),
      ],
    },
    {
      id: 'clipboard',
      title: T.groups.clipboard,
      rows: [
        row('terminal:copy'),
        copyOneLine,
        {
          id: 'paste',
          words: T.paste,
          keys: [mac ? TERMINAL_TEXT.pasteKeys.mac : TERMINAL_TEXT.pasteKeys.other],
          pro: null,
          out: false,
        },
        note('drag', T.drag(mac)),
        // Steps 21 and 22: the links of the output, an image's path.
        note('links', T.links(mac)),
        openMenu,
      ],
    },
    {
      id: 'font',
      title: T.groups.font,
      rows: [row('terminal:font-bigger'), row('terminal:font-smaller'), row('terminal:font-reset')],
    },
    {
      id: 'help',
      title: T.groups.help,
      rows: [row('terminal:help'), row('terminal:palette')],
    },
  ];
  return { groups, someOut: groups.some(group => group.rows.some(r => r.out)) };
};

/** Every action of the registry the sheet names (its rows and the rows said together). */
export const actionsInSheet = (sheet: HelpSheet): Set<string> => {
  const ids = new Set<string>();
  for (const group of sheet.groups)
    for (const r of group.rows) {
      if (!r.id.startsWith('terminal:')) continue;
      ids.add(r.id);
      for (const id of TOGETHER[r.id] ?? []) ids.add(id);
    }
  return ids;
};

/** The actions a row says together with its own. */
const TOGETHER: Readonly<Record<string, readonly string[]>> = {
  'terminal:focus-left': ['terminal:focus-right', 'terminal:focus-up', 'terminal:focus-down'],
  'terminal:resize-left': ['terminal:resize-right', 'terminal:resize-up', 'terminal:resize-down'],
  'terminal:next-pane': ['terminal:previous-pane'],
  'terminal:next-tab': ['terminal:previous-tab'],
  'terminal:tab-1': Array.from({ length: 8 }, (_, i) => `terminal:tab-${i + 2}`),
};

// ---- The menus --------------------------------------------------------------------------------------------------------
export interface HelpMenuItem {
  /** An action's id, `layouts` (the ready-made layouts' submenu), or a link: `link:settings`, `link:shortcuts`. */
  id: string;
  words: string;
  key: string;
  pro: ProCondition | null;
  out: boolean;
  /** A line above it. */
  line?: boolean;
  /** It opens the layouts' submenu. */
  more?: boolean;
  schema?: LayoutPreset | 'next';
}

/** The submenu «Layout ▸»: the five layouts, each with its schema, then «Next layout». */
export const layoutItems = ({ keys, edition, mac }: Omit<HelpInput, 'whenClosed'>): HelpMenuItem[] =>
  LAYOUT_IDS.map(id => {
    const pro = proOf(id);
    const schema = presetOf(id);
    return {
      id,
      words: actionWords(id),
      key: menuKey(id, keys, mac),
      pro,
      out: outOf(pro, edition),
      ...(schema && { schema }),
      ...(id === 'terminal:layout-next' && { line: true }),
    };
  });

const layoutsItem = (edition: TerminalEdition, line = false): HelpMenuItem => ({
  id: 'layouts',
  words: T.layout,
  key: '',
  pro: 'terminalLayoutPresets',
  out: !edition.terminalLayoutPresets,
  more: true,
  ...(line && { line }),
});

/** «Mute notifications», or «Unmute notifications» when the focused pane is muted (the module's menu's words). */
const muteWords = (muted: boolean | undefined): string =>
  muted ? TERMINAL_TEXT.module.menuUnmute : TERMINAL_TEXT.module.menuMute;

/** The actions menu «⌄»: every action a person looks for, each with its key. */
export const actionsMenu = ({ keys, edition, mac, muted }: Omit<HelpInput, 'whenClosed'>): HelpMenuItem[] => {
  const item = (id: string, line = false): HelpMenuItem => {
    const pro = proOf(id);
    return {
      id,
      words: actionWords(id),
      key: menuKey(id, keys, mac),
      pro,
      out: outOf(pro, edition),
      ...(line && { line }),
    };
  };
  const link = (id: 'link:settings' | 'link:shortcuts', words: string): HelpMenuItem => ({
    id,
    words,
    key: '',
    pro: null,
    out: false,
  });
  return [
    item('terminal:new-tab'),
    item('terminal:split-right'),
    item('terminal:split-down'),
    item('terminal:close-pane'),
    item('terminal:end-pane'),
    item('terminal:close-tab'),
    item('terminal:zoom'),
    layoutsItem(edition, true),
    item('terminal:reopen-closed', true),
    item('terminal:detach-pane'),
    { ...item('terminal:mute'), words: muteWords(muted) },
    item('terminal:sessions'),
    item('terminal:rename-tab'),
    item('terminal:clear'),
    item('terminal:font-bigger', true),
    item('terminal:font-smaller'),
    item('terminal:font-reset'),
    item('terminal:help', true),
    link('link:settings', T.terminalSettings),
    link('link:shortcuts', T.allShortcuts),
  ];
};

/** The page's items of a pane's menu (after the module's own): split, the layouts, close, the help. */
export const paneMenu = ({ keys, edition, mac }: Omit<HelpInput, 'whenClosed'>): HelpMenuItem[] => {
  const item = (id: string, line = false): HelpMenuItem => ({
    id,
    words: actionWords(id),
    key: menuKey(id, keys, mac),
    pro: null,
    out: false,
    ...(line && { line }),
  });
  return [
    item('terminal:split-right'),
    item('terminal:split-down'),
    layoutsItem(edition),
    item('terminal:close-pane'),
    item('terminal:help', true),
  ];
};

/** Every action of the registry a menu reaches (the layouts' submenu with «Layout ▸»). */
export const actionsInMenus = (input: Omit<HelpInput, 'whenClosed'>): Set<string> => {
  const ids = new Set<string>();
  for (const it of [...actionsMenu(input), ...paneMenu(input), ...layoutItems(input)])
    if (it.id.startsWith('terminal:')) ids.add(it.id);
  return ids;
};
