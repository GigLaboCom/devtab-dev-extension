/**
 * The settings as places for the shell's palette (app/settings/catalog.ts): what exists in this build and — once the
 * tool history's host is here — what the edition in force includes and whether the build follows a licence, followed
 * as it changes. Until the host is here the settings that need a licence are left out and no note is said.
 */
import { settingPlaces } from './catalog';
import { getLocale } from '../../i18n/text';
import { isNewTabPage } from '@src/newTab/override';
import { useEffect, useMemo, useState } from 'react';
import type { SettingsContext } from './catalog';
import type { HistoryHost } from '@src/history/behaviors';
import type { NewTabOverride } from '@src/newTab/override';
import type { Destination } from '@src/shared/destinations';

export const settingsContextOf = (host: HistoryHost | null, newTab: NewTabOverride): SettingsContext => ({
  has: { newTab: isNewTabPage(newTab), shell: true, editor: true, shortcuts: true, licence: !!host?.licence },
  ...(host && {
    features: {
      history: host.included,
      automaticCopying: host.automaticCopying,
      editorProfiles: host.editorProfiles.included,
      projectEditorSettings: host.projectEditorSettings.included,
    },
  }),
});

export const useSettingPlaces = (
  history: () => Promise<HistoryHost>,
  newTab: NewTabOverride,
): readonly Destination[] => {
  const [host, setHost] = useState<HistoryHost | null>(null);
  useEffect(() => {
    let live = true;
    history().then(
      h => live && setHost(h),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [history]);
  const [edition, setEdition] = useState(0);
  useEffect(() => host?.onEdition(() => setEdition(n => n + 1)), [host]);
  // The places' titles are in the page's language: made again when it changes (and the shell draws again).
  const locale = getLocale();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => settingPlaces(settingsContextOf(host, newTab)), [host, newTab, edition, locale]);
};
