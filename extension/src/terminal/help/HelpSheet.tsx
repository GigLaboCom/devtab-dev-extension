/**
 * The terminal's cheat sheet (as tmux's `prefix ?`, VS Code's and Windows Terminal's «Keyboard shortcuts»): a panel
 * over the workspace with the actions in groups, each with its keys from the registry in force — the direct key first,
 * then «prefix, then …» — the layouts with their schemas, the marks Pro, and the quiet Pro line under it where the
 * edition leaves something out (seam `ProNotice`, place `terminal-help`). Escape, ×, or a press beside it close it,
 * and the keyboard goes back to the terminal's pane. «All shortcuts» and «Terminal settings» go to Settings; «Show the
 * introduction again» (the Terminal section's page) asks for the terminal's onboarding; «More on the site» opens the
 * site's page about the terminal in a new tab, in a build that knows the site.
 */
import { LayoutSchema } from './schemas';
import { ONBOARDING_TEXT } from '../../app/onboarding/text';
import { richText } from '../../app/start/richText';
import { ProNotice } from '../../proNotice/ProNotice';
import { docsSite } from '../../shared/companionInstall';
import { EXTERNAL } from '../../shared/productLinks';
import { SHORTCUTS_TEXT } from '../../shortcuts/text';
import { TERMINAL_TEXT } from '../text';
import { useEffect, useRef } from 'react';
import type { ProductLinks } from '../../shared/productLinks';
import type { HelpRow, HelpSheet as Sheet } from './model';
import type { ReactElement } from 'react';

const T = TERMINAL_TEXT.help;

export interface HelpSheetProps {
  sheet: Sheet;
  onClose(): void;
  onSettings(): void;
  onShortcuts(): void;
  /** «Show the introduction again»: the terminal's onboarding over the section; absent — no line. */
  onIntroduction?: (() => void) | undefined;
  /** «More on the site»: the site's page about the terminal, opened in a new tab; absent — no line. */
  siteHelp?: string | undefined;
}

const Keys = ({ keys }: { keys: readonly string[] }): ReactElement => (
  <span className="terminal-help-keys">
    {keys.map((key, i) => (
      <span key={key} className="terminal-help-key">
        {i > 0 && <span className="terminal-help-or">{T.or}</span>}
        <kbd>{key}</kbd>
      </span>
    ))}
  </span>
);

const Row = ({ row }: { row: HelpRow }): ReactElement => {
  const sentence = row.keys.length === 0;
  const words = row.command ? richText(row.words, { command: <code>{row.command}</code> }) : row.words;
  return (
    <li
      className="terminal-help-row"
      data-help-row={row.id}
      data-out={row.out || undefined}
      data-sentence={sentence || undefined}>
      <span className="terminal-help-words">
        {row.schema && <LayoutSchema preset={row.schema} />}
        <span>{words}</span>
        {row.pro && (
          <span className="terminal-help-mark" data-pro-mark={row.pro}>
            {TERMINAL_TEXT.proMark}
          </span>
        )}
      </span>
      {!sentence && <Keys keys={row.keys} />}
    </li>
  );
};

/** The site's page about the terminal, in a build that knows the site (src/shared/companionInstall.tsx `docsSite`). */
export const terminalDocsUrl = (links?: ProductLinks): string | undefined => {
  const site = docsSite(undefined, links);
  return site && `${site}/docs/terminal/`;
};

export const HelpSheet = ({
  sheet,
  onClose,
  onSettings,
  onShortcuts,
  onIntroduction,
  siteHelp = terminalDocsUrl(),
}: HelpSheetProps): ReactElement => {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // Opened: the panel has the keyboard (Escape closes it; Tab goes to its links).
  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    element.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close.current();
    };
    element.addEventListener('keydown', onKey);
    return () => element.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <div
        className="terminal-help-backdrop"
        data-help-backdrop=""
        onPointerDown={event => {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}
        onContextMenu={event => event.preventDefault()}
      />
      <div
        ref={panel}
        role="dialog"
        aria-labelledby="terminal-help-title"
        tabIndex={-1}
        className="terminal-help"
        data-terminal-help="">
        <div className="terminal-help-head">
          <h2 id="terminal-help-title">{SHORTCUTS_TEXT.commands.terminalHelp}</h2>
          <button type="button" className="terminal-dismiss" aria-label={T.close} title={T.close} onClick={onClose}>
            ×
          </button>
        </div>
        <div className="terminal-help-groups">
          {sheet.groups.map(group => (
            <section key={group.id} className="terminal-help-group" data-help-group={group.id}>
              <h3>{group.title}</h3>
              <ul>
                {group.rows.map(row => (
                  <Row key={row.id} row={row} />
                ))}
              </ul>
            </section>
          ))}
        </div>
        {sheet.someOut && (
          <p className="terminal-help-pro" data-help-pro="">
            <ProNotice feature="terminalLayoutPresets" place="terminal-help" />
          </p>
        )}
        <div className="terminal-help-links">
          <button type="button" className="terminal-link" data-help-link="shortcuts" onClick={onShortcuts}>
            {T.allShortcuts}
          </button>
          <button type="button" className="terminal-link" data-help-link="settings" onClick={onSettings}>
            {T.terminalSettings}
          </button>
          {onIntroduction && (
            <button type="button" className="terminal-link" data-help-link="introduction" onClick={onIntroduction}>
              {ONBOARDING_TEXT.replay}
            </button>
          )}
          {siteHelp && (
            <a className="terminal-link" data-help-link="site" href={siteHelp} {...EXTERNAL}>
              {T.moreOnSite}
            </a>
          )}
        </div>
      </div>
    </>
  );
};
