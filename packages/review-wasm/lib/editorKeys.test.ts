import { EDITOR_KEYED_COMMANDS, editorKeyOf, parseEditorKey } from './editorKeys';
import table from '../../../crates/review-view/src/editor_keys.json';
import { describe, expect, it } from 'vitest';

describe('the editor commands’ keys (the module’s one table)', () => {
  it('names exactly the commands the page knows, each on both platforms', () => {
    expect(Object.keys(table).sort()).toEqual([...EDITOR_KEYED_COMMANDS].sort());
    for (const command of EDITOR_KEYED_COMMANDS) {
      const mac = editorKeyOf(command, true);
      expect(mac.mod || mac.other).toBe(true);
      expect(editorKeyOf(command, false).mod).toBe(true);
    }
  });

  it('reads gpui’s notation as a page’s chord', () => {
    expect(parseEditorKey('cmd-shift-z', true)).toEqual({ key: 'z', mod: true, shift: true });
    expect(parseEditorKey('ctrl-y', false)).toEqual({ key: 'y', mod: true, shift: false });
    expect(parseEditorKey('cmd-[', true)).toEqual({ key: '[', mod: true, shift: false });
    expect(editorKeyOf('redo', true)).toEqual({ key: 'z', mod: true, shift: true });
    expect(editorKeyOf('redo', false)).toEqual({ key: 'y', mod: true, shift: false });
    expect(editorKeyOf('find', false)).toEqual({ key: 'f', mod: true, shift: false });
    // The same Ctrl+H on both; on a Mac it is not the command modifier.
    expect(editorKeyOf('replace', true)).toEqual({ key: 'h', mod: false, shift: false, other: true });
    expect(editorKeyOf('replace', false)).toEqual({ key: 'h', mod: true, shift: false });
  });
});
