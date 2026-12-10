/** The status bar under an editor: the caret's position, what the selections hold, the file's line ends and encoding. */
import { EditorStatus } from './EditorStatus';
import { encodingName, selectionParts, utf16Column } from './status';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Caret } from '@extension/review-wasm';

const caret = (over: Partial<Caret> = {}): Caret => ({
  line: 12,
  column: 5,
  selectedChars: 0,
  selectedLines: 0,
  cursors: 1,
  ...over,
});
const item = (name: string): HTMLElement | null => document.querySelector(`[data-status="${name}"]`);

afterEach(cleanup);

describe('selectionParts', () => {
  it('says nothing of one caret without a selection', () => {
    expect(selectionParts(caret())).toEqual({ cursors: null, chars: null, lines: null });
  });
  it('says characters, lines only when a selection spans them, cursors only when there are several', () => {
    expect(selectionParts(caret({ selectedChars: 7 }))).toEqual({ cursors: null, chars: 7, lines: null });
    expect(selectionParts(caret({ selectedChars: 40, selectedLines: 3 }))).toEqual({
      cursors: null,
      chars: 40,
      lines: 3,
    });
    expect(selectionParts(caret({ cursors: 3, selectedChars: 9 }))).toEqual({ cursors: 3, chars: 9, lines: null });
  });
});

describe('encodingName', () => {
  it('writes encodings as IDEs do', () => {
    expect(encodingName('utf-8')).toBe('UTF-8');
    expect(encodingName('windows-1252')).toBe('Windows 1252');
    expect(encodingName('koi8-r')).toBe('KOI8-R');
  });
});

describe('utf16Column', () => {
  it('turns the visual column back into the text’s: tabs to their stops, a character of two units counted one', () => {
    expect(utf16Column('abc', 1, 4)).toBe(0);
    expect(utf16Column('abc', 4, 4)).toBe(3);
    expect(utf16Column('abc', 99, 4)).toBe(3);
    expect(utf16Column('\tab', 5, 4)).toBe(1);
    expect(utf16Column('a\tb', 6, 4)).toBe(3);
    expect(utf16Column('😀b', 2, 4)).toBe(2);
  });
});

describe('EditorStatus', () => {
  it('shows the position, the line ends, the encoding and the language', () => {
    render(
      <EditorStatus caret={caret()} format={{ lineEnding: 'crlf', encoding: 'utf-8', bom: true }} language="Rust" />,
    );
    expect(screen.getByRole('contentinfo', { name: 'Editor status' })).toBeTruthy();
    expect(item('position')?.textContent).toBe('Ln 12, Col 5');
    expect(item('line-ending')?.textContent).toBe('CRLF');
    expect(item('encoding')?.textContent).toBe('UTF-8 with BOM');
    expect(item('language')?.textContent).toBe('Rust');
    expect(item('selected')).toBeNull();
    expect(item('cursors')).toBeNull();
  });

  it('adds what the selections hold', () => {
    render(
      <EditorStatus
        caret={caret({ selectedChars: 1234, selectedLines: 3, cursors: 2 })}
        format={null}
        language={null}
      />,
    );
    expect(item('cursors')?.textContent).toBe('2 cursors');
    expect(item('selected')?.textContent).toBe('(1,234 selected, 3 lines)');
    expect(item('line-ending')).toBeNull();
    expect(item('encoding')).toBeNull();
  });

  it('a selection within one line says characters only', () => {
    render(<EditorStatus caret={caret({ selectedChars: 1 })} format={null} language={null} />);
    expect(item('selected')?.textContent).toBe('(1 selected)');
  });

  it('leaves the position out before the editor said it; mixed line ends in words', () => {
    render(
      <EditorStatus
        caret={null}
        format={{ lineEnding: 'mixed', encoding: 'windows-1252', bom: false }}
        language="Go"
      />,
    );
    expect(item('position')).toBeNull();
    expect(item('line-ending')?.textContent).toBe('Mixed line endings');
    expect(item('encoding')?.textContent).toBe('Windows 1252');
  });
});
