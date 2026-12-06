/**
 * What the page says of an event (step 25): the line on the pane and the notification over the extension's pages —
 * our words, with the program's where it gave them (they show only in our pages) — and what a system notification
 * shows, as the setting «In system notifications, show» says: only which terminal (`generic`, the product's words:
 * the title `Terminal` and a sentence naming the tab — its manual name, else the session's title; never the program's
 * OSC 0/2 title), or the program's own title and text (`program`), its words where it gave none. Titles are cut to
 * NOTICE_TITLE_MAX_CHARS, texts to NOTICE_BODY_MAX_CHARS and the pane's line to LINE_MAX_CHARS, with «…».
 */
import { TERMINAL_TEXT } from '../text';
import type { AttentionEvent } from './policy';

export const NOTICE_TITLE_MAX_CHARS = 64;
export const NOTICE_BODY_MAX_CHARS = 240;
/** The line the module draws over a pane. */
export const LINE_MAX_CHARS = 120;

export interface NoticeWords {
  title: string;
  body: string;
}

/** `text` cut to `max` characters (code points), «…» counted inside. */
export const cut = (text: string, max: number): string => {
  const points = [...text];
  return points.length <= max ? text : `${points.slice(0, max - 1).join('')}…`;
};

const T = TERMINAL_TEXT.attention;

/** Our sentence for the event on the pane and over the pages (`{program}`: the tab's or the session's name). */
export const pageSentence = (event: AttentionEvent, program: string): string => {
  switch (event.kind) {
    case 'waiting':
      return event.need === 'permission'
        ? T.waitingPermission(program)
        : event.need === 'question'
          ? T.waitingQuestion(program)
          : event.need === 'auth'
            ? T.waitingAuth(program)
            : T.waiting(program);
    case 'finished':
      return event.seconds === null ? T.finishedUnknown : T.finished(event.seconds);
    case 'failed':
      if (event.code === null) return event.seconds === null ? T.finishedUnknown : T.finished(event.seconds);
      return event.seconds === null ? T.failedUnknown(event.code) : T.failed(event.code, event.seconds);
    case 'message':
      return T.message(program);
  }
};

/** The line over the pane: our sentence, and the program's words after it. */
export const paneLine = (event: AttentionEvent, program: string): string => {
  const said = event.text ? [event.text.title, event.text.body].filter(part => part.trim() !== '').join(' — ') : '';
  const sentence = pageSentence(event, program);
  return cut(said ? `${sentence}: ${said}` : sentence, LINE_MAX_CHARS);
};

/** The notification over the extension's pages: the program's title or the name, the program's text or ours. */
export const pageWords = (event: AttentionEvent, program: string): NoticeWords => ({
  title: cut(event.text?.title.trim() || program, NOTICE_TITLE_MAX_CHARS),
  body: cut(event.text?.body.trim() || pageSentence(event, program), NOTICE_BODY_MAX_CHARS),
});

/** The product's careful words: no word of the program, the tab named. */
export const genericWords = (event: AttentionEvent, tab: string): NoticeWords => {
  const body = ((): string => {
    switch (event.kind) {
      case 'waiting':
        return event.need === 'permission'
          ? T.systemWaitingPermission(tab)
          : event.need === 'question'
            ? T.systemWaitingQuestion(tab)
            : event.need === 'auth'
              ? T.systemWaitingAuth(tab)
              : T.systemWaiting(tab);
      case 'finished':
        return event.seconds === null ? T.systemFinishedUnknown(tab) : T.systemFinished(tab, event.seconds);
      case 'failed':
        return event.code === null ? T.systemFinishedUnknown(tab) : T.systemFailed(tab, event.code);
      case 'message':
        return T.systemMessage(tab);
    }
  })();
  return { title: T.systemTitle, body: cut(body, NOTICE_BODY_MAX_CHARS) };
};

/** What a system notification shows, as the setting says. */
export const systemWords = (event: AttentionEvent, tab: string, show: 'generic' | 'program'): NoticeWords => {
  const generic = genericWords(event, tab);
  if (show === 'generic' || !event.text) return generic;
  return {
    title: cut(event.text.title.trim() || tab || generic.title, NOTICE_TITLE_MAX_CHARS),
    body: cut(event.text.body.trim() || generic.body, NOTICE_BODY_MAX_CHARS),
  };
};
