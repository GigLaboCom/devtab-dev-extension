/**
 * The page side of the scratches (scratches.ts): the extension's own parts of its Projects section — the Scratches group
 * (extension/src/app/projects/ScratchGroup.tsx: the list, «New scratch…», each one's delete and its menu), the
 * language's popup of a new scratch (LanguagePicker.tsx), a scratch open (ScratchAt.tsx → ScratchView.tsx: its bar —
 * rename, language, download, delete —, the editor's strip and status, the editor in its frame; it saves itself) — drawn
 * into a frame of their own (`.dt-live`, as the other tools: scratches.css, scoped) with the web's behaviors in place of
 * the extension's:
 *
 *   the copy       the extension's (storage.ts) over IndexedDB of the page's origin (webStorage.ts): kept in this
 *                  browser, the tabs of the site in step; no provider of sync (nothing leaves the browser), so the
 *                  group says where they are kept instead of the extension's lines about sync and Settings
 *   the addresses  the page's own (`#/<id>`), written in place (seam `ScratchRoutes`): «All scratches» is the way back
 *   clipboard      the browser's (Paste asks the visitor's permission)
 *   saver          Download: File System Access where the browser has it, a download otherwise (as Text Diff's)
 *   editor         the editor's settings in the page's memory: the Default set, the indentation detected per text; no
 *                  way to Settings (the extension's); no shortcuts of the shell (⌘S stays «save now»)
 *
 * What the extension's Projects page does around them — the popup of a new scratch, a scratch opened getting the
 * keyboard — is done here the same way (ProjectsPage.tsx), but for a scratch the page's address names as it loads: the
 * page has more to read than the scratch, and its keys stay the page's.
 */
import { wearCodeFont } from '../codeFont';
import { LanguagePicker } from '@src/app/projects/LanguagePicker';
import { ScratchAt } from '@src/app/projects/ScratchAt';
import { ScratchGroup } from '@src/app/projects/ScratchGroup';
import { TEXT, scratchRefusal } from '@src/app/projects/text';
import { navigatorClipboard } from '@src/compare/clipboard';
import { chooseSaver } from '@src/compare/sideSaver';
import { countingDetector } from '@src/editorSettings/detect';
import { memoryEditorSettings } from '@src/editorSettings/storage';
import { webScratches } from '@src/projects/scratch/webStorage';
import { setLocale, whenTextReady } from '@workspace/i18n/text';
import { PortalContainer } from '@workspace/ui/portal-container';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { CodeFontChoice } from '../codeFont';
import type { ScratchesMode } from './scratches';
import type { ScratchRoutes } from '@src/app/projects/scratchRoutes';
import type { ScratchesNow } from '@src/app/projects/useScratches';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { ScratchReplica } from '@src/projects/scratch/storage';
import type { MouseEvent, ReactElement } from 'react';

const THEMES: Record<ScratchesMode, string> = { light: 'default-light', dark: 'default-dark' };

const wear = (frame: HTMLElement, mode: ScratchesMode): void => {
  frame.dataset.theme = THEMES[mode];
  frame.dataset.mode = mode;
};

/** The page's address of a scratch: `#/<its id>`. */
const HASH = /^#\/(s_[a-z2-7]{10})$/;

/**
 * The scratch the page's address names; null — the list (`#/`, or no hash); undefined — an address of another kind (an
 * anchor of the page's own: what is shown stays).
 */
export const scratchOf = (hash: string): string | null | undefined => {
  if (hash === '' || hash === '#' || hash === '#/') return null;
  return HASH.exec(hash)?.[1];
};

/** The page's own addresses (seam `ScratchRoutes`), written in place: no entry of the session history. */
export const pageScratchRoutes = (win: Window, show: (id: string | null) => void): ScratchRoutes => ({
  list: '#/',
  listLabel: TEXT.allScratches,
  scratch: id => `#/${id}`,
  go: href => {
    const id = scratchOf(href);
    if (id === undefined) return;
    const { pathname, search } = win.location;
    win.history.replaceState(win.history.state, '', id === null ? `${pathname}${search}` : href);
    show(id);
  },
});

/** The web's copy and no provider: what the Scratches group and a scratch open are given (useScratches.ts's shape). */
export const onlyHere = (replica: ScratchReplica): ScratchesNow => ({
  store: replica,
  on: [],
  sync: null,
  status: { providers: [], conflicts: [] },
  others: [],
  turnOn: () => undefined,
});

export interface WebScratchesProps {
  scratches: ScratchesNow;
  viewerDoc: string;
  editorSettings: EditorSettingsBehaviors;
  win?: Window;
}

export const WebScratches = ({
  scratches,
  viewerDoc,
  editorSettings,
  win = window,
}: WebScratchesProps): ReactElement => {
  const [at, setAt] = useState<string | null>(() => scratchOf(win.location.hash) ?? null);
  // The scratch gone to on this page (made, or chosen in the list): it opens with the keyboard in the editor.
  const chosen = useRef<string | null>(null);
  const routes = useMemo(
    () =>
      pageScratchRoutes(win, id => {
        chosen.current = id;
        setAt(id);
      }),
    [win],
  );
  const clipboard = useMemo(() => navigatorClipboard(win.navigator.clipboard), [win]);
  const saver = useMemo(() => chooseSaver(win), [win]);
  const viewer = useMemo(() => ({ srcDoc: viewerDoc }), [viewerDoc]);

  // The address changed from outside (typed, or the browser's history): an address of the scratches shows what it names.
  useEffect(() => {
    const follow = (): void => {
      const id = scratchOf(win.location.hash);
      if (id !== undefined) setAt(id);
    };
    win.addEventListener('hashchange', follow);
    return () => win.removeEventListener('hashchange', follow);
  }, [win]);

  // A link of the group or the bar is followed within the page (`routes.go`), not as a navigation: a new tab, a window
  // or a download asked with a modifier stays the browser's.
  const followLink = useCallback(
    (event: MouseEvent<HTMLElement>): void => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = (event.target as Element).closest?.('a[href]');
      const href = link?.getAttribute('href');
      if (!href || scratchOf(href) === undefined) return;
      event.preventDefault();
      routes.go(href);
    },
    [routes],
  );

  const store = scratches.store;
  const [picker, setPicker] = useState({ open: false, problem: null as string | null, busy: false, chose: false });
  const [lastLanguage, setLastLanguage] = useState<string | null>(null);
  const openPicker = useCallback(() => {
    setPicker({ open: true, problem: null, busy: false, chose: false });
    store.list().then(
      list => setLastLanguage(list.lastLanguage),
      () => setLastLanguage(null),
    );
  }, [store]);
  const create = async (language: string): Promise<void> => {
    setPicker(p => ({ ...p, busy: true, problem: null }));
    const result = await store.create(language);
    if (!result.ok) {
      setPicker(p => ({ ...p, busy: false, problem: scratchRefusal(result.refused) }));
      return;
    }
    setLastLanguage(language);
    setPicker({ open: false, problem: null, busy: false, chose: true });
    routes.go(routes.scratch(result.value.id));
  };

  return (
    // The container only catches the links' clicks of what is inside it; it is no control of its own.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className="kit-projects dt-scratches" onClick={followLink}>
      {at ? (
        <ScratchAt
          key={at}
          id={at}
          scratches={scratches}
          saver={saver}
          clipboard={clipboard}
          editorSettings={editorSettings}
          viewer={viewer}
          routes={routes}
          editorSettingsHref={null}
          titleLevel={3}
          focus={chosen.current === at}
        />
      ) : (
        <div className="kit-projects-home">
          <ScratchGroup scratches={scratches} onNew={openPicker} routes={routes} about={TEXT.scratchesWebHint} />
        </div>
      )}
      <LanguagePicker
        open={picker.open}
        onOpenChange={open => setPicker(p => ({ ...p, open, problem: open ? p.problem : null }))}
        title={TEXT.newScratchTitle}
        first={lastLanguage}
        problem={picker.problem}
        busy={picker.busy}
        onChoose={language => void create(language)}
        onChosenClose={picker.chose}
      />
    </div>
  );
};

export interface DrawnScratches {
  setMode(mode: ScratchesMode): void;
  setCodeFont(choice: CodeFontChoice | null): void;
  unmount(): void;
}

/** Draws the scratches into `element`, its words in `locale`; an editor's frame loads `viewerDoc`. */
export const drawScratches = async (
  element: HTMLElement,
  options: {
    locale: string;
    mode: ScratchesMode;
    viewerDoc: string;
    replica?: ScratchReplica;
    codeFont?: CodeFontChoice | undefined;
  },
): Promise<DrawnScratches> => {
  // The page's language for the extension's words (projects, editor): every area is registered by now (imported above).
  await setLocale(options.locale);
  await whenTextReady(options.locale);
  const frame = document.createElement('div');
  frame.className = 'dt-live';
  frame.dataset.tool = 'scratches';
  wear(frame, options.mode);
  // The visitor's code font: the editors' frames read it from here (../codeFont.ts).
  wearCodeFont(frame, options.codeFont);
  const app = document.createElement('div');
  app.className = 'dt-live-app';
  const layers = document.createElement('div');
  layers.className = 'dt-live-layers';
  frame.append(app, layers);
  element.append(frame);
  const scratches = onlyHere(options.replica ?? webScratches());
  const editorSettings: EditorSettingsBehaviors = { store: memoryEditorSettings(), detector: countingDetector };
  const root = createRoot(app, { identifierPrefix: 'dt-scratches-' });
  flushSync(() =>
    root.render(
      <PortalContainer container={layers}>
        <WebScratches scratches={scratches} viewerDoc={options.viewerDoc} editorSettings={editorSettings} />
      </PortalContainer>,
    ),
  );
  return {
    setMode: mode => wear(frame, mode),
    setCodeFont: choice => wearCodeFont(frame, choice),
    unmount: () => {
      root.unmount();
      frame.remove();
    },
  };
};
