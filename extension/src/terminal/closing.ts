/**
 * Before sessions end: the page's question, and the guard of the Chrome tab.
 *
 * The question is a `<dialog>` of the terminal page (its DOM, the tokens; not the module's canvas): the sentence, «End»
 * and «Cancel». It is asked only when a program runs in a session that would end and `confirmClose` is on
 * (./sessions.ts decides); Esc is «Cancel», and «Cancel» has the focus — ending a program is not the answer a stray
 * Enter gives (a destructive action is never the default button).
 *
 * The Chrome tab closing never ends a session (the page does no work on its way out), so Chrome's own «Leave site?» is
 * not asked by default: the guard sets `beforeunload` only while the predicate says so — `whenClosed: 'end'` in force,
 * `confirmClose` on and a program running in a session of the page's workspace —, for a person who chose «end» and may
 * expect the program to stop with the tab. `pagehide` does nothing, at any setting.
 */
import { TERMINAL_TEXT } from './text';

export interface CloseQuestion {
  /** Shows the question; true for «End». */
  ask(sentence: string): Promise<boolean>;
  /** Whether a question is open now (its keys are its own, not the terminal's). */
  open(): boolean;
}

export const dialogQuestion = (doc: Document): CloseQuestion => {
  let current: HTMLDialogElement | null = null;
  return {
    ask: sentence =>
      new Promise<boolean>(resolve => {
        const T = TERMINAL_TEXT.sessions;
        const dialog = doc.createElement('dialog');
        dialog.className = 'terminal-dialog';
        dialog.setAttribute('data-terminal-question', '');
        dialog.setAttribute('aria-label', sentence);
        const text = doc.createElement('p');
        text.textContent = sentence;
        const buttons = doc.createElement('div');
        buttons.className = 'terminal-dialog-actions';
        const end = doc.createElement('button');
        end.type = 'button';
        end.className = 'terminal-button';
        end.dataset['tone'] = 'primary';
        end.textContent = T.close;
        const cancel = doc.createElement('button');
        cancel.type = 'button';
        cancel.className = 'terminal-button';
        cancel.textContent = T.cancel;
        buttons.append(cancel, end);
        dialog.append(text, buttons);
        let answered = false;
        const answer = (yes: boolean): void => {
          if (answered) return;
          answered = true;
          if (dialog.open && typeof dialog.close === 'function') dialog.close();
          dialog.remove();
          if (current === dialog) current = null;
          resolve(yes);
        };
        end.addEventListener('click', () => answer(true));
        cancel.addEventListener('click', () => answer(false));
        // Esc: the dialog's `cancel`.
        dialog.addEventListener('cancel', event => {
          event.preventDefault();
          answer(false);
        });
        dialog.addEventListener('keydown', event => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          answer(false);
        });
        doc.body.append(dialog);
        current = dialog;
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
        cancel.focus();
      }),
    open: () => current !== null,
  };
};

/** The question's sentence: one program by its title, or how many panes run one. */
export const questionOf = (busy: ReadonlyArray<{ title: string }>): string =>
  busy.length === 1
    ? TERMINAL_TEXT.sessions.closePaneQuestion(busy[0]!.title)
    : TERMINAL_TEXT.sessions.closeTabQuestion(busy.length);

/** Sets `beforeunload` on the page's window while `guarded()` says so; returns the undo. */
export const guardUnload = (win: Window, guarded: () => boolean): (() => void) => {
  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    if (!guarded()) return;
    event.preventDefault();
  };
  win.addEventListener('beforeunload', onBeforeUnload);
  return () => win.removeEventListener('beforeunload', onBeforeUnload);
};
