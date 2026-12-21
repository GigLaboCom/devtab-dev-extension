import './app.css';
import { App } from './App';
import { whenEditionKnown } from './editionWait';
import { isBare, parseRoute } from './route';
import { sayOpened } from '@src/edition/opened';
import { proHostOf } from '@src/edition/proHost';
import { startLanguage } from '@src/i18n/boot';
import { getLocale, onLocaleChange } from '@src/i18n/text';
import { LICENSED_BUILD } from '@src/shared/destinations';
import { installedStore } from '@src/shared/productLinks';
import { startBehaviors } from '@src/start/behaviors';
import { switchedOn } from '@src/start/part';
import { reviewAskOn } from '@src/start/reviewAsk';
import { initialState } from '@src/start/store';
import { afterContentfulPaint } from '@src/start/tileSources';
import { InLocale } from '@workspace/i18n/react';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { AppDeps } from './App';
import type { PlansChoice } from './settings/PlansPart';
import type { PermissionsApi } from './useStart';
import type { EditionSource } from '@src/edition/source';
import type { HistoryHost } from '@src/history/behaviors';
import type { ReactElement } from 'react';

// The tool history's composition root (src/history/behaviors.ts), the edition's (src/edition/index.ts) and the tools'
// definitions load with the shell, never with the start page. The host is built once the source knows the edition in
// force, or after two seconds as the free one until it does (./editionWait.ts).
let source: Promise<EditionSource> | undefined;
const loadSource = (): Promise<EditionSource> =>
  (source ??= import('@src/edition').then(e => e.editionSource({ chrome })));

let history: Promise<HistoryHost> | undefined;
const loadHistory = (): Promise<HistoryHost> =>
  (history ??= Promise.all([import('@src/history/behaviors'), import('@src/tools/registry'), loadSource()]).then(
    ([m, r, known]) =>
      whenEditionKnown(known, source =>
        m.historyHost({
          chrome,
          storage: { indexedDB: { factory: indexedDB, keyRange: IDBKeyRange } },
          tools: r.TOOLS,
          source,
        }),
      ),
  ));

// The Pro plans (seam `PlanSource`, src/plans/index.ts) with the site's plans page and host (src/licence): built next
// to the edition's source, but only when Settings → Pro draws them — a build that follows no licence has no such block
// and never reads the record. Reading it does not hold up the history host: the cards are not Pro.
let plans: Promise<PlansChoice> | undefined;
const loadPlans = (): Promise<PlansChoice> =>
  (plans ??= Promise.all([import('@src/plans'), import('@src/licence')]).then(([p, l]) => ({
    source: p.planSource({ chrome }),
    siteUrl: l.licence.siteUrl,
    siteHost: l.licence.payHosts[0],
  })));

// Every opening of the main page, on any route, tells the service worker — when this profile has a licence record —
// so it can see whether the licence is due for a check (src/edition/opened.ts: one read, at most one message).
sayOpened({ storage: chrome.storage, runtime: chrome.runtime });

const behaviors = startBehaviors(chrome);

// The font settings (D94): fonts-boot.js painted their copy before the first paint; the real ones and every change
// made on any page (Settings → Appearance → Fonts) are followed from a chunk of its own once the first content is
// painted (./fontsFollow.ts) — the start page's first load carries none of it.
void afterContentfulPaint()
  .then(() => import('./fontsFollow'))
  .then(m => m.followFonts(document.documentElement))
  .catch(() => undefined);

// On the start route, the code of the parts that are on and shown at once is asked for before the first render (from
// the settings' copy in localStorage, as route-boot.js reads it), so it arrives with the first frames; the page keeps
// their room meanwhile (sections/StartPage.tsx).
if (parseRoute(window.location.hash).section === 'start') {
  const settings = initialState(window).settings;
  for (const part of behaviors.parts)
    if (part.loadAt === 'start' && switchedOn(part, settings)) behaviors.code.load(part).catch(() => undefined);
}

const deps: AppDeps = {
  theme: {
    area: chrome.storage.local,
    onChanged: chrome.storage.onChanged,
    win: window,
    root: document.documentElement,
  },
  start: { area: chrome.storage.local, onChanged: chrome.storage.onChanged, win: window },
  permissions: chrome.permissions as unknown as PermissionsApi,
  behaviors,
  history: loadHistory,
  // Only a build that follows a licence has a «Pro» entry on its start page (app/shell/ProEntry.tsx).
  ...(LICENSED_BUILD && { pro: () => loadSource().then(proHostOf) }),
  plans: loadPlans,
  news: { area: chrome.storage.local, version: chrome.runtime.getManifest().version },
  // The store this extension came from, by its id: an unpacked or a check build has none, and is never asked.
  review: reviewAskOn(chrome.storage.local, installedStore(chrome.runtime.id)),
};

/**
 * The page in its language: drawn again from the root when this page changes it (Settings → General → Language) — the
 * settings route only; pages open elsewhere keep theirs until reloaded (src/i18n/boot.ts).
 */
const InLanguage = (): ReactElement => {
  const [locale, setLocale] = useState(getLocale());
  useEffect(() => onLocaleChange(setLocale), []);
  // The kit's components (@workspace/ui) read their words from this context (D55): the page's language here too.
  return (
    <InLocale key={locale} locale={locale}>
      <App deps={deps} />
    </InLocale>
  );
};

// The language is known, and the start page's words in it are loaded, before the first render (English: at once —
// its words come with the code; another language: one small chunk per part on the route).
const languageDeps = { area: chrome.storage.local, win: window, root: document.documentElement };
startLanguage(languageDeps)
  .catch(() => undefined)
  .then(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <InLanguage />
      </StrictMode>,
    );
    // The page's records, and what nobody caught here, wait in the session area for the companion (src/shared/
    // diagnostics) — the Projects section sends its own itself while it is open. A chunk of its own, asked for only
    // once the first content is painted: requested right after render() it came about 30 ms before the start page's
    // first paint, competing with it.
    void afterContentfulPaint()
      .then(() => import('@src/shared/diagnostics/install'))
      .then(m => {
        // When the chunk arrived, for the e2e check of the start page (as the parts mark theirs: src/start/part.ts).
        globalThis.performance?.mark?.('diagnostics');
        m.installChromeDiagnostics('page', window, window);
      });
    // A terminal's notification over the page (step 25): the page seen and focused draws what a terminal page whose
    // tab is not seen says on the BroadcastChannel; the drawer loads at the first one.
    void afterContentfulPaint()
      .then(() => import('@src/shared/attentionToastsPage'))
      .then(m => m.listenOnPage());
    // The tab tells the service worker where it is (D63: a file or a scratch from the companion opens in the tab used
    // last): a chunk of its own after the first content too; not a page drawn in Chrome's options dialog, no tab.
    if (!isBare(window.location.search)) {
      void afterContentfulPaint()
        .then(() => import('./tabPresence'))
        .then(m => m.chromeTabPresence());
      // A start page inside a project's tab group names itself after the project (project-tab-group §4.10): a chunk of
      // its own after the first content, only in a tab that stands in a group.
      void afterContentfulPaint()
        .then(() => chrome.tabs.getCurrent())
        .then(tab =>
          tab && tab.groupId !== -1
            ? import('@src/projects/projectTabGroup/projectTabGroupStart').then(m =>
                m.followTabGroupProject({ chrome, tab }),
              )
            : undefined,
        )
        .catch(() => undefined);
    }
  });
