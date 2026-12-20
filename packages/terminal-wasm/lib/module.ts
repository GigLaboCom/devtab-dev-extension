/**
 * The typed face of the terminal module: JSON in and out, events parsed. Built over the module's raw exports
 * (`TerminalGlue`) so it is tested without the wasm; `loadTerminalModule` (host.ts) hands it the real ones.
 */
import type {
  GlyphReportItem,
  ModuleAction,
  ModuleEvent,
  ModuleLayout,
  ModuleOptions,
  ModuleStats,
  LinkOptions,
  OptionsUpdate,
  PathAnswer,
  PaneBinding,
  PaneEnded,
  PaneMarks,
  WorkspaceState,
} from './types';

/** The module's exports as wasm-bindgen makes them (crates/terminal-wasm/src/lib.rs). */
export interface TerminalGlue {
  start: (options: string, onEvent: (name: string, detail: string) => void) => void;
  set_options: (options: string) => void;
  layout_load: (layout: string) => string;
  layout_dump: () => string;
  act: (action: string) => string;
  state: () => string;
  pane_bind: (pane: number, binding?: string | null) => void;
  pane_feed: (pane: number, bytes: Uint8Array, now: number) => boolean;
  pane_reset: (pane: number) => void;
  pane_take_replies: (pane: number) => Uint8Array;
  pane_modes: (pane: number) => number;
  pane_selection: (pane: number) => string | undefined;
  pane_ended: (pane: number, ended?: string | null) => void;
  pane_text: (pane: number) => string;
  tick: (now: number) => boolean;
  notice: (text?: string | null) => void;
  stats: () => string;
  glyph_report: (text: string) => string;
  // Step 21: links.
  set_links: (options: string) => void;
  link_modifier: (held: boolean, alternate: boolean, third: boolean, fourth?: boolean) => void;
  pane_link_resolved: (pane: number, request: number, answer?: string | null) => void;
  // Step 25: a program's call for attention.
  pane_replay: (pane: number, replay: boolean) => void;
  pane_marks: (pane: number, marks?: string | null) => void;
  // D94: the code font.
  set_code_font: (family: string, bytes?: Uint8Array | null) => void;
}

export interface TerminalModule {
  /** Starts the module on the page: one terminal per page. Events come after the call that caused them returned. */
  start(options: ModuleOptions, onEvent: (event: ModuleEvent) => void): void;
  setOptions(update: OptionsUpdate): void;
  layoutLoad(layout: ModuleLayout): { panes: number[] };
  layoutDump(): ModuleLayout;
  act(action: ModuleAction): unknown;
  state(): WorkspaceState;
  paneBind(pane: number, binding: PaneBinding | null): void;
  /** The program's output with the page's clock (ms); whether a synchronized update is still open. */
  paneFeed(pane: number, bytes: Uint8Array, now: number): boolean;
  paneReset(pane: number): void;
  /** What the terminal owes the program: answers to its queries, for the session's input. */
  paneTakeReplies(pane: number): Uint8Array;
  paneModes(pane: number): number;
  paneSelection(pane: number): string | null;
  paneEnded(pane: number, ended: PaneEnded | null): void;
  paneText(pane: number): string;
  /** The page's clock; `true` — call again: a synchronized update is still open. */
  tick(now: number): boolean;
  notice(text: string | null): void;
  stats(): ModuleStats;
  /** How each character of `text` (blanks left out) is drawn. */
  glyphReport(text: string): GlyphReportItem[];
  /** Which links the module finds and what the gesture does with a path (step 21). */
  setLinks(options: LinkOptions): void;
  /** The link gesture's modifier held or let go, with ⌥ / Alt (the second gesture) or not, with Shift (the third),
   * with both (the fourth, Projects: D102). */
  linkModifier(held: boolean, alternate: boolean, third: boolean, fourth: boolean): void;
  /** The answer to a `link-probe` (null: it could not be told). */
  paneLinkResolved(pane: number, request: number, answer: PathAnswer | null): void;
  /** The pane's output is a replay of what the companion kept: its signals are read, no `pane-signal` is sent. */
  paneReplay(pane: number, replay: boolean): void;
  /** What the pane and its tab show of the attention it needs (null: nothing). */
  paneMarks(pane: number, marks: PaneMarks | null): void;
  /**
   * The family the terminal draws with (D94): one the module has inside (JetBrains Mono), or one whose TTF / OTF
   * `bytes` come with it. Before `start` it waits for the window; after, the cells are measured again on the next
   * frame. Ligatures stay off. Throws for a family the module has no file of.
   */
  setCodeFont(family: string, bytes?: Uint8Array): void;
}

/** An event as the module sends it: its name and its detail as JSON. */
export const parseEvent = (name: string, detail: string): ModuleEvent =>
  ({ name, detail: detail ? JSON.parse(detail) : {} }) as ModuleEvent;

export const createTerminalModule = (glue: TerminalGlue): TerminalModule => ({
  start: (options, onEvent) => glue.start(JSON.stringify(options), (name, detail) => onEvent(parseEvent(name, detail))),
  setOptions: update => glue.set_options(JSON.stringify(update)),
  layoutLoad: layout => JSON.parse(glue.layout_load(JSON.stringify(layout))),
  layoutDump: () => JSON.parse(glue.layout_dump()),
  act: action => JSON.parse(glue.act(JSON.stringify(action))),
  state: () => JSON.parse(glue.state()),
  paneBind: (pane, binding) => glue.pane_bind(pane, binding === null ? null : JSON.stringify(binding)),
  paneFeed: (pane, bytes, now) => glue.pane_feed(pane, bytes, now),
  paneReset: pane => glue.pane_reset(pane),
  paneTakeReplies: pane => glue.pane_take_replies(pane),
  paneModes: pane => glue.pane_modes(pane),
  paneSelection: pane => glue.pane_selection(pane) ?? null,
  paneEnded: (pane, ended) => glue.pane_ended(pane, ended === null ? null : JSON.stringify(ended)),
  paneText: pane => glue.pane_text(pane),
  tick: now => glue.tick(now),
  notice: text => glue.notice(text),
  stats: () => JSON.parse(glue.stats()),
  glyphReport: text => JSON.parse(glue.glyph_report(text)),
  setLinks: options => glue.set_links(JSON.stringify(options)),
  linkModifier: (held, alternate, third, fourth) => glue.link_modifier(held, alternate, third, fourth),
  paneLinkResolved: (pane, request, answer) =>
    glue.pane_link_resolved(pane, request, answer === null ? null : JSON.stringify(answer)),
  paneReplay: (pane, replay) => glue.pane_replay(pane, replay),
  paneMarks: (pane, marks) => glue.pane_marks(pane, marks === null ? null : JSON.stringify(marks)),
  setCodeFont: (family, bytes) => glue.set_code_font(family, bytes ?? null),
});
