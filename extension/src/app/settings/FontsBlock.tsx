/**
 * Settings → Appearance → Fonts (D94, Free in every edition): the code font — one family for the editor, the terminal
 * and the code of the pages and tools —, its ligatures (never in the terminal) and the interface text size, kept by
 * seam `FontSettingsStore` (src/shared/fonts) and followed live on every open page. The code sizes stay where they are;
 * the block links to them.
 */
import { SETTINGS_TEXT } from './settingsText';
import { UI_SCALES } from '@src/shared/fonts/model';
import { CODE_FONTS, codeFont, isCodeFontId } from '@workspace/dna/code-fonts';
import { Button } from '@workspace/ui/button';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Switch } from '@workspace/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { useEffect, useState } from 'react';
import type { FontPrefs, UiScale } from '@src/shared/fonts/model';
import type { FontSettingsStore } from '@src/shared/fonts/store';
import type { ReactElement } from 'react';

const T = SETTINGS_TEXT.fonts;

/** A step as the page's language writes a number. */
const percent = (scale: UiScale): string =>
  T.uiScaleValue(new Intl.NumberFormat(document.documentElement.lang || undefined).format(scale));

export const FontsBlock = ({ store }: { store: FontSettingsStore }): ReactElement => {
  const [prefs, setPrefs] = useState<FontPrefs | null>(null);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void store
      .watch(next => setPrefs(next))
      .then(unwatch => (gone ? unwatch() : (stop = unwatch)))
      .catch(() => undefined);
    return () => {
      gone = true;
      stop?.();
    };
  }, [store]);
  const save = (change: Partial<Omit<FontPrefs, 'version'>>): void => {
    setPrefs(now => (now ? { ...now, ...change } : now));
    void store.save(change).catch(() => undefined);
  };
  const chosen = prefs ? codeFont(prefs.codeFamily) : null;
  return (
    <section className="kit-settings-group" aria-labelledby="settings-fonts" data-settings="fonts">
      <h2 id="settings-fonts" className="kit-settings-group-title">
        {SETTINGS_TEXT.blocks.fonts}
      </h2>
      <div className="kit-settings-row" data-setting="code-font" data-choice={prefs?.codeFamily}>
        <div className="kit-settings-text">
          <span id="settings-code-font" className="kit-settings-label">
            {T.codeFont}
          </span>
          <span id="settings-code-font-hint" className="kit-settings-hint">
            {T.codeFontHint}
          </span>
        </div>
        <Select
          {...(prefs && { value: prefs.codeFamily })}
          disabled={!prefs}
          onValueChange={(value: string) => {
            if (isCodeFontId(value)) save({ codeFamily: value });
          }}>
          <SelectTrigger
            aria-labelledby="settings-code-font"
            aria-describedby="settings-code-font-hint"
            className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CODE_FONTS.map(font => (
              <SelectItem key={font.id} value={font.id}>
                {font.family}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="kit-settings-row" data-setting="ligatures">
        <div className="kit-settings-text">
          <Label htmlFor="settings-ligatures" className="kit-settings-label">
            {T.ligatures}
          </Label>
          <span id="settings-ligatures-hint" className="kit-settings-hint">
            {T.ligaturesHint}
            {chosen && !chosen.ligatures && ` ${T.ligaturesNone(chosen.family)}`}
          </span>
        </div>
        <div className="kit-settings-controls">
          <Switch
            id="settings-ligatures"
            aria-describedby="settings-ligatures-hint"
            disabled={!prefs}
            checked={prefs?.ligatures ?? false}
            onCheckedChange={(on: boolean) => save({ ligatures: on })}
          />
        </div>
      </div>
      <div className="kit-settings-row" data-setting="interface-text-size" data-choice={prefs?.uiScale}>
        <div className="kit-settings-text">
          <span id="settings-interface-text-size" className="kit-settings-label">
            {T.uiScale}
          </span>
          <span id="settings-interface-text-size-hint" className="kit-settings-hint">
            {T.uiScaleHint}
          </span>
        </div>
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          aria-labelledby="settings-interface-text-size"
          aria-describedby="settings-interface-text-size-hint"
          disabled={!prefs}
          value={prefs ? String(prefs.uiScale) : ''}
          onValueChange={(value: string) => {
            // Radix offers '' when the pressed item is pressed again; one is always chosen.
            const scale = UI_SCALES.find(step => String(step) === value);
            if (scale !== undefined) save({ uiScale: scale });
          }}>
          {UI_SCALES.map(step => (
            <ToggleGroupItem key={step} value={String(step)}>
              {percent(step)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="kit-settings-row" data-setting="code-size">
        <div className="kit-settings-text">
          <span className="kit-settings-label">{T.codeSize}</span>
          <span className="kit-settings-hint">{T.codeSizeHint}</span>
        </div>
        <div className="kit-settings-controls">
          <Button asChild variant="outline" size="sm" className="no-underline">
            <a href="#/settings/editor/font-size">{T.editorSize}</a>
          </Button>
          <Button asChild variant="outline" size="sm" className="no-underline">
            <a href="#/settings/terminal/terminal-font-size">{T.terminalSize}</a>
          </Button>
        </div>
      </div>
    </section>
  );
};
