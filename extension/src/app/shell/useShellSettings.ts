/**
 * The shell's settings in React (src/shell/store.ts): from the localStorage copy in the first render, then live from
 * chrome.storage — a group opened in one tab opens in the others, a sidebar collapsed in one collapses in the others.
 */
import { createDebug } from '@extension/logger';
import {
  paletteChoiceOf,
  sidebarOf,
  withBreadcrumb,
  withGroup,
  withPaletteChoice,
  withSettingsArea,
  withSidebar,
} from '@src/shell/settings';
import { initialShell, saveShell, watchShell } from '@src/shell/store';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PaletteChoice, ShellSettings, SidebarState } from '@src/shell/settings';
import type { ShellStoreDeps } from '@src/shell/store';

const debug = createDebug('extension:shell');

export const useShellSettings = (
  deps: ShellStoreDeps,
): {
  settings: ShellSettings;
  setGroup: (id: string, open: boolean) => void;
  setBreadcrumb: (on: boolean) => void;
  setSidebar: (state: SidebarState) => void;
  /** Collapses an expanded sidebar, expands a collapsed one (its button, «Toggle sidebar»). */
  toggleSidebar: () => void;
  setSettingsArea: (area: string) => void;
  /** The tool palette's choices (Settings → Shortcuts → Tools in a modal). */
  setPaletteChoice: (choice: PaletteChoice, on: boolean) => void;
} => {
  const [settings, setSettings] = useState(() => initialShell(deps.win));
  const latest = useRef(settings);
  latest.current = settings;
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    watchShell(deps, setSettings)
      .then(unsubscribe => (cancelled ? unsubscribe() : (stop = unsubscribe)))
      .catch(e => debug.warn('watch the shell settings', e));
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [deps]);
  const put = useCallback(
    (next: ShellSettings) => {
      // Read by the next call at once: two toggles before a render are two.
      latest.current = next;
      setSettings(next);
      saveShell(deps.area, next).catch(e => debug.warn('save the shell settings', e));
    },
    [deps],
  );
  const setGroup = useCallback((id: string, open: boolean) => put(withGroup(latest.current, id, open)), [put]);
  const setBreadcrumb = useCallback((on: boolean) => put(withBreadcrumb(latest.current, on)), [put]);
  const setSidebar = useCallback(
    (state: SidebarState) => {
      if (sidebarOf(latest.current) !== state) put(withSidebar(latest.current, state));
    },
    [put],
  );
  const toggleSidebar = useCallback(
    () => put(withSidebar(latest.current, sidebarOf(latest.current) === 'collapsed' ? 'expanded' : 'collapsed')),
    [put],
  );
  const setSettingsArea = useCallback(
    (area: string) => {
      if (latest.current.settingsArea !== area) put(withSettingsArea(latest.current, area));
    },
    [put],
  );
  const setPaletteChoice = useCallback(
    (choice: PaletteChoice, on: boolean) => {
      if (paletteChoiceOf(latest.current, choice) !== on) put(withPaletteChoice(latest.current, choice, on));
    },
    [put],
  );
  return { settings, setGroup, setBreadcrumb, setSidebar, toggleSidebar, setSettingsArea, setPaletteChoice };
};
