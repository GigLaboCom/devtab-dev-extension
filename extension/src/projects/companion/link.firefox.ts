/**
 * The Native Messaging port in Firefox (./link.ts, extension/build/firefox.ts). It differs from Chrome's in how it says
 * why it closed: the error is on the port (`port.error`), not in `runtime.lastError`; there is one message for no
 * manifest and for a manifest that does not list this add-on («No such native application …»), so `forbidden` never
 * comes; and a host that exited leaves no error at all. An open port keeps the background page running, as it keeps
 * Chrome's service worker.
 *
 * `hello` also names the address of this extension's pages: Firefox gives them another one in every profile, and the
 * companion, which knows Chrome's from the extension's id, can open a page here only at the address it was told.
 *
 * On Linux a Firefox from a Snap does not start the relay itself: the desktop's portal does, and asks the person first
 * («Allow Firefox to start WebExtension backend?»). Until the answer the port is open and silent. A second port asks a
 * second time, and on Ubuntu 24.04 the portal gives each question 25 s and then writes down a refusal, over an «Allow»
 * given to the other one; so the connection waits with the first port (../connection.ts, `systemMayAsk`). Refused, the
 * port closes with «An unexpected error occurred», which other failures say too. The page cannot tell which Firefox
 * this is.
 */
import { canConnectNative, HOST_NAME } from './link';
import { desktopSystemOf } from '../../terminal/system';
import type { LinkClosed, OpenLink } from './link';

export { canConnectNative, errorCode, HOST_NAME, serverFrame } from './link';
export type { Link, LinkClosed, LinkEvents, OpenLink } from './link';

const classify = (message: string): LinkClosed => {
  if (message === '') return { kind: 'exited', message };
  if (/no such native application/i.test(message)) return { kind: 'not-found', message };
  if (/not available|is not a function/i.test(message)) return { kind: 'unavailable', message };
  return { kind: 'closed', message };
};

/** What Firefox adds to the port it hands to `onDisconnect`. */
type ClosedPort = chrome.runtime.Port & { readonly error?: { readonly message?: string } | null };

export const systemMayAsk = (): boolean => desktopSystemOf() === 'linux';

export const nativeLink: OpenLink = events => {
  let open = true;
  const closeLater = (reason: LinkClosed) => {
    queueMicrotask(() => open && ((open = false), events.onClose(reason)));
    return { send: () => undefined, close: () => void (open = false) };
  };
  if (!canConnectNative()) return closeLater({ kind: 'unavailable', message: 'connectNative is not available' });
  let port: chrome.runtime.Port;
  try {
    port = chrome.runtime.connectNative(HOST_NAME);
  } catch (error) {
    return closeLater(classify(error instanceof Error ? error.message : String(error)));
  }
  port.onMessage.addListener((message: unknown) => {
    if (open) events.onMessage(message);
  });
  port.onDisconnect.addListener(closed => {
    if (!open) return;
    open = false;
    events.onClose(classify((closed as ClosedPort).error?.message ?? ''));
  });
  return {
    send(frame) {
      if (!open) return;
      try {
        port.postMessage(frame.type === 'hello' ? { ...frame, address: chrome.runtime.getURL('') } : frame);
      } catch {
        // A port that just closed: its onDisconnect says why.
      }
    },
    close() {
      if (!open) return;
      open = false;
      port.disconnect();
    },
  };
};
