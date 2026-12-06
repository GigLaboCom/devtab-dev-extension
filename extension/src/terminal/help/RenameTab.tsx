/**
 * A tab's new name, typed in a field of the page: over the tab a double click asked it for (the module's
 * `tab-rename-request`), or under the toolbar for «Rename tab» of a menu or its key. Enter or leaving the field keeps
 * the name (an empty one gives the tab back its automatic title), Escape keeps the old one.
 */
import { TERMINAL_TEXT } from '../text';
import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';

export interface RenameRequest {
  /** The tab's number (`WorkspaceTab.tab`). */
  tab: number;
  title: string;
  /** Where the field stands, page pixels. */
  x: number;
  y: number;
  width: number;
}

export interface RenameTabProps {
  request: RenameRequest;
  onDone(title: string | null | undefined): void;
}

export const RenameTab = ({ request, onDone }: RenameTabProps): ReactElement => {
  const field = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  /** Once: Enter, Escape and the blur that follows them say it one time. */
  const finish = (title: string | null | undefined): void => {
    if (done.current) return;
    done.current = true;
    onDone(title);
  };
  const keep = (): void => finish(field.current?.value.trim() || null);
  return (
    <input
      ref={field}
      className="terminal-rename"
      data-terminal-rename={request.tab}
      aria-label={TERMINAL_TEXT.help.tabName}
      defaultValue={request.title}
      style={{ left: request.x, top: request.y, width: request.width }}
      onKeyDown={event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          keep();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          finish(undefined);
        }
      }}
      onBlur={keep}
    />
  );
};
