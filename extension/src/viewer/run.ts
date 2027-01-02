/**
 * The editor page's work, apart from where it runs (main.ts: the extension's editor page; the product site's Text Diff
 * page has its own frame, packages/tools/web/src/compare/compareFrame.ts): it takes what the main page sends (two texts, one
 * side, the language, a swap, which side the user may edit; for the Projects section, two texts with their hunks, one
 * file alone, the file or its diff, a line or a hunk to bring into view; how each editor indents and shows its text),
 * hands it to the wasm editor and reads a side back when asked; the module compares — on a request, and by itself after
 * the user's edits. Only messages from the parent page of the given origin are taken; every answer to a request carries
 * the request's id.
 *
 * What happens on the canvas but belongs to the main page goes up to it (shared/viewerProtocol.ts): a drag of files
 * entering the editor (gpui-web would swallow the drop: it cancels drops on its canvas), a drop that reached the
 * editor anyway, the main page's shortcuts (⌘S would otherwise open the browser's "Save page"), and Tab leaving the
 * editor — at once from a read-only side, after Escape from one being edited, where Tab indents. While the main page
 * has a modal open this page takes no focus, and otherwise only while its frame holds the keyboard, a press lands in it
 * or the main page asks — never by the module's own doing (focusGuard.ts). The keys that stay reach the module by the
 * name it knows, whatever the keyboard layout (keyNames.ts).
 *
 * The strip of the editor's buttons on the main page runs the editor's commands here (`viewer/command`): this page takes
 * the focus, as a key pressed in it would have it — given back to the element that last had the keyboard here
 * (gpui-web's text input, which loses it when a press on the main page takes the focus away) — and the module runs
 * gpui-kit's action; what a Copy or Cut writes is caught and handed up for the main page to write
 * (clipboardCapture.ts). What the sides offer the commands goes up whenever the module says it changed
 * (`viewer/standing`).
 *
 * What differs by place is handed in (`ViewerPlace`): how the module starts (the extension's highlighter build, or the
 * module itself), where the theme comes from (the extension's storage, or the page's light or dark mode), how a message
 * goes up, what may be stored.
 */
import { captureClipboardWrites } from './clipboardCapture';
import { behindModal, guardFocus, mayTakeKeyboard } from './focusGuard';
import { nameKeys } from './keyNames';
import { collectDrop } from '@src/compare/files';
import { listenTaps } from '@src/shared/taps';
import { chordOf, isAmong, isMac, isToViewer, sameChord } from '@src/shared/viewerProtocol';
import { followLayout } from '@workspace/ui/keys';
import type {
  CodeFontArgs,
  ControllerHooks,
  ReviewController,
  RunOptions,
  Side,
  ThemeArgs,
} from '@extension/review-wasm';
import type { FromViewer, KeyChord, ToViewer } from '@src/shared/viewerProtocol';

export interface ViewerPlace {
  win: Window & typeof globalThis;
  /** The parent page's origin: only its messages are taken. */
  origin: string;
  /** A message up to the parent page. */
  toParent(message: FromViewer): void;
  /**
   * Follows the theme: `onTheme` with each one's arguments for the module (a promise: a theme's file may have to load;
   * a rejection is said to the main page) — the first before this resolves.
   */
  watchTheme(onTheme: (args: Promise<ThemeArgs>) => void): Promise<void>;
  /**
   * Follows the code font (D94) and the page's interface text size: `onFont` with each font's arguments for the module
   * (a promise: a font's file may have to load; a rejection is said to the main page and the font in force stays) — the
   * first before this resolves, and only after the page wears it (its root font size is read right after). Absent: the
   * module's own font (JetBrains Mono, no ligatures) at the page's root font size.
   */
  watchCodeFont?(onFont: (args: Promise<CodeFontArgs>) => void): Promise<void>;
  /**
   * The page's localStorage may keep whether the person's keyboard layout has Latin letters (@workspace/ui/keys): the
   * extension's page. Absent: known while the page is open, nothing is stored.
   */
  keepsLayout?: boolean;
  /** Starts the module on this page; resolves once it runs (the first frame follows). */
  start(options: RunOptions, hooks: ControllerHooks): Promise<ReviewController>;
}

/** Keys that say nothing alone: held for the key after them. */
const MODIFIERS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn']);

/** Runs the editor page; resolves with the controller once the module runs, rejects when it does not start. */
export const runViewer = async (place: ViewerPlace): Promise<ReviewController> => {
  const { win, toParent } = place;
  const document = win.document;
  /** The side under a point of the page: the editors split it in two halves. */
  const sideAt = (x: number): Side => (x < win.innerWidth / 2 ? 'old' : 'new');

  // First, before the module can focus anything: no focus while the main page has a modal open, and none the module
  // takes by itself — only while the frame holds the keyboard, a press lands in it, or the main page asks (`asking`);
  // otherwise it would take the keyboard from whatever the person is doing on the main page (focusGuard.ts).
  let asked = false;
  const modal = behindModal(win);
  const may = mayTakeKeyboard(win, () => asked);
  guardFocus(win, () => modal() || !may());
  /** Runs what the main page asked for that gives this page the keyboard. */
  const asking = <T>(run: () => T): T => {
    asked = true;
    try {
      return run();
    } finally {
      asked = false;
    }
  };

  // The element that last had the keyboard on this page (gpui-web's text input): a strip's command gives the keys back
  // to it, as a press into the editor would. Its own focus goes when a press on the main page takes the focus away. Before
  // the first press into the editor there is none yet: gpui-web's one text field on this page, else the keys go nowhere
  // (Find or Replace pressed first, or a file that opens with the keyboard, and what is typed then is lost).
  let keyTarget: HTMLElement | null = null;
  document.addEventListener(
    'focusin',
    event => {
      if (event.target instanceof win.HTMLElement && event.target !== document.body) keyTarget = event.target;
    },
    true,
  );
  const takeKeyboard = (): void =>
    asking(() => {
      win.focus();
      const active = document.activeElement;
      if (active && active !== document.body) return;
      const target = keyTarget?.isConnected ? keyTarget : document.querySelector('textarea');
      target?.focus({ preventScroll: true });
    });

  let controller: ReviewController | null = null;
  // Messages that arrive while the theme or the module is still loading, in order; the controller itself holds them
  // until the first frame.
  let early: ToViewer[] = [];
  // The module answers the latest request it was given: the controller sends at most one at a time, synchronously.
  let latestRequest: number | undefined;
  let shortcuts: KeyChord[] = [];
  const editable: Record<Side, boolean> = { old: false, new: false };

  const handle = (c: ReviewController, message: ToViewer): void => {
    switch (message.type) {
      case 'viewer/compare':
        latestRequest = message.id;
        return c.compare(message.request);
      case 'viewer/set-side': {
        latestRequest = message.id;
        // A text loaded into a side takes the module's own focus there: the side the person was in keeps it.
        const focused = c.focusedSide();
        c.setSide(message.request);
        if (focused && focused !== message.request.side) c.focusSide(focused);
        return;
      }
      case 'viewer/set-language':
        latestRequest = message.id;
        return c.setLanguage(message.language);
      case 'viewer/swap':
        latestRequest = message.id;
        [editable.old, editable.new] = [editable.new, editable.old];
        return c.swap();
      case 'viewer/mark-saved':
        latestRequest = message.id;
        return c.markSaved(message.side, message.text);
      case 'viewer/set-editable':
        editable[message.side] = message.editable;
        if (!message.focus) return c.setEditable(message.side, message.editable, false);
        // The main page asks: this page takes the keyboard now, its text field included. The module's own focus follows
        // on its next frame, but the first time the module runs it does not reach the field, and what is typed is lost.
        takeKeyboard();
        return asking(() => c.setEditable(message.side, message.editable, true));
      case 'viewer/focus':
        takeKeyboard();
        return asking(() => c.focusSide(message.side));
      case 'viewer/read':
        try {
          toParent({ type: 'viewer/text', id: message.id, side: message.side, text: c.sideText(message.side) });
        } catch (error) {
          toParent({ type: 'viewer/error', id: message.id, message: String(error) });
        }
        return;
      case 'viewer/read-selection':
        try {
          const { start, end } = c.selectedLines(message.side);
          toParent({ type: 'viewer/selection', id: message.id, side: message.side, start, end });
        } catch (error) {
          toParent({ type: 'viewer/error', id: message.id, message: String(error) });
        }
        return;
      case 'viewer/set-blame':
        return c.setBlame(message.blame);
      case 'viewer/keys':
        shortcuts = message.keys;
        return;
      case 'viewer/show-diff':
        latestRequest = message.id;
        c.showDiff(message.payload);
        // The module loads the old side last, and its focus goes there: the diff starts on the side that is edited.
        return c.focusSide('new');
      case 'viewer/show-file':
        latestRequest = message.id;
        editable.old = false;
        editable.new = !message.request.readOnly;
        return c.showFile(message.request);
      case 'viewer/set-mode':
        latestRequest = message.id;
        return c.setMode(message.mode);
      case 'viewer/reveal-line':
        return c.revealLine(message.line, message.column);
      case 'viewer/reveal-hunk':
        return c.revealHunk(message.index);
      case 'viewer/set-editor-settings':
        return c.setEditorSettings(message.settings, message.side);
      case 'viewer/set-completion':
        return c.setCompletion(message.options);
      case 'viewer/completion-answer':
        return c.answerCompletion(message.id, message.names);
      case 'viewer/set-navigation':
        return c.setNavigation(message.options);
      case 'viewer/go-to-declaration':
        // As the key pressed here: the keyboard is in this page, and in the side's editor, whose caret names the name.
        takeKeyboard();
        try {
          c.goToDeclaration(message.side);
        } catch (error) {
          toParent({ type: 'viewer/error', message: String(error) });
        }
        return;
      case 'viewer/command': {
        // As a key pressed here: the keyboard is in this page, and in the side's editor.
        takeKeyboard();
        try {
          const { side, command } = message;
          let copied: string | undefined;
          if (command === 'paste') c.pasteText(side, message.text ?? '');
          else if (command === 'copy' || command === 'cut')
            copied = captureClipboardWrites(win.navigator.clipboard, () => c.runCommand(side, command));
          else c.runCommand(side, command);
          toParent({ type: 'viewer/done', id: message.id, ...(copied !== undefined && { copied }) });
        } catch (error) {
          toParent({ type: 'viewer/error', id: message.id, message: String(error) });
        }
        return;
      }
    }
  };

  // Before the first `await`: a message that arrives while the theme or the module is still loading is kept, not lost.
  win.addEventListener('message', event => {
    if (event.origin !== place.origin || event.source !== win.parent || !isToViewer(event.data)) return;
    if (controller) handle(controller, event.data);
    else early.push(event.data);
  });

  // A drag of files over the canvas: the main page puts its drop targets over the editor, and the next events go to
  // them. A drop that lands here before they cover it is handed up as it is.
  win.addEventListener(
    'dragenter',
    event => {
      if (event.dataTransfer?.types.includes('Files') || event.dataTransfer?.types.includes('text/plain'))
        toParent({ type: 'viewer/drag' });
    },
    true,
  );
  win.addEventListener('dragover', event => event.preventDefault(), true);
  win.addEventListener(
    'drop',
    event => {
      event.preventDefault();
      if (!event.dataTransfer) return;
      const side = sideAt(event.clientX);
      void collectDrop(event.dataTransfer).then(entries => {
        if (entries.length) toParent({ type: 'viewer/drop', side, entries });
      });
    },
    true,
  );

  // Which side has the keyboard, told when it is another one: asked after whatever may have moved it — a press, a key, a
  // command of the main page — once the module has drawn (it says nothing of it by itself).
  let focusedSide: Side | null = null;
  let asksFocus = false;
  const tellFocus = (): void => {
    if (asksFocus) return;
    asksFocus = true;
    win.requestAnimationFrame(() => {
      asksFocus = false;
      const side = controller?.focusedSide() ?? null;
      if (side === null || side === focusedSide) return;
      focusedSide = side;
      toParent({ type: 'viewer/focused', side });
    });
  };
  for (const event of ['pointerdown', 'pointerup', 'keyup', 'focusin', 'message'])
    win.addEventListener(event, tellFocus, true);

  // The keys that belong to the main page, and Tab out of the editor. Captured before gpui-web's own listener, as the
  // names of the keys are (keyNames.ts) — and these after what the letters say of the layout, which is heard from the
  // keys as they come.
  const mac = isMac();
  followLayout(win, mac, place.keepsLayout);
  nameKeys(win);
  // When Escape was last pressed; never at first. (0 would count as "just now" for a Tab in the page's first two
  // seconds, whose event times start at 0: Tab then left a side being edited instead of indenting.)
  let escapedAt = -Infinity;
  win.addEventListener(
    'keydown',
    event => {
      const chord = chordOf(event, mac);
      if (isAmong(shortcuts, chord)) {
        event.preventDefault();
        event.stopPropagation();
        toParent({ type: 'viewer/key', chord, side: controller?.focusedSide() ?? null });
        return;
      }
      if (event.key === 'Escape') {
        escapedAt = event.timeStamp;
        return;
      }
      // Right after Escape means no other key since: Escape, the find bar opened again, a word, Tab — is the bar's Tab.
      if (event.key !== 'Tab' && !MODIFIERS.has(event.key)) escapedAt = -Infinity;
      if (event.key !== 'Tab' || event.metaKey || event.ctrlKey || event.altKey || !controller) return;
      const side = controller.focusedSide();
      // Tab is the module's on a side being edited — it indents, or goes between the find bar's fields — unless it comes
      // right after Escape.
      if (side && editable[side] && event.timeStamp - escapedAt > 2000) return;
      event.preventDefault();
      event.stopPropagation();
      escapedAt = -Infinity;
      const backwards = event.shiftKey;
      if (side === 'old' && !backwards) controller.focusSide('new');
      else if (side === 'new' && backwards) controller.focusSide('old');
      else toParent({ type: 'viewer/leave', backwards });
    },
    true,
  );

  // A modifier pressed twice alone (double Shift: shared/taps.ts) that the main page has bound goes up as its chord.
  listenTaps(win, mac, chord => {
    if (shortcuts.some(s => sameChord(s, chord)))
      toParent({ type: 'viewer/key', chord, side: controller?.focusedSide() ?? null });
  });

  // Theme files load asynchronously: only the latest choice reaches the editor.
  let current: Promise<ThemeArgs> | null = null;
  let latest = 0;
  await place.watchTheme(args => {
    current = args;
    const ticket = ++latest;
    args
      .then(next => {
        if (ticket === latest) controller?.setTheme(next);
      })
      .catch(error =>
        toParent({ type: 'viewer/error', message: error instanceof Error ? error.message : String(error) }),
      );
  });

  // The code font the same way: only the latest reaches the editor; the root font size follows the page's.
  const rootFontSize = (): number => parseFloat(win.getComputedStyle(document.documentElement).fontSize) || 16;
  let font: Promise<CodeFontArgs> | null = null;
  let latestFont = 0;
  let rem = rootFontSize();
  await place.watchCodeFont?.(args => {
    font = args;
    const ticket = ++latestFont;
    const size = rootFontSize();
    if (controller && size !== rem) controller.setRootFontSize(size);
    rem = size;
    args
      .then(next => {
        if (ticket === latestFont) controller?.setCodeFont(next);
      })
      .catch(error =>
        toParent({ type: 'viewer/error', message: error instanceof Error ? error.message : String(error) }),
      );
  });

  const fontSize = rem;
  const startTicket = latest;
  const startFont = latestFont;
  const initial = await current!;
  const codeFont = font ? await (font as Promise<CodeFontArgs>).catch(() => undefined) : undefined;
  const started = await place.start(
    {
      dark: initial.dark,
      themeName: initial.name,
      themeJson: initial.json,
      fontSize,
      ...(codeFont && { codeFont }),
    },
    {
      onEvent: event => {
        if (event.name === 'first-frame') {
          document.getElementById('placeholder')?.setAttribute('hidden', '');
          toParent({ type: 'viewer/ready' });
        } else if (event.name === 'standing') {
          toParent({ type: 'viewer/standing', standing: event.standing });
        } else if (event.name === 'caret') {
          toParent({ type: 'viewer/caret', caret: event.caret });
        } else if (event.name === 'completion-request') {
          // Level 2 of completion (D66): asked only while the options say `host` (a project's file, a companion with
          // the methods). The main page asks seam CompletionSource and answers with `viewer/completion-answer`.
          toParent({ type: 'viewer/completion-request', request: event.request });
        } else if (event.name === 'completion-cancel') {
          toParent({ type: 'viewer/completion-cancel', id: event.id });
        } else if (event.name === 'blame-commit') {
          toParent({ type: 'viewer/blame-commit', id: event.id });
        } else if (event.name === 'declaration-request') {
          // A name followed (D64): the main page finds where it is declared and shows it.
          toParent({ type: 'viewer/declaration-request', request: event.request });
        } else if (event.name === 'shown') {
          // The user's edit, compared once the typing paused, answers no request.
          if (event.shown.cause === 'edit') toParent({ type: 'viewer/shown', shown: event.shown });
          else if (latestRequest !== undefined)
            toParent({ type: 'viewer/shown', id: latestRequest, shown: event.shown });
        } else toParent({ type: 'viewer/error', message: event.message });
      },
      // A request the module refused (an unknown option, say): the main page shows it, so it is not logged here.
      onError: error => toParent({ type: 'viewer/error', id: latestRequest, message: String(error) }),
    },
  );
  // Handed over before the next `await`, so a message that arrives meanwhile goes after them.
  controller = started;
  // For the main page leaving this one, which cannot wait for a message's answer (useEditorFrame's `peek`).
  (win as Window & { devtabSideText?(side: Side): string }).devtabSideText = side => started.sideText(side);
  for (const message of early) handle(started, message);
  early = [];
  // A choice made while the module was loading.
  if (latest !== startTicket) started.setTheme(await current!);
  if (latestFont !== startFont && font) started.setCodeFont(await (font as Promise<CodeFontArgs>));
  if (rootFontSize() !== fontSize) started.setRootFontSize(rootFontSize());
  return started;
};
