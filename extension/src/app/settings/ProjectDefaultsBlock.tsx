/**
 * Settings → Projects & Companion → «Project defaults» (project-settings §4.3, §8.1): what every project does that does
 * not say otherwise in its own settings (the popover of its menu «⋯»): what Reopen opens, where its links open, whether
 * it opens in a window of its own, how a project with several folders is shown (once two views are built,
 * project-folders-tree), whose a folder's memory is, and from how many tabs at once «Open all» and Reopen ask first —
 * that one only here: it is about the person and the machine, not a project. Each choice is written at once to
 * `projects.defaults`; «Reset to defaults» takes the record away. The block «Tab groups» keeps its two switches: they
 * are the section's defaults too, under their keys of today, and the reset does not touch them.
 */
import { SETTINGS_TEXT } from './settingsText';
import { PROJECT_FOLDER_VIEWS } from '@src/projects/projectFolderView';
import {
  PROJECT_ASK_AT_BUILT_IN,
  PROJECT_ASK_AT_CHOICES,
  PROJECT_SECTION_BUILT_IN,
  PROJECT_SETTINGS_BUILT_IN,
} from '@src/projects/projectSettings/settings';
import { Button } from '@workspace/ui/button';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Switch } from '@workspace/ui/switch';
import { useEffect, useState } from 'react';
import type {
  ProjectAskAt,
  ProjectDefaultsChange,
  SectionProjectSettings,
} from '@src/projects/projectSettings/settings';
import type { ProjectSettingsStore } from '@src/projects/projectSettings/store';
import type { ReactElement, ReactNode } from 'react';

export interface ProjectDefaultsBlockProps {
  store: ProjectSettingsStore;
}

const Row = ({
  setting,
  label,
  labelId,
  hint,
  children,
}: {
  setting: string;
  label: ReactNode;
  labelId: string;
  hint?: string;
  children: ReactNode;
}): ReactElement => (
  <div className="kit-settings-row" data-setting={setting}>
    <div className="kit-settings-text">
      <span id={labelId} className="kit-settings-label">
        {label}
      </span>
      {hint && (
        <span id={`${labelId}-hint`} className="kit-settings-hint">
          {hint}
        </span>
      )}
    </div>
    <div className="kit-settings-controls">{children}</div>
  </div>
);

export const ProjectDefaultsBlock = ({ store }: ProjectDefaultsBlockProps): ReactElement => {
  const T = SETTINGS_TEXT.projectDefaults;
  const [section, setSection] = useState<SectionProjectSettings>(PROJECT_SECTION_BUILT_IN);
  useEffect(() => {
    let live = true;
    const read = (): void => void store.defaults().then(next => live && setSection(next));
    read();
    const undo = store.watch(heard => {
      if ('section' in heard) read();
    });
    return () => {
      live = false;
      undo();
    };
  }, [store]);

  const change = (next: ProjectDefaultsChange): void => {
    setSection(now => ({ ...now, ...next }) as SectionProjectSettings);
    void store.setDefaults(next);
  };
  const built = PROJECT_SETTINGS_BUILT_IN;
  const choice = <V extends string>(
    labelId: string,
    value: V,
    words: readonly (readonly [V, string])[],
    onChange: (value: V) => void,
  ): ReactElement => (
    <Select
      value={value}
      onValueChange={(next: string) => {
        const found = words.find(([key]) => key === next);
        if (found) onChange(found[0]);
      }}>
      <SelectTrigger aria-labelledby={labelId} className="w-64" data-setting-value={value}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {words.map(([key, said]) => (
          <SelectItem key={key} value={key} data-choice={key}>
            {said}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  const askWords = PROJECT_ASK_AT_CHOICES.map(n => [String(n), n === 0 ? T.askNever : String(n)] as const);
  const askAt: ProjectAskAt = section.askAt ?? PROJECT_ASK_AT_BUILT_IN;
  return (
    <section
      className="kit-settings-group"
      aria-labelledby="settings-project-defaults"
      data-settings="project-defaults">
      <h2 id="settings-project-defaults" className="kit-settings-group-title">
        {SETTINGS_TEXT.blocks.projectDefaults}
      </h2>
      <Row setting="project-reopen" label={T.reopen} labelId="settings-project-reopen">
        {choice(
          'settings-project-reopen',
          section.reopen ?? built.reopen,
          [
            ['all', T.reopenAll],
            ['page', T.reopenPage],
          ],
          reopen => change({ reopen }),
        )}
      </Row>
      <Row setting="project-link-place" label={T.links} labelId="settings-project-link-place">
        {choice(
          'settings-project-link-place',
          section.linkPlace ?? built.linkPlace,
          [
            ['beside', T.linksBeside],
            ['end', T.linksEnd],
          ],
          linkPlace => change({ linkPlace }),
        )}
      </Row>
      <Row
        setting="project-own-window"
        label={
          <Label htmlFor="settings-project-own-window" className="kit-settings-label">
            {T.ownWindow}
          </Label>
        }
        labelId="settings-project-own-window-label"
        hint={T.ownWindowHint}>
        <Switch
          id="settings-project-own-window"
          aria-describedby="settings-project-own-window-label-hint"
          checked={section.ownWindow ?? built.ownWindow}
          onCheckedChange={ownWindow => change({ ownWindow })}
        />
      </Row>
      {PROJECT_FOLDER_VIEWS.length > 1 && (
        <Row
          setting="project-folder-view"
          label={T.folders}
          labelId="settings-project-folder-view"
          hint={T.foldersHint}>
          {choice(
            'settings-project-folder-view',
            section.folderView ?? built.folderView,
            [
              ['one', T.foldersOne],
              ['tree', T.foldersTree],
            ],
            folderView => change({ folderView }),
          )}
        </Row>
      )}
      <Row
        setting="project-folder-memory"
        label={T.memory}
        labelId="settings-project-folder-memory"
        hint={T.memoryHint}>
        {choice(
          'settings-project-folder-memory',
          section.folderMemory ?? built.folderMemory,
          [
            ['shared', T.memoryShared],
            ['own', T.memoryOwn],
          ],
          folderMemory => change({ folderMemory }),
        )}
      </Row>
      <Row setting="project-ask-at" label={T.askAt} labelId="settings-project-ask-at">
        {choice('settings-project-ask-at', String(askAt), askWords, value =>
          change({ askAt: Number(value) as ProjectAskAt }),
        )}
      </Row>
      <div className="kit-settings-row" data-project-defaults-footer="">
        <span className="kit-settings-hint" data-project-defaults-override="">
          {T.override}
        </span>
        <Button variant="link" size="sm" data-project-defaults-reset="" onClick={() => void store.clearDefaults()}>
          {T.reset}
        </Button>
      </div>
    </section>
  );
};
