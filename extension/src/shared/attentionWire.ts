/**
 * What the pages and the service worker say to each other about terminals that need attention (step 25, §5.7–5.8),
 * every way the same origin allows without a permission:
 *
 *   ATTENTION_PORT    a terminal page's port to the worker (`chrome.runtime.connect`): its count of panes with a mark
 *                     of attention, and since when its oldest one waits, at each change; the port's tab and window come
 *                     with it (`sender.tab`); the port closed — the page's count goes
 *   ATTENTION_QUERY   the toolbar menu asks the worker (`chrome.runtime.sendMessage`): the count of every page and the
 *                     Chrome tab whose mark waits longest
 *   ATTENTION_CHANNEL the `BroadcastChannel` a terminal page tells the extension's other pages on: a notification to
 *                     draw (`show`), one that is over (`seen`), and back from a page that drew it, «Go to terminal»
 *                     (`reveal`)
 *
 * Only plain data; every message is checked on arrival, anything else is dropped. The program's words in a `show` are
 * text, drawn only as `textContent`.
 */

export const ATTENTION_PORT = 'terminal-attention';
export const ATTENTION_QUERY = 'terminal-attention/query';
export const ATTENTION_CHANNEL = 'devtab-terminal-attention';

/** The toolbar button shows at most this number; above it «9+». */
export const BADGE_TEXT_MAX = 9;

/** A terminal page → the worker, over its port. */
export interface AttentionCount {
  type: 'count';
  /** Panes of the page with a mark of attention (a muted terminal's not counted). */
  count: number;
  /** When its oldest mark came (ms since the epoch), null without one. */
  since: number | null;
}

/** The worker's answer to ATTENTION_QUERY. */
export interface AttentionAnswer {
  count: number;
  /** The Chrome tab whose mark waits longest. */
  oldest: { tabId: number; windowId: number } | null;
}

/** What a notification over a page is about: the event's kind decides how long it stays. */
export type ToastKind = 'waiting' | 'finished' | 'failed' | 'message';

/** A notification to draw over a page. */
export interface ToastNotice {
  /** One per pane: a new one of the same pane takes its place. `<workspace>:<pane>`. */
  id: string;
  kind: ToastKind;
  /** The program's or the tab's name, or ours. */
  title: string;
  /** The program's words, or ours. */
  body: string;
  /** The Chrome tab of the terminal (null: unknown, «Go to terminal» only tells the terminal page). */
  tabId: number | null;
  windowId: number | null;
}

export type AttentionBroadcast =
  { type: 'show'; notice: ToastNotice } | { type: 'seen'; id: string } | { type: 'reveal'; id: string };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isId = (value: unknown): value is number | null => value === null || isCount(value);
const KINDS: readonly unknown[] = ['waiting', 'finished', 'failed', 'message'];
/** Longer texts are not ours (the page cuts its own at 64 and 240 characters). */
const TEXT_MAX = 1024;
const isText = (value: unknown): value is string => typeof value === 'string' && value.length <= TEXT_MAX;

export const isAttentionCount = (data: unknown): data is AttentionCount =>
  isObject(data) &&
  data.type === 'count' &&
  isCount(data.count) &&
  (data.since === null || (typeof data.since === 'number' && Number.isFinite(data.since)));

export const isAttentionAnswer = (data: unknown): data is AttentionAnswer =>
  isObject(data) &&
  isCount(data.count) &&
  (data.oldest === null || (isObject(data.oldest) && isCount(data.oldest.tabId) && isCount(data.oldest.windowId)));

export const isToastNotice = (data: unknown): data is ToastNotice =>
  isObject(data) &&
  isText(data.id) &&
  KINDS.includes(data.kind) &&
  isText(data.title) &&
  isText(data.body) &&
  isId(data.tabId) &&
  isId(data.windowId);

export const isAttentionBroadcast = (data: unknown): data is AttentionBroadcast => {
  if (!isObject(data)) return false;
  switch (data.type) {
    case 'show':
      return isToastNotice(data.notice);
    case 'seen':
    case 'reveal':
      return isText(data.id);
    default:
      return false;
  }
};

/** What the toolbar button shows for a count: nothing at 0, «9+» above BADGE_TEXT_MAX. */
export const badgeText = (count: number): string =>
  count <= 0 ? '' : count > BADGE_TEXT_MAX ? `${BADGE_TEXT_MAX}+` : String(count);
