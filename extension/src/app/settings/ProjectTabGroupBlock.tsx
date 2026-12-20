/**
 * Settings → Projects & Companion → «Tab groups» (project-tab-group §4.1, §8.2): «Keep each project's tabs in a tab
 * group» and «Fold the other projects' groups when a project comes forward». Turning the first on asks Chrome for
 * `tabGroups` straight from the click — before anything else, as Chrome shows its prompt only during a user gesture —
 * and keeps the setting only when Chrome allows it; turning it off gives the permission back — only when no project
 * wants groups of its own either (project-settings §4.6: «Tab group» «On» in a project's settings). Both are the
 * section's defaults now: a project can say otherwise in its own settings, the line under the first says so. What it
 * says under the switch: Chrome asking, Chrome's refusal, the permission taken away (`blocked`), a browser without
 * `chrome.tabGroups` (`unsupported`). The second can be changed only while the first is on. Where the edition does not
 * offer it (`offered`), it can be turned off and not on. The words of Chrome's prompt are Chrome's, never translated.
 */
import { SETTINGS_TEXT } from './settingsText';
import { createDebug } from '@extension/logger';
import { PROJECT_TAB_GROUP_PERMISSION } from '@src/projects/projectTabGroup/permission';
import { PROJECT_TAB_GROUP_DEFAULTS } from '@src/projects/projectTabGroup/settings';
import { Label } from '@workspace/ui/label';
import { Switch } from '@workspace/ui/switch';
import { useEffect, useState } from 'react';
import type { ProjectSettingsStore } from '@src/projects/projectSettings/store';
import type { ProjectTabGroupPhrase } from '@src/projects/projectTabGroup/keeper';
import type { ProjectTabGroupPermission } from '@src/projects/projectTabGroup/permission';
import type { ProjectTabGroupSettings, ProjectTabGroupSettingsStore } from '@src/projects/projectTabGroup/settings';
import type { ReactElement } from 'react';

const debug = createDebug('extension:settings');
/** The page says only the keeper's fixed phrase: never Chrome's error. */
const ASK_FAILED: ProjectTabGroupPhrase = 'ask for tabGroups';
/** And, giving the permission back, project-settings' fixed phrase. */
const GIVE_BACK = 'give tabGroups back';

/** The first setting's state: what is kept and what Chrome holds. */
export type ProjectTabGroupState = 'off' | 'on' | 'blocked' | 'unsupported';

export const projectTabGroupState = (keep: boolean, held: boolean, supported: boolean): ProjectTabGroupState =>
  !keep ? 'off' : !held ? 'blocked' : !supported ? 'unsupported' : 'on';

export interface ProjectTabGroupBlockProps {
  permission: ProjectTabGroupPermission;
  settings: ProjectTabGroupSettingsStore;
  /** Whether the edition in force offers it (`Edition.projectTabGroup`); absent: it does. */
  offered?: boolean;
  /** The projects' own settings (project-settings): `tabGroups` stays while one of them wants groups; absent — none. */
  projectSettings?: Pick<ProjectSettingsStore, 'anyWants'>;
}

type Asking = 'waiting' | 'refused' | null;

export const ProjectTabGroupBlock = ({
  permission,
  settings,
  offered = true,
  projectSettings,
}: ProjectTabGroupBlockProps): ReactElement => {
  const T = SETTINGS_TEXT.projectTabGroup;
  const [kept, setKept] = useState<ProjectTabGroupSettings>(PROJECT_TAB_GROUP_DEFAULTS);
  const [held, setHeld] = useState(false);
  const [asking, setAsking] = useState<Asking>(null);

  useEffect(() => {
    let live = true;
    void settings.get().then(next => live && setKept(next));
    const undo = settings.subscribe(next => live && setKept(next));
    return () => {
      live = false;
      undo();
    };
  }, [settings]);
  useEffect(() => {
    let live = true;
    const refresh = (): void => void permission.contains().then(next => live && setHeld(next));
    refresh();
    const added = permission.onAdded(refresh);
    const removed = permission.onRemoved(refresh);
    return () => {
      live = false;
      added();
      removed();
    };
  }, [permission]);

  const state = projectTabGroupState(kept.keep, held, permission.supported());
  const note = asking ?? (state === 'blocked' ? 'removed' : state === 'unsupported' ? 'unsupported' : null);
  const noteText =
    note === 'unsupported'
      ? T.unsupported
      : note === 'waiting' || note === 'refused' || note === 'removed'
        ? SETTINGS_TEXT.startPage[note]
        : null;

  const turn = (on: boolean): void => {
    if (!on) {
      setAsking(null);
      // Given back, as a start page's part gives back what it asked for, once no project wants groups of its own
      // (project-settings §4.6); the groups stay in the browser as they are.
      void settings
        .set({ keep: false })
        .then(() => projectSettings?.anyWants('group', 'on') ?? false)
        .then(
          wanted => {
            if (wanted) return;
            debug.warn(GIVE_BACK);
            void permission.remove();
          },
          () => undefined,
        );
      return;
    }
    // Straight from the click, before anything else: Chrome shows its prompt only for a request made during a gesture.
    let asked: Promise<boolean>;
    try {
      asked = permission.request();
    } catch (error) {
      asked = Promise.reject(error);
    }
    setAsking('waiting');
    asked.then(
      allowed => {
        if (!allowed) {
          setAsking('refused');
          return;
        }
        setAsking(null);
        setHeld(true);
        void settings.set({ keep: true });
      },
      () => {
        setAsking('refused');
        debug.warn(ASK_FAILED);
      },
    );
  };

  const on = state === 'on';
  return (
    <section
      className="kit-settings-group"
      aria-labelledby="settings-project-tab-groups"
      data-settings="project-tab-groups">
      <h2 id="settings-project-tab-groups" className="kit-settings-group-title">
        {SETTINGS_TEXT.blocks.projectTabGroup}
      </h2>
      <div className="kit-settings-row" data-setting="project-tab-group">
        <div className="kit-settings-text">
          <Label htmlFor="settings-project-tab-group" className="kit-settings-label">
            {T.keep}
          </Label>
          <span id="settings-project-tab-group-hint" className="kit-settings-hint">
            {T.keepHint} {SETTINGS_TEXT.startPage.asks(PROJECT_TAB_GROUP_PERMISSION.warning)}
          </span>
          <span className="kit-settings-hint" data-project-defaults-override="">
            {SETTINGS_TEXT.projectDefaults.override}
          </span>
          {noteText && (
            <span className="kit-settings-note" role="status" data-project-tab-group-note={note}>
              {noteText}
            </span>
          )}
        </div>
        <div className="kit-settings-controls">
          <Switch
            id="settings-project-tab-group"
            aria-describedby="settings-project-tab-group-hint"
            checked={on}
            disabled={asking === 'waiting' || (!offered && !on)}
            onCheckedChange={turn}
          />
        </div>
      </div>
      <div className="kit-settings-row" data-setting="project-tab-group-fold">
        <div className="kit-settings-text">
          <Label htmlFor="settings-project-tab-group-fold" className="kit-settings-label">
            {T.fold}
          </Label>
          <span id="settings-project-tab-group-fold-hint" className="kit-settings-hint">
            {T.foldHint}
          </span>
        </div>
        <div className="kit-settings-controls">
          <Switch
            id="settings-project-tab-group-fold"
            aria-describedby="settings-project-tab-group-fold-hint"
            checked={kept.fold}
            disabled={!on}
            onCheckedChange={fold => void settings.set({ fold })}
          />
        </div>
      </div>
    </section>
  );
};
