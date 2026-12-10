/**
 * The editor page (in the main page's iframe): runs the wasm editor, hands it what the main page sends (two texts, one
 * side, the language, a swap, which side the user may edit; for the Projects section, two texts with their hunks, one
 * file alone, the file or its diff, a line or a hunk to bring into view; how each editor indents and shows its text) and
 * reads a side back when asked; the module compares —
 * on a request, and by itself after the user's edits. It follows the theme through chrome.storage itself. Only
 * messages from the extension's own parent page are taken; every answer to a request carries the request's id.
 *
 * What happens on the canvas but belongs to the main page goes up to it (shared/viewerProtocol.ts): a drag of files
 * entering the editor (gpui-web would swallow the drop: it cancels drops on its canvas), a drop that reached the
 * editor anyway, the main page's shortcuts (⌘S would otherwise open the browser's "Save page"), and Tab leaving the
 * editor — at once from a read-only side, after Escape from one being edited, where Tab indents. While the main page
 * has a modal open this page takes no focus, and otherwise only while its frame holds the keyboard, a press lands in it
 * or the main page asks — never by the module's own doing (focusGuard.ts).
 *
 * The strip of the editor's buttons on the main page runs the editor's commands here (`viewer/command`): this page takes
 * the focus, as a key pressed in it would have it — given back to the element that last had the keyboard here
 * (gpui-web's text input, which loses it when a press on the main page takes the focus away) — and the module runs
 * gpui-kit's action; what a Copy or Cut writes is
 * caught and handed up for the main page to write (clipboardCapture.ts). What the sides offer the commands goes up
 * whenever the module says it changed (`viewer/standing`).
 */
import './viewer.css';
import { captureClipboardWrites } from './clipboardCapture';
import { behindModal, guardFocus, mayTakeKeyboard } from './focusGuard';
import { reportUnlessLeaving, watchPageLife } from './pageLife';
import { VIEWER_TEXT } from './text';
import { createDebug } from '@extension/logger';
import { loadThemeSource } from '@extension/theme/sources';
import { collectDrop } from '@src/compare/files';
import { highlighter } from '@src/highlighter';
import { startLanguage } from '@src/i18n/boot';
import { installChromeDiagnostics } from '@src/shared/diagnostics/install';
import { listenTaps } from '@src/shared/taps';
import { applyTheme, watchTheme } from '@src/shared/theme/store';
import { chordOf, isMac, isToViewer, sameChord } from '@src/shared/viewerProtocol';
import type { ReviewController, Side, ThemeArgs } from '@extension/review-wasm';
import type { ResolvedTheme } from '@extension/theme';
import type { FromViewer, KeyChord, ToViewer } from '@src/shared/viewerProtocol';

const debug = createDebug('extension:viewer');

// The editor page's records, and what nobody caught here, wait in the session area for the companion (src/shared/
// diagnostics): this page is a frame of its own, apart from the Projects page that holds the connection.
installChromeDiagnostics('viewer', window, window);

const toParent = (message: FromViewer): void => {
  if (window.parent !== window) window.parent.postMessage(message, location.origin);
};

// gpui-kit's built-in defaults need no theme file; any other theme goes to the editor with its gpui-kit file (D9: the
// same JSON the React pages' variables were generated from), loaded on first use.
const themeArgs = async (theme: ResolvedTheme): Promise<ThemeArgs> => ({
  dark: theme.dark,
  name: theme.builtIn ? undefined : theme.name,
  json: await loadThemeSource(theme),
});

/** The side under a point of the page: the editors split it in two halves. */
const sideAt = (x: number): Side => (x < window.innerWidth / 2 ? 'old' : 'new');

// The page's language (the person's choice, else the browser's): the placeholder says it in that language once known.
let failed = false;
const language = startLanguage({ area: chrome.storage.local, win: window, root: document.documentElement })
  .catch(error => debug.warn('pick the language', error))
  .then(() => {
    const placeholder = document.getElementById('placeholder');
    if (placeholder && !placeholder.hidden && !failed) placeholder.textContent = VIEWER_TEXT.loading;
  });

// First, before the module can focus anything: no focus while the main page has a modal open, and none the module
// takes by itself — only while the frame holds the keyboard, a press lands in it, or the main page asks (`asking`);
// otherwise it would take the keyboard from whatever the person is doing on the main page (focusGuard.ts).
let asked = false;
const modal = behindModal(window);
const may = mayTakeKeyboard(window, () => asked);
guardFocus(window, () => modal() || !may());
/** Runs what the main page asked for that gives this page the keyboard. */
const asking = <T>(run: () => T): T => {
  asked = true;
  try {
    return run();
  } finally {
    asked = false;
  }
};
// Whether the page is going away: a load it interrupts is not the editor's failure (pageLife.ts).
const life = watchPageLife(window);

// The element that last had the keyboard on this page (gpui-web's text input): a strip's command gives the keys back to
// it, as a press into the editor would. Its own focus goes when a press on the main page takes the focus away.
let keyTarget: HTMLElement | null = null;
document.addEventListener(
  'focusin',
  event => {
    if (event.target instanceof HTMLElement && event.target !== document.body) keyTarget = event.target;
  },
  true,
);
const takeKeyboard = (): void =>
  asking(() => {
    window.focus();
    const active = document.activeElement;
    if ((!active || active === document.body) && keyTarget?.isConnected) keyTarget.focus({ preventScroll: true });
  });

const main = async (): Promise<void> => {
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
        // The main page asks: this page takes the keyboard now; the module's own focus follows on its next frame, while
        // the frame holds it.
        return asking(() => {
          window.focus();
          c.setEditable(message.side, message.editable, true);
        });
      case 'viewer/focus':
        return asking(() => {
          window.focus();
          c.focusSide(message.side);
        });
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
            copied = captureClipboardWrites(navigator.clipboard, () => c.runCommand(side, command));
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
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent || !isToViewer(event.data)) return;
    if (controller) handle(controller, event.data);
    else early.push(event.data);
  });

  // A drag of files over the canvas: the main page puts its drop targets over the editor, and the next events go to
  // them. A drop that lands here before they cover it is handed up as it is.
  window.addEventListener(
    'dragenter',
    event => {
      if (event.dataTransfer?.types.includes('Files') || event.dataTransfer?.types.includes('text/plain'))
        toParent({ type: 'viewer/drag' });
    },
    true,
  );
  window.addEventListener('dragover', event => event.preventDefault(), true);
  window.addEventListener(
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
    requestAnimationFrame(() => {
      asksFocus = false;
      const side = controller?.focusedSide() ?? null;
      if (side === null || side === focusedSide) return;
      focusedSide = side;
      toParent({ type: 'viewer/focused', side });
    });
  };
  for (const event of ['pointerdown', 'pointerup', 'keyup', 'focusin', 'message'])
    window.addEventListener(event, tellFocus, true);

  // The keys that belong to the main page, and Tab out of the editor. Captured before gpui-web's own listener.
  const mac = isMac();
  // When Escape was last pressed; never at first. (0 would count as "just now" for a Tab in the page's first two
  // seconds, whose event times start at 0: Tab then left a side being edited instead of indenting.)
  let escapedAt = -Infinity;
  window.addEventListener(
    'keydown',
    event => {
      const chord = chordOf(event, mac);
      if (shortcuts.some(s => sameChord(s, chord))) {
        event.preventDefault();
        event.stopPropagation();
        toParent({ type: 'viewer/key', chord, side: controller?.focusedSide() ?? null });
        return;
      }
      if (event.key === 'Escape') {
        escapedAt = event.timeStamp;
        return;
      }
      if (event.key !== 'Tab' || event.metaKey || event.ctrlKey || event.altKey || !controller) return;
      const side = controller.focusedSide();
      // Tab indents a side being edited, unless it comes right after Escape.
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
  listenTaps(window, mac, chord => {
    if (shortcuts.some(s => sameChord(s, chord)))
      toParent({ type: 'viewer/key', chord, side: controller?.focusedSide() ?? null });
  });

  // Theme files load asynchronously: only the latest choice reaches the editor.
  let current: ResolvedTheme | null = null;
  let latest = 0;
  await watchTheme({ area: chrome.storage.local, onChanged: chrome.storage.onChanged, win: window }, ({ theme }) => {
    applyTheme(document.documentElement, theme);
    current = theme;
    const ticket = ++latest;
    themeArgs(theme)
      .then(args => {
        if (ticket === latest) controller?.setTheme(args);
      })
      .catch(error => toParent({ type: 'viewer/error', message: `theme ${theme.name}: ${String(error)}` }));
  });

  const fontSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const startTicket = latest;
  const initial = await themeArgs(current!);
  // Which build of the module, and what it needs on this page: the highlighter's composition root (src/highlighter).
  const started = await highlighter.start(
    { dark: initial.dark, themeName: initial.name, themeJson: initial.json, fontSize },
    {
      life,
      // A grammar file of the mixed highlighter build: the main page notes it; the text stays plain without it.
      onGrammar: event => toParent({ type: 'viewer/grammar', ...event }),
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
  (window as Window & { devtabSideText?(side: Side): string }).devtabSideText = side => started.sideText(side);
  for (const message of early) handle(started, message);
  early = [];
  // A choice made while the module was loading.
  if (latest !== startTicket) started.setTheme(await themeArgs(current!));
};

// A start that fails because the page is going away (a reload or a close while the module is still arriving aborts
// its load) is not reported: it is not the editor's failure, and Chrome would record it as the extension's error.
main().catch(error =>
  reportUnlessLeaving(error, life, () => {
    debug.error('start', error);
    failed = true;
    void language.then(() => {
      const placeholder = document.getElementById('placeholder');
      if (placeholder) placeholder.textContent = VIEWER_TEXT.failed;
    });
    toParent({ type: 'viewer/error', message: String(error) });
  }),
);
