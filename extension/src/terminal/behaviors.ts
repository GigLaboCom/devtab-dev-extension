/**
 * The composition root of the Terminal section (AGENTS.md, "Replaceable Behavior"): the one place that names the
 * implementation behind each of its seams. The section and its page receive `TerminalBehaviors` and never import an
 * implementation.
 *
 *   TerminalBackend  where the terminal page takes its sessions from (./backend/types.ts): the companion's `terminal.*`
 *                    over the extension's one connection (./backend/companion.ts; the page's connection is
 *                    ./connection.ts); the fake in memory (./backend/fake.ts) is the tests'
 *   TerminalStandIn  what the section is while the terminal is `off` on this computer: `explain` — the section is
 *                    there and says how to turn the terminal on; `hidden` — it is not shown
 *   ShellExitPolicy  what a pane does when its program exited (./policies.ts): `closeOnCleanExit` — code 0 closes it,
 *                    any other code (or none) leaves the last screen and the line with the code; a session that
 *                    exited while its terminal was closed always keeps its line
 *   ClosePolicy      what closing a pane or a tab does to its sessions (./policies.ts): `settingWithPro` — the
 *                    setting `whenClosed` where the edition keeps sessions (`terminalKeepOnClose`), `end` where not
 *   TerminalLayoutStore  where the layout between visits is kept (./layout/store.ts): `chromeStorageLayouts` —
 *                    chrome.storage.local, `terminalLayouts`
 *   WorkspaceHolders which workspaces are held (./layout/holders.ts): `pageHolders` — a Web Lock per workspace while
 *                    its page lives, and the Chrome tab while it is open (chrome.storage.session)
 *   RestorePolicy    what of a stored layout comes back (./layout/restore.ts): `layoutAndLiveSessions` — the layout,
 *                    the sessions the companion still has attached again, a gone one's line «no longer running»
 *   ClipboardReader  how the page reads the clipboard for the menu's Paste (./clipboardReader.ts):
 *                    `navigator.clipboard.readText()` under Chrome's own question, no `clipboardRead` in the manifest
 *   ClipboardPermission  the state of the permission to read it, the question and the way back after a «No»
 *                    (./clipboardPermission.ts): `navigator.permissions`, a trial read, Chrome's site settings
 *   LinkGesture      which modifiers open a link in the output and which do the other thing (./links.ts):
 *                    `modifierGesture` — ⌘ / Ctrl (Shift too where a program took the mouse), ⌥ / Alt the second;
 *                    AltGr never
 *   AddressOpener    where a web address opens (./links.ts): `settingAddressOpener` — the setting `addressOpensIn`, a
 *                    new Chrome tab by default, the system's browser through the companion, a Chrome tab when it cannot
 *   PathOpenPlacement  where a file opened from a path goes (./links.ts): `newTabPlacement` — a new Chrome tab on the
 *                    app's `#/projects/open/<token>`
 *   ImagePlacement   where an image opened from a path goes (./links.ts, step 22): `newTabImagePlacement` — a new
 *                    Chrome tab on the app's `#/projects/images/<id>`, the viewer in the Projects section
 *
 * `offered` is whether this build offers the terminal at all: whether it is paid or free is the owner's question, and
 * this is its one condition — every edition until he decides.
 */
import { companionTerminal } from './backend/companion';
import { chromeClipboardPermission } from './clipboardPermission';
import { navigatorClipboardReader } from './clipboardReader';
import { pageHolders } from './layout/holders';
import { layoutAndLiveSessions } from './layout/restore';
import { chromeStorageLayouts } from './layout/store';
import { modifierGesture, newTabImagePlacement, newTabPlacement, settingAddressOpener } from './links';
import { closeOnCleanExit, settingWithPro } from './policies';
import type { CompanionConnection } from '../projects/connection';
import type { TerminalBackend } from './backend/types';
import type { ClipboardPermission } from './clipboardPermission';
import type { ClipboardReader } from './clipboardReader';
import type { WorkspaceHolders } from './layout/holders';
import type { RestorePolicy } from './layout/restore';
import type { TerminalLayoutStore } from './layout/store';
import type { AddressOpenerFactory, ImagePlacementFactory, LinkGesture, PathOpenPlacementFactory } from './links';
import type { ClosePolicy, ShellExitPolicy } from './policies';

/** Seam `TerminalStandIn`. */
export type TerminalStandIn = 'explain' | 'hidden';

export interface TerminalBehaviors {
  backend: (connection: CompanionConnection) => TerminalBackend;
  offered: boolean;
  standIn: TerminalStandIn;
  shellExit: ShellExitPolicy;
  closePolicy: ClosePolicy;
  layouts: TerminalLayoutStore;
  holders: WorkspaceHolders;
  restore: RestorePolicy;
  clipboardReader: ClipboardReader;
  clipboardPermission: ClipboardPermission;
  // Step 21: links in the output.
  linkGesture: (mac: boolean) => LinkGesture;
  addressOpener: AddressOpenerFactory;
  pathOpenPlacement: PathOpenPlacementFactory;
  // Step 22: images from a path.
  imagePlacement: ImagePlacementFactory;
}

export const terminalBehaviors: TerminalBehaviors = {
  backend: companionTerminal,
  offered: true,
  standIn: 'explain',
  shellExit: closeOnCleanExit,
  closePolicy: settingWithPro,
  layouts: chromeStorageLayouts,
  holders: pageHolders,
  restore: layoutAndLiveSessions,
  clipboardReader: navigatorClipboardReader,
  clipboardPermission: chromeClipboardPermission,
  linkGesture: modifierGesture,
  addressOpener: settingAddressOpener,
  pathOpenPlacement: newTabPlacement,
  imagePlacement: newTabImagePlacement,
};
