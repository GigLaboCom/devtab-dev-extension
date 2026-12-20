// Types of the module's wasm-bindgen JS (pkg/terminal_wasm.js, built with --no-typescript): the exports of
// crates/terminal-wasm/src/lib.rs and the init function. Every export throws a string when the module refuses a call.
declare module '*/pkg/terminal_wasm.js' {
  const init: (options?: { module_or_path?: string | URL | Request }) => Promise<unknown>;
  export default init;
  export const start: (options: string, onEvent: (name: string, detail: string) => void) => void;
  export const set_options: (options: string) => void;
  export const layout_load: (layout: string) => string;
  export const layout_dump: () => string;
  export const act: (action: string) => string;
  export const state: () => string;
  export const pane_bind: (pane: number, binding?: string | null) => void;
  export const pane_feed: (pane: number, bytes: Uint8Array, now: number) => boolean;
  export const pane_reset: (pane: number) => void;
  export const pane_take_replies: (pane: number) => Uint8Array;
  export const pane_modes: (pane: number) => number;
  export const pane_selection: (pane: number) => string | undefined;
  export const pane_ended: (pane: number, ended?: string | null) => void;
  export const pane_text: (pane: number) => string;
  export const tick: (now: number) => boolean;
  export const notice: (text?: string | null) => void;
  export const stats: () => string;
  export const glyph_report: (text: string) => string;
  export const set_links: (options: string) => void;
  export const link_modifier: (held: boolean, alternate: boolean, third: boolean, fourth?: boolean) => void;
  export const pane_link_resolved: (pane: number, request: number, answer?: string | null) => void;
  export const pane_replay: (pane: number, replay: boolean) => void;
  export const pane_marks: (pane: number, marks?: string | null) => void;
  export const set_code_font: (family: string, bytes?: Uint8Array | null) => void;
}
