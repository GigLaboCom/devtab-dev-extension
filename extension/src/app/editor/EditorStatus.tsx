/**
 * The status bar under an editor (a project's file, a scratch, a file opened from the system), as IDEs have it: on the
 * left where the caret stands — "Ln 12, Col 5" — with what the selections hold ("3 cursors", "(42 selected, 3
 * lines)"); on the right the file's line ends, its encoding and its language. Display only: none of it is a button.
 * ./status.ts says where each value comes from. Before the editor has said where its caret is, the position is left
 * out; in a diff it is the side's that has the keyboard, and the line ends and the encoding are the right side's where that is
 * the file on disk — a comparison of two old versions has none.
 *
 * One row of small muted text; on a narrow pane it wraps instead of cutting a value off (the layout rule of +5 %
 * width, every language).
 */
import { encodingName, selectionParts } from './status';
import { EDITOR_TEXT } from './text';
import type { FileFormat } from './status';
import type { Caret } from '@extension/review-wasm';
import type { ReactElement } from 'react';

export interface EditorStatusProps {
  /** The caret of the side shown alone, or in a diff of the one with the keyboard; null before the editor said. */
  caret: Caret | null;
  /** The file's form on disk; null: not a file (nothing said of it). */
  format: FileFormat | null;
  /** The language's name as the page shows it; null: none said. */
  language: string | null;
}

export const EditorStatus = ({ caret, format, language }: EditorStatusProps): ReactElement => {
  const T = EDITOR_TEXT.status;
  const parts = caret ? selectionParts(caret) : null;
  return (
    <footer className="kit-editor-status" aria-label={T.label} data-editor-status="">
      {caret && parts && (
        <span className="kit-editor-status-group">
          <span
            className="kit-editor-status-item"
            data-status="position"
            title={T.positionTitle({ line: caret.line, column: caret.column })}>
            {T.position({ line: caret.line, column: caret.column })}
          </span>
          {parts.cursors !== null && (
            <span className="kit-editor-status-item" data-status="cursors">
              {T.cursors(parts.cursors)}
            </span>
          )}
          {parts.chars !== null && (
            <span className="kit-editor-status-item" data-status="selected">
              {parts.lines !== null
                ? T.selectedLines({ chars: parts.chars, lines: parts.lines })
                : T.selected(parts.chars)}
            </span>
          )}
        </span>
      )}
      <span className="kit-editor-status-group kit-editor-status-end">
        {format && (
          <>
            <span className="kit-editor-status-item" data-status="line-ending" title={T.lineEndingTitle}>
              {format.lineEnding === 'crlf' ? 'CRLF' : format.lineEnding === 'lf' ? 'LF' : T.mixed}
            </span>
            <span className="kit-editor-status-item" data-status="encoding" title={T.encodingTitle}>
              {format.bom ? T.withBom(encodingName(format.encoding)) : encodingName(format.encoding)}
            </span>
          </>
        )}
        {language && (
          <span className="kit-editor-status-item" data-status="language">
            {language}
          </span>
        )}
      </span>
    </footer>
  );
};
