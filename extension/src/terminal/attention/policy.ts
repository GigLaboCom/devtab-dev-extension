/**
 * Seam `AttentionPolicy` (AGENTS.md, "Replaceable Behavior") — when a program's signal is something to tell the person
 * (step 25, §5.5). The default, `toldWhenAway`:
 *
 *   notify (OSC 9, 777, 99)     `message`, with the program's title and text — OSC 99's `o=always` even in view, its
 *                               `unfocused` when the window has no focus, `invisible` (and OSC 9 and 777, which say
 *                               nothing of it: kitty and Ghostty tell them only when the pane is not seen) when the pane
 *                               is not in view; the setting «When a program asks for attention»
 *   status blocked              `waiting` (with what it needs), when the pane is not in view; the same setting
 *   status done / error         `finished` / `failed`, when the pane is not in view; the same setting
 *   finished (the shell's marks) `finished` (code 0 or none) / `failed` (another code), when the pane is not in view and
 *                               the command ran at least the threshold (`seconds: null` — it started in a replay — counts
 *                               as long); the setting «When a command finishes»
 *   working, progress, prompt   nothing to tell: the tab's sign and ring only
 *
 * A status told once is not told again until it changes (the program repeats it). The policy decides only whether;
 * the marks, the channels and muting are the page's (./attention.ts).
 */
import type { TerminalAttentionSettings } from './settings';
import type { PaneSignal, SignalNeed } from '@extension/terminal-wasm';

/** What happened, as the channels tell it. */
export type AttentionKind = 'waiting' | 'finished' | 'failed' | 'message';

export interface AttentionEvent {
  kind: AttentionKind;
  /** What a waiting program needs (`waiting` only). */
  need: SignalNeed | null;
  /** How long the command ran, whole seconds; null: unknown. */
  seconds: number | null;
  /** The command's exit code; null: none said. */
  code: number | null;
  /** The program's own words (a notification's title and text, a status's title and message); null: none. */
  text: { title: string; body: string } | null;
  /** Told even while the pane is in view (OSC 99 `o=always`). */
  evenInView: boolean;
}

/** What the policy knows of the pane when a signal comes. */
export interface AttentionContext {
  /** The pane is in view (seam `AttentionView`). */
  inView: boolean;
  /** The top window has the focus. */
  focused: boolean;
  settings: TerminalAttentionSettings;
  /** The pane's last status (`status` signal) before this one; null: none, or ended. */
  lastStatus: Extract<PaneSignal, { kind: 'status' }>['state'] | null;
}

export interface AttentionPolicy {
  /** The event to tell for a signal, or null. */
  decide(signal: PaneSignal, context: AttentionContext): AttentionEvent | null;
}

const event = (kind: AttentionKind, rest: Partial<AttentionEvent> = {}): AttentionEvent => ({
  kind,
  need: null,
  seconds: null,
  code: null,
  text: null,
  evenInView: false,
  ...rest,
});

const words = (title: string, body: string): AttentionEvent['text'] =>
  title.trim() === '' && body.trim() === '' ? null : { title, body };

export const toldWhenAway: AttentionPolicy = {
  decide(signal, { inView, focused, settings, lastStatus }) {
    switch (signal.kind) {
      case 'notify': {
        if (!settings.whenAsks) return null;
        const when = signal.source === 'osc99' ? signal.when : 'invisible';
        const told = when === 'always' || (when === 'unfocused' ? !focused : !inView);
        return told
          ? event('message', { text: words(signal.title, signal.body), evenInView: when === 'always' })
          : null;
      }
      case 'status': {
        if (!settings.whenAsks || inView || signal.state === lastStatus) return null;
        const text = words(signal.title, signal.message);
        if (signal.state === 'blocked') return event('waiting', { need: signal.need, text });
        if (signal.state === 'done') return event('finished', { text });
        if (signal.state === 'error') return event('failed', { text });
        return null;
      }
      case 'finished': {
        if (!settings.whenFinishes || inView) return null;
        if (signal.seconds !== null && signal.seconds < settings.longCommandSeconds) return null;
        const failed = signal.code !== null && signal.code !== 0;
        return event(failed ? 'failed' : 'finished', { seconds: signal.seconds, code: signal.code });
      }
      default:
        return null;
    }
  },
};
