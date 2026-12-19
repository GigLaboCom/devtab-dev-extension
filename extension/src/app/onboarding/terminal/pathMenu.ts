/**
 * The menu of a file path in one of the person's projects, as the terminal module draws it (the introduction's picture
 * of it): the items of crates/terminal-view/src/mouse.rs `link_items` (`LinkMenu::File { image: false, place: true }`)
 * in their order, with their words from the module's group of the terminal's catalogue, and the gesture at the right
 * of each as crates/terminal-view/src/pointer/links.rs `link_menu_keys` gives it for the setting «Click a file path»
 * (`pathClick`): the setting's action — the main gesture, the other one — with ⌥ / Alt, the third — with Shift
 * (`PathAction::other`, `third`), «Show in Projects» — the fourth (D102); «Copy path» has none.
 */
import { TERMINAL_TEXT, linkGestures } from '@src/terminal/text';
import type { TerminalSettings } from '@src/terminal/settings';

type PathAction = TerminalSettings['pathClick'];

interface PathMenuRow {
  /** The module's text key (`menuOpenInEditor` …). */
  item: string;
  words: string;
  /** The gesture drawn at its right, never translated; '' for none. */
  keys: string;
}

/** The second gesture's action (`PathAction::other`). */
const other = (action: PathAction): PathAction => (action === 'reveal' ? 'editor' : 'reveal');
/** The third gesture's (`PathAction::third`): three gestures, three different actions. */
const third = (action: PathAction): PathAction => (action === 'system' ? 'editor' : 'system');

const ITEM: Record<PathAction, string> = {
  editor: 'menuOpenInEditor',
  reveal: 'menuShowInFileManager',
  system: 'menuOpenWithDefaultApp',
};

export const pathMenu = (pathClick: PathAction, mac: boolean, fileManager: string): PathMenuRow[] => {
  const M = TERMINAL_TEXT.module;
  const gestures = linkGestures(mac);
  const keyOf: Record<string, string> = {
    [ITEM[pathClick]]: gestures.main,
    [ITEM[other(pathClick)]]: gestures.other,
    [ITEM[third(pathClick)]]: gestures.third,
    menuShowInProjects: gestures.fourth,
  };
  const words: Record<string, string> = {
    menuOpenInEditor: M.menuOpenInEditor,
    menuOpenWithDefaultApp: M.menuOpenWithDefaultApp,
    menuShowInProjects: M.menuShowInProjects,
    menuShowInFileManager: M.menuShowInFileManager(fileManager),
    menuCopyPath: M.menuCopyPath,
  };
  return [
    'menuOpenInEditor',
    'menuOpenWithDefaultApp',
    'menuShowInProjects',
    'menuShowInFileManager',
    'menuCopyPath',
  ].map(item => ({ item, words: words[item]!, keys: keyOf[item] ?? '' }));
};
