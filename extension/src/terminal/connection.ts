/**
 * The terminal page's view of the extension's one connection to the companion: the same page side as the Projects
 * section's (../projects/relayConnection.ts), over a port of `chrome.runtime` to the service worker, which holds the
 * companion's port. The page asks for no permission and does not know its name — Check 12 of
 * scripts/validate-build.sh keeps the name in the Projects section's code — so its gate asks nothing: it says the
 * permission is held (the relay asks only when no worker can be reached; the worker says the real state at once) and a
 * request is refused. Without the permission the worker says `no-permission`, and the section sends the person to
 * Projects to connect the companion.
 */
import { COMPANION_PORT } from '../projects/companion/relayWire';
import { createRelayConnection } from '../projects/relayConnection';
import type { RelayPort } from '../projects/companion/relayWire';
import type { CompanionConnection } from '../projects/connection';
import type { PermissionGate } from '../projects/permission';

/** A permission gate that never asks Chrome. */
export const askNothing: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(false),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

export const terminalConnection = (
  connect: () => RelayPort = () => chrome.runtime.connect({ name: COMPANION_PORT }),
): CompanionConnection => createRelayConnection({ permission: askNothing, connect });
