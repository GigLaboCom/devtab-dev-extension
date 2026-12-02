/**
 * What crosses a page's port of `chrome.runtime` to the service worker, which holds the one connection to the companion
 * (src/background/companion/hub.ts; the page's side is ../relayConnection.ts). Types and the port's name only: both
 * sides import this file, and it imports nothing that runs.
 *
 * A page says what it wants (`start`, `retry`, `granted`), calls the companion (`call`, `cancel`); the worker says the
 * connection's state with the companion's `welcome` (`status`, at once on attaching and on every change), the
 * companion's events (`event`) and the calls' outcomes (`result`, `error`, the parts of a stream). `gen` names one
 * connection to the companion — the worker's start and the number of the `welcome` — so a call made for a connection
 * that is gone is refused, as a call on a closed port was.
 */
import type { ConnectionStatus } from '../backend';
import type { CompanionEventFrame, Welcome } from './client';

/** The name of a page's port to the worker. */
export const COMPANION_PORT = 'devtab-companion';

export type PageMessage =
  /** Connect if not yet (on demand: the permission held and nothing connected). */
  | { t: 'start' }
  /** «Check again». */
  | { t: 'retry' }
  /** The page got the permission from a click: connect now. */
  | { t: 'granted' }
  | { t: 'call'; id: number; gen: string; method: string; params: unknown; stream: boolean }
  | { t: 'cancel'; id: number };

export type WorkerMessage =
  | { t: 'status'; status: ConnectionStatus; welcome: Welcome | null; gen: string | null }
  | { t: 'event'; event: CompanionEventFrame }
  | { t: 'result'; id: number; result: unknown }
  | { t: 'error'; id: number; code: string; message: string; data?: Record<string, unknown> }
  | { t: 'stream'; id: number; part: unknown };

/** The part of `chrome.runtime.Port` both sides use; the tests give a pair in memory. */
export interface RelayPort {
  postMessage(message: unknown): void;
  disconnect(): void;
  onMessage: { addListener(listener: (message: unknown) => void): void };
  onDisconnect: { addListener(listener: () => void): void };
  /** Who opened it, as Chrome says on the worker's side: the page's tab (no permission needed); none from the menu. */
  sender?: { tab?: { id?: number; windowId?: number } };
}
