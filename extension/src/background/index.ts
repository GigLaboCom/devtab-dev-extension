/**
 * The service worker: the toolbar button's click, when the chosen button has no popup (src/toolbar/index.ts; with a
 * popup Chrome sends no click and nothing listens), and the licence (src/background/licence) with the plans list.
 * The network is only there, only to the licence configuration's origin (src/licence), only with a licence — or for the
 * plans list when the person asks. And the
 * extension's one connection to the companion (src/background/companion): the Native Messaging port every page of ours
 * uses through a port of its own to this worker; and the register of our tabs (src/background/tabs, D63), where a file or
 * a scratch the companion opens goes; and the count of terminals that need attention on the button
 * (./attentionBadge.ts); and a project's tab group (./projectTabGroup.ts, project-tab-group): its own pages and its
 * links in a tab group named and coloured after it, while the person has it on and Chrome holds `tabGroups`; and the
 * product's links: the page after removal, the mark of an update and the start of the review's count
 * (./productLinks.ts); and the toolbar menu's projects when it opens with none, made from the companion's list
 * (./menuProjects.ts), and the word on whether the companion is within reach that the menu reads when it opens
 * (./companionReach.ts, projects-offline-hide). No DOM.
 */
import { startAttentionBadge } from './attentionBadge';
import { startCompanionWorker } from './companion';
import { startCompanionReach } from './companionReach';
import { startLicence } from './licence';
import { startMenuProjects } from './menuProjects';
import { startProductLinks } from './productLinks';
import { chromeProjectTabGroupWorker, startProjectTabGroups } from './projectTabGroup';
import { startTabRegistry } from './tabs';
import { createDebug } from '@extension/logger';
import { licence } from '@src/licence';
import { chromeProjectEntities } from '@src/projects/projectEntities';
import { chromeRecentProjects } from '@src/projects/recentProjects';
import { installChromeDiagnostics } from '@src/shared/diagnostics/install';
import { PRODUCT_LINKS } from '@src/shared/productLinks';
import { pageOpener, toolbarButton } from '@src/toolbar';
import { listenForClicks } from '@src/toolbar/button';

const debug = createDebug('extension:background');

// The worker's records, and what nobody caught here, wait in the session area for the Projects page to send them to
// the companion — when the page's setting says so (src/shared/diagnostics; Off by default: nothing is kept).
installChromeDiagnostics('worker', self);

listenForClicks(
  { action: chrome.action, runtime: chrome.runtime, tabs: chrome.tabs, windows: chrome.windows, opener: pageOpener },
  toolbarButton,
  e => debug.warn('toolbar button', e),
);

// At the script's first run, so a message or an event that woke the worker reaches its listener.
startLicence({ chrome, config: licence });

// The companion's one port, at the same first run: a page's port that woke the worker reaches the hub. Chrome's own
// start wakes the worker too (the listener is the reason it does), so a companion turned on is connected with the
// browser, before any page of ours is opened.
// The register of our tabs (D63), at the same first run: which tab the person used last, where a file or a scratch the
// companion opens goes.
const tabs = startTabRegistry(chrome);
const companion = startCompanionWorker(chrome, tabs, (what, e) => debug.warn(what, e));
// The toolbar menu's projects when it opens with none (./menuProjects.ts, popup-projects-on-open), at the same first
// run: the menu's ask that woke the worker reaches it, and the companion is asked over the one port. The log hears its
// fixed phrase only.
// Whether the companion is within reach (./companionReach.ts), written for the menu, which opens without a port: from
// the same first run, so a worker started again says it as soon as its connection settles.
const reach = startCompanionReach({
  connection: companion.connection,
  session: chrome.storage.session,
  warn: what => debug.warn(what),
});
startMenuProjects({
  runtime: chrome.runtime,
  hub: companion,
  reach,
  entities: chromeProjectEntities(),
  recent: chromeRecentProjects(),
  warn: what => debug.warn(what),
});
// A project's tab group (project-tab-group), at the same first run: a page's port, a message of the menu or a change of
// the setting that woke the worker reaches it. The log hears the keeper's fixed phrases only.
startProjectTabGroups(chromeProjectTabGroupWorker(toolbarButton.popup), tabs, what => debug.warn(what));
// The count of terminals that need attention on the button (step 25), at the same first run: a terminal page's port
// that woke the worker reaches it.
startAttentionBadge(chrome, (what, e) => debug.warn(what, e));
// The product's links (./productLinks.ts), at the same first run: the page after removal, the mark of an update for
// the start page's line «Updated to … — what's new», and the start of the count for its one ask for a review.
startProductLinks(
  {
    runtime: {
      setUninstallURL: url => chrome.runtime.setUninstallURL(url),
      getPlatformInfo: () => chrome.runtime.getPlatformInfo(),
      getManifest: () => chrome.runtime.getManifest(),
      id: chrome.runtime.id,
      onInstalled: chrome.runtime.onInstalled,
    },
    area: chrome.storage.local,
  },
  PRODUCT_LINKS,
  (what, e) => debug.warn(what, e),
);
chrome.runtime.onStartup.addListener(() => undefined);
