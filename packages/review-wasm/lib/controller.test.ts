import { createReviewController, parseCaret, runModule } from './controller';
import { describe, expect, it, vi } from 'vitest';
import type { CompareRequest, DiffPayload, FileRequest, ReviewEvent, ReviewModule, SideRequest } from './types';

const request = (path: string, options?: CompareRequest['options']): CompareRequest => ({
  path,
  language: 'text',
  oldText: 'a\n',
  newText: 'b\n',
  ...(options ? { options } : {}),
});
const payload = (path: string): DiffPayload => ({ path, language: 'text', oldText: 'a\n', newText: 'b\n', hunks: [] });

const fakeModule = () => {
  const calls: string[] = [];
  const texts = { old: 'left\n', new: 'right\n' };
  let focused: string | undefined;
  const module: ReviewModule = {
    run: vi.fn(),
    set_theme: vi.fn(),
    compare_texts: json => void calls.push(`compare ${(JSON.parse(json) as CompareRequest).path}`),
    show_diff: json => void calls.push(`diff ${(JSON.parse(json) as DiffPayload).path}`),
    set_side: json => {
      const { side, text } = JSON.parse(json) as SideRequest;
      texts[side] = text;
      calls.push(`side ${side}`);
    },
    set_language: language => void calls.push(`language ${language}`),
    swap_sides: () => void calls.push('swap'),
    set_editable: (side, editable, focus) => {
      if (focus) focused = side;
      calls.push(`editable ${side} ${editable}${focus ? ' focus' : ''}`);
    },
    side_text: side => texts[side],
    mark_saved: side => void calls.push(`saved ${side}`),
    focused_side: () => focused,
    focus_side: side => void (focused = side),
    show_file: json => {
      const { path, readOnly, editor } = JSON.parse(json) as FileRequest;
      calls.push(`file ${path}${readOnly ? ' read-only' : ''}${editor ? ` ${JSON.stringify(editor)}` : ''}`);
    },
    set_mode: mode => void calls.push(`mode ${mode}`),
    reveal_line: (line, column) => void calls.push(`line ${line}${column === null ? '' : `:${column}`}`),
    reveal_hunk: index => void calls.push(`hunk ${index}`),
    set_editor_settings: (json, side) => void calls.push(`settings ${side ?? 'both'} ${json}`),
    run_command: (side, command) => void calls.push(`command ${side} ${command}`),
    paste_text: (side, text) => void calls.push(`paste ${side} ${JSON.stringify(text)}`),
    set_completion: json => void calls.push(`completion ${json}`),
    completion_answer: (id, json) => void calls.push(`answer ${id} ${json}`),
    set_navigation: json => void calls.push(`navigation ${json}`),
    go_to_declaration: side => void calls.push(`declaration ${side}`),
    set_blame: json => void calls.push(`blame ${json}`),
    selected_lines: side => (side === 'new' ? '{"start":2,"end":5}' : 'nonsense'),
    set_code_font: (family, bytes, ligatures, size) =>
      void calls.push(`font ${family} ${bytes?.length ?? 'inside'} ${ligatures} ${size ?? 'theme'}`),
    set_root_font_size: size => void calls.push(`rem ${size}`),
  };
  return { module, calls };
};

const shownDetail = JSON.stringify({
  path: 'src/lib.rs',
  changes: 4,
  added: 17,
  removed: 6,
  lineDiffer: 'histogram',
  compareMs: 0.4,
  updateMs: 1.2,
  cause: 'edit',
  sides: {
    old: { editable: false, modified: false, empty: false },
    new: { editable: true, modified: true, empty: false },
  },
});

describe('createReviewController', () => {
  it('holds the last request until the first frame, then sends it once', () => {
    const { module, calls } = fakeModule();
    const c = createReviewController(module);
    c.compare(request('one'));
    c.showDiff(payload('two'));
    c.compare(request('three'));
    expect(calls).toEqual([]);
    expect(c.ready).toBe(false);
    c.onModuleEvent('first-frame', '');
    expect(c.ready).toBe(true);
    expect(calls).toEqual(['compare three']);
    c.onModuleEvent('first-frame', '');
    expect(calls).toEqual(['compare three']);
  });

  it('keeps the calls made before the first frame in order; a full comparison drops what waited before it', () => {
    const { module, calls } = fakeModule();
    const c = createReviewController(module);
    c.setLanguage('python');
    c.compare(request('texts'));
    c.setSide({ side: 'new', text: 'x\n' });
    c.setEditable('new', true, true);
    c.swap();
    c.setLanguage('rust');
    expect(calls).toEqual([]);
    expect(() => c.sideText('old')).toThrow('side_text: the editor has not drawn its first frame yet');
    expect(c.focusedSide()).toBeNull();
    c.onModuleEvent('first-frame', '');
    expect(calls).toEqual(['compare texts', 'side new', 'editable new true focus', 'swap', 'language rust']);
    expect(c.sideText('new')).toBe('x\n');
    expect(c.focusedSide()).toBe('new');
    c.markSaved('new', 'x\n');
    c.focusSide('old');
    expect(calls.at(-1)).toBe('saved new');
    expect(c.focusedSide()).toBe('old');
  });

  it('shows one file as a full replacement, and keeps a mode switch and reveals after it in order', () => {
    const { module, calls } = fakeModule();
    const c = createReviewController(module);
    c.compare(request('dropped'));
    c.showFile({ path: 'src/main.rs', language: 'rust', text: 'fn main() {}\n', readOnly: true });
    c.setMode('diff');
    c.revealHunk(0);
    c.revealLine(3);
    c.revealLine(4, 2);
    expect(calls).toEqual([]);
    c.onModuleEvent('first-frame', '');
    expect(calls).toEqual(['file src/main.rs read-only', 'mode diff', 'hunk 0', 'line 3', 'line 4:2']);
    const events: ReviewEvent[] = [];
    const d = createReviewController(fakeModule().module, { onEvent: e => events.push(e) });
    d.onModuleEvent('shown', JSON.stringify({ path: 'a', changes: 0, added: 0, removed: 0, mode: 'file' }));
    expect(events[0]?.name === 'shown' && events[0].shown.mode).toBe('file');
  });

  it('sends editor settings in order after a replacement; one sent before the replacement goes with what waited', () => {
    const { module, calls } = fakeModule();
    const c = createReviewController(module);
    c.setEditorSettings({ indentSize: 8 });
    c.showFile({
      path: 'main.go',
      language: 'go',
      text: '\tx\n',
      readOnly: false,
      editor: { indentStyle: 'tab', indentSize: 4 },
    });
    c.setEditorSettings({ indentStyle: 'space' }, 'new');
    c.onModuleEvent('first-frame', '');
    expect(calls).toEqual([
      'file main.go {"indentStyle":"tab","indentSize":4}',
      'settings new {"indentStyle":"space"}',
    ]);
    c.setEditorSettings({ softWrap: true, fontSize: null });
    expect(calls.at(-1)).toBe('settings both {"softWrap":true,"fontSize":null}');
  });

  it('lets a request made while the first frame is reported win over the one that waited', () => {
    const { module, calls } = fakeModule();
    const c: ReturnType<typeof createReviewController> = createReviewController(module, {
      onEvent: event => {
        if (event.name === 'first-frame') c.compare(request('newer'));
      },
    });
    c.compare(request('older'));
    c.onModuleEvent('first-frame', '');
    expect(calls).toEqual(['compare newer']);
  });

  it('sends straight away once ready: two texts with their options, or ready hunks', () => {
    const { module, calls } = fakeModule();
    const sent = vi.spyOn(module, 'compare_texts');
    const c = createReviewController(module);
    c.onModuleEvent('first-frame', '');
    c.compare(request('four', { lineDiffer: 'myers' }));
    c.showDiff(payload('five'));
    expect(calls).toEqual(['compare four', 'diff five']);
    expect(JSON.parse(sent.mock.calls[0][0])).toEqual({
      path: 'four',
      language: 'text',
      oldText: 'a\n',
      newText: 'b\n',
      options: { lineDiffer: 'myers' },
    });
  });

  it('passes the counts of a shown comparison on, with each side and what caused it', () => {
    const events: ReviewEvent[] = [];
    const c = createReviewController(fakeModule().module, { onEvent: e => events.push(e) });
    c.onModuleEvent('first-frame', '');
    c.onModuleEvent('shown', shownDetail);
    c.onModuleEvent('shown', JSON.stringify({ path: 'p', changes: 0, added: 0, removed: 0 }));
    const unmodified = { editable: false, modified: false, empty: false };
    expect(events).toEqual([
      { name: 'first-frame' },
      {
        name: 'shown',
        shown: {
          path: 'src/lib.rs',
          changes: 4,
          added: 17,
          removed: 6,
          lineDiffer: 'histogram',
          compareMs: 0.4,
          updateMs: 1.2,
          cause: 'edit',
          sides: { old: unmodified, new: { editable: true, modified: true, empty: false } },
          mode: 'diff',
        },
      },
      {
        name: 'shown',
        shown: {
          path: 'p',
          changes: 0,
          added: 0,
          removed: 0,
          lineDiffer: null,
          compareMs: null,
          updateMs: null,
          cause: 'request',
          sides: { old: unmodified, new: unmodified },
          mode: 'diff',
        },
      },
    ]);
  });

  it('runs a command or a paste only once the editor has drawn, and lets the module’s refusal through', () => {
    const { module, calls } = fakeModule();
    const c = createReviewController(module);
    expect(() => c.runCommand('new', 'undo')).toThrow('run_command: the editor has not drawn its first frame yet');
    expect(() => c.pasteText('new', 'x')).toThrow('paste_text');
    c.onModuleEvent('first-frame', '');
    c.runCommand('old', 'selectAll');
    c.pasteText('new', 'a\nb');
    expect(calls).toEqual(['command old selectAll', 'paste new "a\\nb"']);
    const refusing = createReviewController({
      ...module,
      run_command: () => {
        throw 'undo: the new side is read-only';
      },
    });
    refusing.onModuleEvent('first-frame', '');
    expect(() => refusing.runCommand('new', 'undo')).toThrow();
  });

  it('passes the standing on as flags and reports one it cannot read', () => {
    const onError = vi.fn();
    const events: ReviewEvent[] = [];
    const c = createReviewController(fakeModule().module, { onError, onEvent: e => events.push(e) });
    c.onModuleEvent(
      'standing',
      JSON.stringify({
        old: { editable: false, empty: true, selection: false },
        new: { editable: true, empty: false, selection: true, text: 'never read' },
      }),
    );
    expect(events).toEqual([
      {
        name: 'standing',
        standing: {
          old: { editable: false, empty: true, selection: false },
          new: { editable: true, empty: false, selection: true },
        },
      },
    ]);
    c.onModuleEvent('standing', '{"old": {}}');
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('reports what the module refuses instead of throwing, and ignores unknown events', () => {
    const onError = vi.fn();
    const events: ReviewEvent[] = [];
    const module: ReviewModule = {
      ...fakeModule().module,
      set_theme: vi.fn(),
      compare_texts: () => {
        throw 'compare_texts: unknown lineDiffer "nope"; built in: histogram, myers';
      },
      show_diff: () => {
        throw new Error('show_diff: invalid type');
      },
    };
    const c = createReviewController(module, { onError, onEvent: e => events.push(e) });
    c.setTheme({ dark: true });
    expect(module.set_theme).toHaveBeenCalledWith(true, undefined, undefined);
    c.onModuleEvent('first-frame', '');
    c.compare(request('bad', { lineDiffer: 'nope' }));
    c.showDiff(payload('bad'));
    expect(onError.mock.calls.map(([e]) => String(e))).toEqual([
      'compare_texts: unknown lineDiffer "nope"; built in: histogram, myers',
      'Error: show_diff: invalid type',
    ]);
    c.onModuleEvent('shown', 'not json');
    expect(onError).toHaveBeenCalledTimes(3);
    c.onModuleEvent('error', 'theme json: expected value');
    c.onModuleEvent('unknown', '');
    expect(events).toEqual([{ name: 'first-frame' }, { name: 'error', message: 'theme json: expected value' }]);
  });

  it('keeps the completion options given before the first frame through a replacement and applies them first', () => {
    const { module, calls } = fakeModule();
    const c = createReviewController(module);
    c.setCompletion({ level: 'off' });
    c.setCompletion({ level: 'words', labels: { keyword: 'keyword' } });
    c.compare(request('a.rs'));
    // Nothing reaches the module before the first frame; the latest options win.
    expect(calls).toEqual([]);
    c.onModuleEvent('first-frame', '');
    expect(calls).toEqual(['completion {"level":"words","labels":{"keyword":"keyword"}}', 'compare a.rs']);
    // Afterwards straight through.
    c.setCompletion({ level: 'off' });
    expect(calls.at(-1)).toBe('completion {"level":"off"}');
  });

  it('passes the questions of level 2 on and the answers back', () => {
    const { module, calls } = fakeModule();
    const events: ReviewEvent[] = [];
    const onError = vi.fn();
    const c = createReviewController(module, { onEvent: e => events.push(e), onError });
    // An answer before the first frame has no question to answer.
    c.answerCompletion(1, ['x']);
    c.onModuleEvent('first-frame', '');
    c.onModuleEvent(
      'completion-request',
      JSON.stringify({ id: 7, side: 'new', kind: 'names', prefix: 'ite', line: 3, column: 5, language: 'rust' }),
    );
    c.onModuleEvent(
      'completion-request',
      JSON.stringify({ id: 9, side: 'new', kind: 'paths', prefix: './s', line: 0, column: 9, language: 'tsx' }),
    );
    c.onModuleEvent('completion-cancel', '{"id":7}');
    c.onModuleEvent('completion-request', '{"id":8}');
    // A question of a kind the page does not know is unreadable too.
    c.onModuleEvent(
      'completion-request',
      JSON.stringify({ id: 10, side: 'new', kind: 'types', prefix: 'a', line: 0, column: 1, language: 'rust' }),
    );
    expect(events.slice(1)).toEqual([
      {
        name: 'completion-request',
        request: { id: 7, side: 'new', kind: 'names', prefix: 'ite', line: 3, column: 5, language: 'rust' },
      },
      {
        name: 'completion-request',
        request: { id: 9, side: 'new', kind: 'paths', prefix: './s', line: 0, column: 9, language: 'tsx' },
      },
      { name: 'completion-cancel', id: 7 },
    ]);
    expect(onError).toHaveBeenCalledTimes(2);
    c.answerCompletion(8, ['itemCount', 'items']);
    expect(calls).toEqual(['answer 8 ["itemCount","items"]']);
  });

  it('keeps the navigation options given before the first frame, and passes the names followed on', () => {
    const { module, calls } = fakeModule();
    const events: ReviewEvent[] = [];
    const onError = vi.fn();
    const c = createReviewController(module, { onEvent: e => events.push(e), onError });
    c.setNavigation({ declarations: true });
    c.showFile({ path: 'a.ts', language: 'typescript', text: 'x\n', readOnly: false });
    // The key needs the editor drawn.
    expect(() => c.goToDeclaration('new')).toThrow(/first frame/);
    expect(calls).toEqual([]);
    c.onModuleEvent('first-frame', '');
    expect(calls).toEqual(['navigation {"declarations":true}', 'file a.ts']);
    c.goToDeclaration('new');
    c.setNavigation({ declarations: false });
    expect(calls.slice(2)).toEqual(['declaration new', 'navigation {"declarations":false}']);
    c.onModuleEvent(
      'declaration-request',
      JSON.stringify({ side: 'new', name: 'computeTotal', line: 4, column: 11, language: 'typescript' }),
    );
    c.onModuleEvent(
      'declaration-request',
      JSON.stringify({ side: 'new', name: '', line: 0, column: 0, language: 'x' }),
    );
    c.onModuleEvent('declaration-request', '{"side":"middle"}');
    expect(events.slice(1)).toEqual([
      {
        name: 'declaration-request',
        request: { side: 'new', name: 'computeTotal', line: 4, column: 11, language: 'typescript' },
      },
    ]);
    expect(onError).toHaveBeenCalledTimes(2);
  });

  it('sends a blame after the file it is for, passes the commit clicked on, and reads the selected lines', () => {
    const { module, calls } = fakeModule();
    const events: ReviewEvent[] = [];
    const c = createReviewController(module, { onEvent: e => events.push(e) });
    const blame = {
      text: 'x\n',
      commits: [{ id: 'abc1234', label: 'you · now', tip: 'Fix', age: 0 }],
      lines: [0, null],
    };
    c.showFile({ path: 'a.ts', language: 'typescript', text: 'x\n', readOnly: false });
    c.setBlame(blame);
    expect(() => c.selectedLines('new')).toThrow(/first frame/);
    c.onModuleEvent('first-frame', '');
    expect(calls).toEqual(['file a.ts', `blame ${JSON.stringify(blame)}`]);
    c.setBlame(null);
    expect(calls.at(-1)).toBe('blame null');
    c.onModuleEvent('blame-commit', '{"id":"abc1234"}');
    c.onModuleEvent('blame-commit', '{"id":""}');
    c.onModuleEvent('blame-commit', 'nonsense');
    expect(events.slice(1)).toEqual([{ name: 'blame-commit', id: 'abc1234' }]);
    expect(c.selectedLines('new')).toEqual({ start: 2, end: 5 });
    expect(() => c.selectedLines('old')).toThrow();
  });
});

describe('parseCaret', () => {
  it('reads both sides and keeps the numbers in their bounds', () => {
    const side = { line: 2, column: 9, selectedChars: 4, selectedLines: 0, cursors: 1 };
    expect(parseCaret(JSON.stringify({ old: side, new: side }))).toEqual({ old: side, new: side });
    expect(parseCaret(JSON.stringify({ old: {}, new: { line: 0, cursors: 0 } }))).toEqual({
      old: { line: 1, column: 1, selectedChars: 0, selectedLines: 0, cursors: 1 },
      new: { line: 1, column: 1, selectedChars: 0, selectedLines: 0, cursors: 1 },
    });
    expect(parseCaret('{"old":{}}')).toBeNull();
    expect(parseCaret('not json')).toBeNull();
  });
});

describe('the code font (D94)', () => {
  it('goes to the module before run(), out of its JSON, and a refusal does not stop the start', () => {
    const { module, calls } = fakeModule();
    const order: string[] = [];
    const onError = vi.fn();
    const started = {
      run: (json: string) => void order.push(`run ${json}`),
      set_code_font: (family: string, bytes: Uint8Array | undefined) => {
        order.push(`font ${family} ${bytes?.length}`);
        if (family === 'Comic Mono') throw 'set_code_font: the module has no font "Comic Mono"';
      },
    };
    runModule(started, { dark: true, codeFont: { family: 'Hack', bytes: new Uint8Array(3), ligatures: false } });
    runModule(started, { dark: false, codeFont: { family: 'Comic Mono', ligatures: true } }, { onError });
    runModule(started, { dark: false });
    expect(order).toEqual([
      'font Hack 3',
      'run {"dark":true}',
      'font Comic Mono undefined',
      'run {"dark":false}',
      'run {"dark":false}',
    ]);
    expect(onError).toHaveBeenCalledTimes(1);
    const c = createReviewController(module);
    c.setCodeFont({ family: 'Fira Code', bytes: new Uint8Array(5), ligatures: true, size: 14 });
    c.setRootFontSize(18);
    expect(calls).toEqual(['font Fira Code 5 true 14', 'rem 18']);
  });
});
