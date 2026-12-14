/**
 * Settings → Projects & Companion → «Open tabs» (project-add-open-tab §4.2, §8.6): «Save the tab you are on to a project
 * from the toolbar menu». The setting is Chrome's `activeTab` itself — held is on, no key of its own. Turning it on asks
 * Chrome straight from the click, before anything else (Chrome grants a request only during a user gesture; for this
 * permission it shows nothing and answers at once); turning it off gives the permission back, and the links saved
 * stay. Under the switch: what it does, and Chrome's refusal when there is one. Where the edition does not offer it
 * (`offered`), it can be turned off and not on.
 */
import { SETTINGS_TEXT } from './settingsText';
import { useHeldPermissions } from '../useStart';
import { createDebug } from '@extension/logger';
import { PROJECT_OPEN_TAB_PERMISSION } from '@src/projects/projectOpenTab/permission';
import { Label } from '@workspace/ui/label';
import { Switch } from '@workspace/ui/switch';
import { useState } from 'react';
import type { PermissionsApi } from '../useStart';
import type { ReactElement } from 'react';

const debug = createDebug('extension:settings');
const NAMES = [PROJECT_OPEN_TAB_PERMISSION.name];
const WANTED = { permissions: NAMES };

export interface ProjectOpenTabBlockProps {
  /** chrome.permissions as the page uses it (the tests give a fake). */
  permissions: PermissionsApi;
  /** Whether the edition in force offers it (`Edition.projectOpenTab`); absent: it does. */
  offered?: boolean;
}

type Asking = 'waiting' | 'refused' | null;

export const ProjectOpenTabBlock = ({ permissions, offered = true }: ProjectOpenTabBlockProps): ReactElement => {
  const T = SETTINGS_TEXT.projectOpenTab;
  const held = useHeldPermissions(permissions, NAMES).has(PROJECT_OPEN_TAB_PERMISSION.name);
  const [asking, setAsking] = useState<Asking>(null);

  const turn = (on: boolean): void => {
    if (!on) {
      setAsking(null);
      // The log hears a fixed phrase only: Chrome's error may name a page.
      permissions.remove(WANTED).catch(() => debug.warn('give activeTab back'));
      return;
    }
    // Straight from the click, before anything else: Chrome grants it only for a request made during a gesture.
    let asked: Promise<boolean>;
    try {
      asked = permissions.request(WANTED);
    } catch (error) {
      asked = Promise.reject(error);
    }
    setAsking('waiting');
    asked.then(
      allowed => setAsking(allowed ? null : 'refused'),
      () => {
        setAsking('refused');
        debug.warn('ask for activeTab');
      },
    );
  };

  return (
    <section
      className="kit-settings-group"
      aria-labelledby="settings-project-open-tabs"
      data-settings="project-open-tabs">
      <h2 id="settings-project-open-tabs" className="kit-settings-group-title">
        {SETTINGS_TEXT.blocks.projectOpenTab}
      </h2>
      <div className="kit-settings-row" data-setting="project-open-tab-save">
        <div className="kit-settings-text">
          <Label htmlFor="settings-project-open-tab-save" className="kit-settings-label">
            {T.save}
          </Label>
          <span id="settings-project-open-tab-save-hint" className="kit-settings-hint">
            {T.saveHint}
          </span>
          {asking && (
            <span className="kit-settings-note" role="status" data-project-open-tab-note={asking}>
              {SETTINGS_TEXT.startPage[asking]}
            </span>
          )}
        </div>
        <div className="kit-settings-controls">
          <Switch
            id="settings-project-open-tab-save"
            aria-describedby="settings-project-open-tab-save-hint"
            checked={held}
            disabled={asking === 'waiting' || (!held && !offered)}
            onCheckedChange={turn}
          />
        </div>
      </div>
    </section>
  );
};
