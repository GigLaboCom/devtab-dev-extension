/**
 * Whether the Terminal section stays mounted, hidden, while the person is in another section of the same Chrome tab
 * (step 25, §5.10): the seam `TerminalKeepAlive` of the section's root (src/terminal/behaviors.ts) decides from the
 * edition (`terminalAttention`) and the notifications' settings (`terminalSettings.attention`, followed on every page).
 * Once the section was opened in this tab and kept, the main page keeps its iframe under the other sections — so the
 * terminal page goes on reading its programs' output and tells about them — and tells it `terminal/shown`.
 */
import { DEFAULT_ATTENTION_SETTINGS } from '@src/terminal/attention/settings';
import { watchTerminalSettings } from '@src/terminal/settings';
import { useEffect, useState } from 'react';
import type { TerminalKeepAlive } from '@src/terminal/attention/keepAlive';
import type { TerminalAttentionSettings } from '@src/terminal/attention/settings';
import type { TerminalSettingsDeps } from '@src/terminal/settings';

/** The notifications' settings, followed (the defaults until read). */
export const useAttentionSettings = (storage: TerminalSettingsDeps): TerminalAttentionSettings => {
  const [settings, setSettings] = useState<TerminalAttentionSettings>(DEFAULT_ATTENTION_SETTINGS);
  const { area, onChanged } = storage;
  useEffect(() => {
    let live = true;
    let undo: (() => void) | null = null;
    watchTerminalSettings({ area, onChanged }, next => {
      if (live) setSettings(next.attention);
    }).then(
      stop => {
        if (live) undo = stop;
        else stop();
      },
      () => undefined,
    );
    return () => {
      live = false;
      undo?.();
    };
  }, [area, onChanged]);
  return settings;
};

/** Whether the section, once opened in this tab, is kept while another section is shown. */
export const useTerminalKeptAlive = (
  keepAlive: TerminalKeepAlive,
  attention: boolean,
  storage: TerminalSettingsDeps,
): boolean => {
  const settings = useAttentionSettings(storage);
  return keepAlive.keep({ attention, settings });
};
