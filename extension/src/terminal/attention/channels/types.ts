/**
 * Seam `AttentionChannel` (AGENTS.md, "Replaceable Behavior") — where the terminal tells the person (step 25, §5.6).
 * Seven channels, each a setting: the marks on the tabs and the panes (the module's `pane_marks`, drawn by the page's
 * controller itself, ../attention.ts), and the ones here —
 *
 *   title      the count in the Chrome tab's title (`terminal/attention {on, count}` to the main page)   ./title.ts
 *   badge      the count on the toolbar button (a port to the service worker)                         ./badge.ts
 *   toast      a notification over the extension's pages (the page's own, or a BroadcastChannel's)    ./toast.ts
 *   chrome     a system notification from Chrome (Web Notifications)                                  ./chrome.ts
 *   companion  a system notification through the companion's menu bar program (`terminal.notify`)    ./companion.ts
 *   sound      two short tones (Web Audio)                                                             ./sound.ts
 *
 * One event is one message in each channel that is on; a new one of the same pane takes the old one's place. A muted
 * terminal tells none of them. The channels are made in the section's composition (../../section.tsx) from the page's
 * browser and the backend, so a test gives fakes.
 */
import type { AttentionEvent } from '../policy';
import type { NoticeWords } from '../words';

/** An event to tell, worded. */
export interface AttentionNotice {
  pane: number;
  /** The pane's session (null: none bound). */
  session: string | null;
  event: AttentionEvent;
  /** The tab's manual name, else the session's title. */
  program: string;
  /** Over the extension's pages: the program's words where it gave them, else ours. */
  page: NoticeWords;
  /** In a system notification, as the setting says. */
  system: NoticeWords;
}

export interface AttentionChannel {
  /** An event of a pane that is not muted. */
  tell?(notice: AttentionNotice): void;
  /** The pane's message is over (it is in view, muted or closed): it goes. */
  seen?(pane: number): void;
  /** The number of panes waiting (not muted) changed, and since when the oldest waits (ms since the epoch). */
  count?(count: number, since: number | null): void;
  /** A bell in a pane that is not muted (only the sound listens). */
  bell?(pane: number): void;
  dispose?(): void;
}

/** The channels the settings turn on and off, by their setting. */
export type ChannelName = 'title' | 'badge' | 'toast' | 'chrome' | 'companion' | 'sound';

export type AttentionChannels = Partial<Record<ChannelName, AttentionChannel>>;
