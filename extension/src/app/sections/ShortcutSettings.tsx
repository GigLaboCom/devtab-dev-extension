/**
 * Settings → Shortcuts: every action a shortcut can be bound to (src/shortcuts/actions.ts — the palette, the start
 * page, each section, each tool, from their definitions, and the commands of the scratch files and the Projects
 * section, each group under its own heading), with its combination now. Click a field (or Tab to it) and
 * press the keys to record one (@workspace/ui/hotkey-input); clear it; reset one or all to the defaults. Each row says
 * whether its key is the default, the person's own, cleared (it stays so), or a default another action holds. A combination
 * that cannot be taken — Chrome keeps it, the browser or the editor needs it, no ⌘ / Ctrl or ⌥ / Alt, or another action
 * or a page already has it — is said at once beside the action and is not saved. Saved at once otherwise, in
 * chrome.storage.local; every open page of ours follows without a reload.
 *
 * The group «Terminal» has a second field in each row whose action has one: the key after the prefix, recorded
 * without a modifier; the prefix's row comes first and says how the prefix works. «Reset» on such a row resets both.
 * Where the edition leaves the ready-made layouts out, their rows stay (their keys can be set) and one quiet line under
 * them says the layouts are part of Pro.
 */
import { SETTINGS_TEXT } from '../settings/settingsText';
import { ProNotice } from '@src/proNotice/ProNotice';
import { keyLabel } from '@src/shared/keyLabels';
import { doubleTap, isTapKey, TAP_KEYS } from '@src/shared/taps';
import { defaultFor } from '@src/shortcuts/actions';
import { asPressed, DEFAULT_SHORTCUTS, refusalOf, refusalOfAfter, withAfter, withKey } from '@src/shortcuts/bindings';
import { SHORTCUTS_TEXT } from '@src/shortcuts/text';
import { isLayoutAction, TERMINAL_ACTIONS } from '@src/terminal/keys/actions';
import { Button } from '@workspace/ui/button';
import { HotkeyInput } from '@workspace/ui/hotkey-input';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { RotateCcwIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import type { Shortcuts } from '../shell/useShortcuts';
import type { KeyChord } from '@src/shared/keys';
import type { Refusal } from '@src/shortcuts/bindings';
import type { ReactElement } from 'react';

export interface ShortcutSettingsProps {
  shortcuts: Shortcuts;
  /** The pages' own fixed shortcuts («Compare code»'s Save), which a shortcut may not take. */
  fixed: ReadonlyArray<{ chord: KeyChord; title: string }>;
  mac: boolean;
  /** Whether the edition in force applies the terminal's ready-made layouts (`terminalLayoutPresets`, D79). */
  layoutPresets: boolean;
}

const T = SETTINGS_TEXT.shortcuts;

/** The tool palette's action: its key may be a gesture (a modifier pressed twice), chosen from a list or recorded. */
const TOOL_PALETTE = 'tools:palette';

/** What the gesture list offers: off, a double tap of each modifier, the person's own combination. */
type Gesture = 'off' | 'custom' | (typeof TAP_KEYS)[number];

const gestureOf = (chord: KeyChord | null): Gesture =>
  !chord ? 'off' : chord.double && isTapKey(chord.key) ? (chord.key as Gesture) : 'custom';
const LAYOUTS = new Set(TERMINAL_ACTIONS.filter(isLayoutAction).map(a => a.id));
const PREFIX = 'terminal:prefix';

const sentence = (refusal: Refusal, chord: KeyChord, mac: boolean): string => {
  const label = keyLabel(chord, mac);
  switch (refusal.kind) {
    case 'no-modifier':
      return mac ? T.refusal.noModifierMac(label) : T.refusal.noModifier(label);
    case 'other-modifier':
      return mac ? T.refusal.otherModifierMac : T.refusal.otherModifier;
    case 'chrome':
      return T.refusal.chrome(label);
    case 'browser':
      return T.refusal.browser(label);
    case 'program':
      return SHORTCUTS_TEXT.refusals.program;
    case 'reserved':
      return SHORTCUTS_TEXT.refusals.reserved;
    case 'conflict':
      return T.refusal.conflict(label, refusal.with);
  }
};

const slug = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const ShortcutSettings = ({ shortcuts, fixed, mac, layoutPresets }: ShortcutSettingsProps): ReactElement => {
  const { actions, bindings, resolved, settings, save } = shortcuts;
  const [notes, setNotes] = useState<Record<string, string>>({});
  // The shortcuts as they were before «Reset all shortcuts»: «Undo» while nothing was changed after it.
  const [before, setBefore] = useState<typeof settings | null>(null);
  const note = (id: string, text: string | null): void =>
    setNotes(n => {
      const next = { ...n };
      if (text) next[id] = text;
      else delete next[id];
      return next;
    });
  const groups = [...new Set(actions.map(a => a.group))];
  const changed = Object.keys(settings.keys).length > 0 || Object.keys(settings.after).length > 0;
  const lastLayout = actions.filter(a => LAYOUTS.has(a.id)).at(-1)?.id;

  return (
    <section className="kit-settings-group" aria-labelledby="settings-shortcuts" data-settings="shortcuts">
      <h2 id="settings-shortcuts" className="kit-settings-group-title">
        {T.title}
      </h2>
      <p className="kit-settings-intro kit-settings-hint">{T.intro(mac)}</p>
      {groups.map((group, index) => (
        // The heading's id by the group's place: its title is in the page's language, and may have no Latin letter.
        <div key={group} role="group" aria-labelledby={`shortcuts-group-${index}`}>
          <h3 id={`shortcuts-group-${index}`} className="kit-settings-subtitle">
            {group}
          </h3>
          {actions.some(a => a.group === group && a.afterPrefixDefault) && (
            <p id={`shortcuts-after-${index}`} className="kit-settings-hint" data-shortcut-column="after">
              {SHORTCUTS_TEXT.afterPrefix}
            </p>
          )}
          {actions
            .filter(a => a.group === group)
            .map(action => {
              const id = `shortcut-${slug(action.id)}`;
              const afterId = `${id}-after`;
              const hasAfter = !!action.afterPrefixDefault;
              const storedAfter = settings.after[action.id];
              const current = bindings.get(action.id) ?? null;
              const fallback = defaultFor(action, mac);
              const stored = settings.keys[action.id];
              const blocked = resolved.blocked.get(action.id);
              const state =
                stored === null ? 'cleared' : stored ? 'own' : blocked ? 'blocked' : current ? 'default' : 'none';
              const label = fallback && keyLabel(fallback, mac);
              const status =
                state === 'default'
                  ? T.status.default
                  : state === 'own'
                    ? label
                      ? T.status.own(label)
                      : T.status.ownNoDefault
                    : state === 'cleared'
                      ? label
                        ? T.status.cleared(label)
                        : T.status.clearedNoDefault
                      : state === 'blocked' && blocked
                        ? T.status.blocked(label ?? '', actions.find(a => a.id === blocked.by)?.title ?? blocked.by)
                        : '';
              const record = (recorded: KeyChord): void => {
                const chord = asPressed(recorded, mac);
                const refusal = refusalOf(chord, action.id, { actions, bindings, fixed, mac });
                if (refusal) return note(action.id, sentence(refusal, chord, mac));
                note(action.id, null);
                void save(withKey(settings, action.id, chord));
              };
              // Cleared stays cleared: a later version giving the action a default does not bring a key back.
              const clear = (): void => {
                note(action.id, null);
                void save(withKey(settings, action.id, null));
              };
              const recordAfter = (recorded: KeyChord): void => {
                const chord = asPressed(recorded, mac);
                const refusal = refusalOfAfter(chord, action.id, { actions, after: resolved.after });
                if (refusal) return note(action.id, sentence(refusal, chord, mac));
                note(action.id, null);
                void save(withAfter(settings, action.id, chord));
              };
              const clearAfter = (): void => {
                note(action.id, null);
                void save(withAfter(settings, action.id, null));
              };
              const reset = (): void => {
                note(action.id, null);
                void save(withAfter(withKey(settings, action.id, undefined), action.id, undefined));
              };
              const row = (
                <div key={action.id} className="kit-settings-row" data-shortcut={action.id} data-origin={state}>
                  <div className="kit-settings-text">
                    <Label id={`${id}-label`} htmlFor={id} className="kit-settings-label">
                      {action.title}
                    </Label>
                    {action.id === PREFIX && <p className="kit-settings-hint">{SHORTCUTS_TEXT.terminalPrefixHint}</p>}
                    {action.id === TOOL_PALETTE && <p className="kit-settings-hint">{T.gesture.hint}</p>}
                    {status && <p className="kit-settings-hint">{status}</p>}
                    {notes[action.id] && (
                      <p className="kit-settings-note" role="alert">
                        {notes[action.id]}
                      </p>
                    )}
                  </div>
                  <div className="kit-settings-controls">
                    {action.id === TOOL_PALETTE && (
                      <Select
                        value={gestureOf(current)}
                        onValueChange={(value: string) => {
                          const next = value as Gesture;
                          if (next === 'off') clear();
                          else if (next !== 'custom') record(doubleTap(next));
                          // "Your combination": the field takes the keys.
                          else document.getElementById(id)?.focus();
                        }}>
                        <SelectTrigger aria-label={T.gesture.label(action.title)} className="w-44" data-gesture="">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TAP_KEYS.map(key => (
                            <SelectItem key={key} value={key}>
                              {T.gesture.double(keyLabel(doubleTap(key), mac).split(' ')[0])}
                            </SelectItem>
                          ))}
                          <SelectItem value="custom">{T.gesture.custom}</SelectItem>
                          <SelectItem value="off">{T.gesture.off}</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                    <HotkeyInput
                      id={id}
                      taps={action.id === TOOL_PALETTE}
                      className="kit-shortcut-field"
                      platform={mac ? 'mac' : 'other'}
                      value={current}
                      recordingText={T.field.recording}
                      emptyText={T.field.none}
                      onRecord={record}
                      onClear={clear}
                    />
                    {hasAfter && (
                      <HotkeyInput
                        id={afterId}
                        className="kit-shortcut-field"
                        aria-labelledby={`${id}-label shortcuts-after-${index}`}
                        data-shortcut-after=""
                        platform={mac ? 'mac' : 'other'}
                        value={resolved.after.get(action.id) ?? null}
                        recordingText={T.field.recording}
                        emptyText={T.field.none}
                        onRecord={recordAfter}
                        onClear={clearAfter}
                      />
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={T.clearLabel(action.title)}
                      title={T.clear}
                      disabled={!current}
                      onClick={clear}>
                      <XIcon aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={T.resetLabel(action.title)}
                      title={T.resetTitle(label || null)}
                      disabled={stored === undefined && storedAfter === undefined}
                      onClick={reset}>
                      <RotateCcwIcon aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              );
              if (action.id !== lastLayout || layoutPresets) return row;
              return [
                row,
                <p key="terminal-layouts-pro" className="kit-settings-hint" data-shortcut-note="terminalLayoutPresets">
                  <ProNotice feature="terminalLayoutPresets" place="settings-shortcuts" />
                </p>,
              ];
            })}
        </div>
      ))}
      <div className="kit-settings-actions">
        {before && !changed && (
          <p className="kit-settings-undo" role="status" data-reset-done="shortcuts">
            {T.resetDone}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setBefore(null);
                void save(before);
              }}>
              {T.undo}
            </Button>
          </p>
        )}
        <Button
          variant="outline"
          size="sm"
          disabled={!changed}
          onClick={() => {
            setNotes({});
            setBefore(settings);
            void save(DEFAULT_SHORTCUTS);
          }}>
          {T.resetAll}
        </Button>
      </div>
    </section>
  );
};
