/**
 * Runs a terminal action on the page: an action of the module through its `act`, or one of the page's own
 * operations (closing with a question, detaching, copying, the font, the palette — the page's steps carry them out).
 * Where the edition leaves the ready-made layouts out (`terminalLayoutPresets`, D79), a layout action calls nothing and
 * says so in the place's quiet line; splitting, the dividers and zoom work in every edition. The module knows nothing
 * of the edition and lays the panes out in both.
 */
import { isLayoutAction, TERMINAL_ACTIONS } from './actions';
import { ProNotice } from '../../proNotice/ProNotice';
import { TERMINAL_TEXT } from '../text';
import type { Edition } from '../../edition/edition';
import type { TerminalActionDefinition, TerminalOperation } from './actions';
import type { ReactNode } from 'react';

/** What the terminal's page gives an action to work with. */
export interface TerminalActionPage {
  /** The module's `act`: an action as JSON → its answer as JSON. */
  act(action: string): string;
  /** The module's `state`: the workspace as JSON (its tabs and their panes, the active tab). */
  state(): string;
  /** A line over the workspace. */
  notice(content: ReactNode): void;
  /** An operation the page carries out itself. */
  operate(operation: Exclude<TerminalOperation, { kind: 'module' }>): void;
}

const panesOfActiveTab = (state: string): number => {
  const parsed = JSON.parse(state) as { activeTab: number; tabs: Array<{ tab: number; panes: number[] }> };
  return parsed.tabs.find(t => t.tab === parsed.activeTab)?.panes.length ?? 0;
};

/** Runs the action `id`; false when no terminal action has that id. */
export const runTerminalAction = (
  id: string,
  page: TerminalActionPage,
  edition: Pick<Edition, 'terminalLayoutPresets'>,
  actions: readonly TerminalActionDefinition[] = TERMINAL_ACTIONS,
): boolean => {
  const definition = actions.find(a => a.id === id);
  if (!definition) return false;
  const { run } = definition;
  if (run.kind !== 'module') {
    page.operate(run);
    return true;
  }
  const layout = isLayoutAction(definition);
  if (layout && !edition.terminalLayoutPresets) {
    page.notice(<ProNotice feature="terminalLayoutPresets" place="terminal" />);
    return true;
  }
  const answer = JSON.parse(page.act(JSON.stringify(run.action))) as { applied?: boolean };
  // One pane: nothing to lay out, and nothing to say; several that do not fit: the line says why nothing moved.
  if (layout && answer.applied === false && panesOfActiveTab(page.state()) > 1)
    page.notice(TERMINAL_TEXT.layout.noRoom);
  return true;
};
