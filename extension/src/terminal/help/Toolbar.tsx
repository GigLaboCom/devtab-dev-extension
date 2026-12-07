/**
 * The terminal's toolbar at the right of the tab strip (as VS Code's terminal and Windows Terminal put theirs): «?»,
 * the help, and «⌄», the actions menu. Each button says its name and its key in its tooltip; the module keeps that
 * end of the strip free of tabs (`ModuleOptions.stripEnd`, `TOOLBAR_PX`). The setting «Show the terminal toolbar»
 * hides it (../settings.ts `showToolbar`); the actions stay on their keys, the palette and a pane's menu then.
 *
 * It stands in a line of no height at the end of the section's row, which is the canvas's top edge however many lines
 * the section shows above the workspace. The glyphs are drawn by the style sheet; the names are the buttons' labels.
 */
import { HelpMenu } from './HelpMenu';
import { SHORTCUTS_TEXT } from '../../shortcuts/text';
import { TERMINAL_TEXT } from '../text';
import { useRef } from 'react';
import type { MenuClose } from './HelpMenu';
import type { HelpMenuItem } from './model';
import type { ReactElement } from 'react';

/** The strip's right end the toolbar takes, CSS pixels: two buttons of 24 with 4 around each. */
export const TOOLBAR_PX = 60;
/** The module's tab strip, CSS pixels (its `TAB_BAR_PX`): the toolbar's height; «Rename tab» from a menu goes under it. */
export const STRIP_PX = 30;

export interface ToolbarProps {
  /** The help's key now (the direct one, else after the prefix), for its tooltip; empty: none. */
  helpKey: string;
  menuOpen: boolean;
  items: () => readonly HelpMenuItem[];
  layouts: () => readonly HelpMenuItem[];
  onHelp(): void;
  onMenu(open: boolean): void;
  onChoose(item: HelpMenuItem): void;
  /** The menu closed without a choice: Escape gives the focus back to «⌄», anything else to the terminal. */
  onMenuClosed(why: MenuClose): void;
}

const tip = (words: string, key: string): string => (key ? `${words} (${key})` : words);

export const Toolbar = ({
  helpKey,
  menuOpen,
  items,
  layouts,
  onHelp,
  onMenu,
  onChoose,
  onMenuClosed,
}: ToolbarProps): ReactElement => {
  const actions = useRef<HTMLButtonElement>(null);
  const help = SHORTCUTS_TEXT.commands.terminalHelp;
  return (
    <div className="terminal-toolbar-anchor">
      {/* The module's pixels, not the page's tokens: the strip it leaves free is this box. */}
      <div className="terminal-toolbar" data-terminal-toolbar="" style={{ width: TOOLBAR_PX, height: STRIP_PX }}>
        <button
          type="button"
          className="terminal-toolbar-button"
          data-toolbar="help"
          aria-label={help}
          title={tip(help, helpKey)}
          onClick={onHelp}
        />
        <button
          ref={actions}
          type="button"
          className="terminal-toolbar-button"
          data-toolbar="actions"
          aria-label={TERMINAL_TEXT.help.actions}
          title={TERMINAL_TEXT.help.actions}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => onMenu(!menuOpen)}
        />
      </div>
      {menuOpen && actions.current && (
        <HelpMenu
          label={TERMINAL_TEXT.help.actions}
          items={items()}
          subItems={layouts}
          place={{ below: actions.current.getBoundingClientRect() }}
          onChoose={onChoose}
          onClose={why => {
            onMenu(false);
            if (why === 'escape') actions.current?.focus();
            if (why !== 'chosen') onMenuClosed(why);
          }}
        />
      )}
    </div>
  );
};
