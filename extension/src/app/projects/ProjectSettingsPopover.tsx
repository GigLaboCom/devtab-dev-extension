/**
 * A project's own settings (project-settings §2 п. 2, §8.3): the popover on the project's bar, opened by «Project
 * settings…» in its menu «⋯» and by the command of that name — the one place a project's settings change (Settings
 * holds only the section's defaults). Each setting offers «Default (…)» — no word of the project's own, the section's
 * value now in the brackets, followed as Settings changes in any tab — and the project's own values; a choice is
 * written at once, one field one write, no «Save». «Use the section’s settings» takes the project's record away.
 *
 *   Tab group, Fold the others, Own window   Default / On / Off (a segmented radio group). «On» for the tab group asks
 *            Chrome for `tabGroups` straight from the click when it is not held, and keeps nothing when Chrome refuses
 *            (§4.6); a change after which no project and not the section want groups gives the permission back.
 *   Reopen opens, Links open, Folders        the kit's select. «Folders» shows once two views are built (project-folders-
 *            tree; `PROJECT_FOLDER_VIEWS`).
 *   Folder memory   for a project with folders: the project's, and — from two folders — each folder's over it; own chosen,
 *            the project's copy is made of the shared memory first (a refused copy keeps no choice); an own copy kept
 *            while shared is chosen can be forgotten («Forget this project’s own memory of {folder}», with «Undo»).
 *
 * Where the edition does not offer them (`offered`), the choices are inactive and «Use the section’s settings» is not;
 * without the edition's tab groups (`groups`) the tab group and the folding are inactive. Focus goes to the first group
 * of choices; Escape closes and gives the focus back to the «⋯» button (`anchor`). For e2e: `data-project-settings`,
 * `data-project-setting="<name>"`.
 */
import { TEXT, printable } from './text';
import { useProjectSettings } from './useProjectSettings';
import { createDebug } from '@extension/logger';
import { PROJECT_FOLDER_VIEWS } from '@src/projects/projectFolderView';
import {
  chooseFolderMemory,
  foldersWithOwnMemory,
  forgetOwnFolderMemory,
} from '@src/projects/projectSettings/folderMemory';
import { folderMemoryFor } from '@src/projects/projectSettings/settings';
import { Button } from '@workspace/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '@workspace/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { useEffect, useId, useRef, useState } from 'react';
import type { FolderMemoryDeps } from '@src/projects/projectSettings/folderMemory';
import type { ProjectFolderMemory, ProjectSettingsChange, ProjectSwitch } from '@src/projects/projectSettings/settings';
import type { ProjectSettingsStore, ProjectSettingsWrite } from '@src/projects/projectSettings/store';
import type { ProjectTabGroupPermission } from '@src/projects/projectTabGroup/permission';
import type { ReactElement, ReactNode } from 'react';

const debug = createDebug('extension:projects');

/** The value of «Default» in a choice: no word of the project's own. */
const DEFAULT = 'default';

/** «Default (off)»: the section's value in the words of the same choice, its first letter small. */
const defaultOf = (value: string): string =>
  TEXT.projectSettings.default(value.charAt(0).toLocaleLowerCase() + value.slice(1));

export interface ProjectSettingsPopoverProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  /** The «⋯» menu the popover stands under; the focus goes back to its button. */
  anchor: ReactNode;
  project: { id: string; name: string; folders: readonly { id: string; name: string }[] };
  store: ProjectSettingsStore;
  /** `tabGroups`, asked for from the click and given back; absent — «On» for the tab group asks nothing. */
  permission?: ProjectTabGroupPermission;
  /** Where a folder's memory is kept, for the project's own copy; absent — none is made. */
  folderMemory?: () => FolderMemoryDeps | null;
  /** What the page holds of a folder's memory is written first, before a copy (the page's `ProjectMemory.flush`). */
  onFlush?(): void;
  /** The edition offers a project's own settings (`projectOwnSettings`); absent — it does. */
  offered?: boolean;
  /** The edition keeps a project's tabs in groups (`projectTabGroup`); absent — it does. */
  groups?: boolean;
  /** «Forgot this project’s own memory of {folder}.» with its «Undo»: the page's line under the bar. */
  onSaid?(text: string, undo: () => Promise<void>): void;
}

/** A row of the popover: its label, its control and what it says under it. */
const Row = ({
  name,
  label,
  labelId,
  hint,
  note,
  children,
}: {
  name: string;
  label: string;
  labelId: string;
  hint?: string;
  note?: string | null;
  children: ReactNode;
}): ReactElement => (
  <div className="kit-projects-project-settings-row" data-project-setting={name}>
    <span id={labelId} className="kit-projects-project-settings-label">
      {label}
    </span>
    {children}
    {hint && <span className="kit-projects-project-settings-hint">{hint}</span>}
    {note && (
      <span className="kit-projects-project-settings-note" role="status" data-project-setting-note="">
        {note}
      </span>
    )}
  </div>
);

export const ProjectSettingsPopover = ({
  open,
  onOpenChange,
  anchor,
  project,
  store,
  permission,
  folderMemory,
  onFlush,
  offered = true,
  groups = true,
  onSaid,
}: ProjectSettingsPopoverProps): ReactElement => {
  const T = TEXT.projectSettings;
  const ids = useId();
  const content = useRef<HTMLDivElement | null>(null);
  const anchorBox = useRef<HTMLSpanElement | null>(null);
  const { own, section } = useProjectSettings(store, project.id);
  const [held, setHeld] = useState<boolean | null>(null);
  const [asking, setAsking] = useState<'waiting' | 'refused' | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [ownCopies, setOwnCopies] = useState<readonly string[]>([]);
  const [copies, setCopies] = useState(0);
  const folders = project.folders;
  const folderIds = folders.map(f => f.id).join(' ');

  // Whether Chrome holds `tabGroups` now, followed while the popover is open.
  useEffect(() => {
    if (!open || !permission) return;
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
  }, [open, permission]);
  // Which folders keep an own copy now: «Forget…» is offered for them while shared is chosen.
  useEffect(() => {
    const deps = folderMemory?.();
    if (!open || !deps) return;
    let live = true;
    void foldersWithOwnMemory(deps, project.id, folderIds ? folderIds.split(' ') : []).then(
      kept => live && setOwnCopies(kept),
    );
    return () => {
      live = false;
    };
  }, [open, folderMemory, project.id, folderIds, copies, own]);
  useEffect(() => {
    if (open) return;
    setAsking(null);
    setSaid(null);
  }, [open]);

  /** What a write came to: nothing said when it was kept (the store's own phrase went to the log otherwise). */
  const wrote = (answer: ProjectSettingsWrite, notSaved = T.notSaved): void => setSaid(answer.ok ? null : notSaved);
  /** Gives `tabGroups` back when, after this change, neither the section nor any project wants groups. */
  const giveBackIfNobodyWants = async (): Promise<void> => {
    if (!permission || (await store.anyWants('group', 'on'))) return;
    if (await permission.contains()) {
      debug.warn('give tabGroups back');
      void permission.remove();
    }
  };
  const change = (next: ProjectSettingsChange): void => {
    void store.set(project.id, next, { folders: folders.map(f => f.id) }).then(answer => {
      wrote(answer);
      if ('group' in next && next.group !== 'on') void giveBackIfNobodyWants();
    });
  };

  const switchOf = (value: ProjectSwitch | undefined): string => value ?? DEFAULT;
  const switchValue = (value: string): ProjectSwitch | null | undefined =>
    value === DEFAULT ? null : value === 'on' || value === 'off' ? value : undefined;

  /** «On» for the tab group: Chrome is asked straight from the click when `tabGroups` is not held. */
  const chooseGroup = (value: string): void => {
    const next = switchValue(value);
    if (next === undefined) return;
    if (next !== 'on' || !permission || held === true) {
      setAsking(null);
      change({ group: next });
      return;
    }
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
        change({ group: 'on' });
      },
      () => {
        setAsking('refused');
        debug.warn('ask for tabGroups');
      },
    );
  };

  const chooseMemory = (next: Pick<ProjectSettingsChange, 'folderMemory' | 'folderMemoryOf'>): void => {
    onFlush?.();
    void chooseFolderMemory(
      store,
      folderMemory?.() ?? null,
      { id: project.id, folders: folders.map(f => f.id) },
      next,
    ).then(answer => {
      wrote(answer, T.memoryNotSaved);
      setCopies(n => n + 1);
    });
  };
  const forget = async (folder: { id: string; name: string }): Promise<void> => {
    const deps = folderMemory?.();
    if (!deps) return;
    const undo = await forgetOwnFolderMemory(deps, project.id, folder.id);
    setCopies(n => n + 1);
    onSaid?.(T.memoryForgotten(printable(folder.name)), async () => {
      await undo();
      setCopies(n => n + 1);
    });
  };

  const takeSection = (): void => {
    const hadGroup = own?.group === 'on';
    void store.clear(project.id).then(answer => {
      wrote(answer);
      if (hadGroup) void giveBackIfNobodyWants();
    });
  };

  const onOff = (on: boolean): string => (on ? T.on : T.off);
  const reopenWords = { all: T.reopenAll, page: T.reopenPage } as const;
  const linkWords = { beside: T.linksBeside, end: T.linksEnd } as const;
  const viewWords = { one: T.foldersOne, tree: T.foldersTree } as const;
  const memoryWords = { shared: T.memoryShared, own: T.memoryOwn } as const;
  const sectionView = section.folderView ?? 'tree';
  const sectionMemory: ProjectFolderMemory = section.folderMemory ?? 'shared';
  const views = PROJECT_FOLDER_VIEWS.length > 1;
  const disabled = !offered;
  const groupNote =
    asking === 'waiting'
      ? T.waiting
      : asking === 'refused'
        ? T.refused
        : own?.group === 'on' && held === false
          ? T.removed
          : null;

  const segmented = (
    name: 'group' | 'fold' | 'ownWindow',
    value: string,
    sectionOn: boolean,
    onChange: (value: string) => void,
    off: boolean,
  ): ReactElement => (
    <ToggleGroup
      type="single"
      variant="segmented"
      size="sm"
      aria-labelledby={`${ids}-${name}`}
      disabled={off}
      value={value}
      onValueChange={(next: string) => {
        // Radix offers '' when the pressed item is pressed again; one is always chosen.
        if (next) onChange(next);
      }}>
      <ToggleGroupItem value={DEFAULT} data-choice={DEFAULT}>
        {defaultOf(onOff(sectionOn))}
      </ToggleGroupItem>
      <ToggleGroupItem value="on" data-choice="on">
        {T.on}
      </ToggleGroupItem>
      <ToggleGroupItem value="off" data-choice="off">
        {T.off}
      </ToggleGroupItem>
    </ToggleGroup>
  );

  const select = <V extends string>(
    name: string,
    value: V | undefined,
    words: Readonly<Record<V, string>>,
    sectionValue: V,
    onChange: (value: V | null) => void,
    defaultWords?: string,
  ): ReactElement => (
    <Select
      value={value ?? DEFAULT}
      disabled={disabled}
      onValueChange={(next: string) => {
        if (next === DEFAULT) onChange(null);
        else if (next in words) onChange(next as V);
      }}>
      <SelectTrigger
        aria-labelledby={`${ids}-${name}`}
        className="w-full"
        data-project-setting-value={value ?? DEFAULT}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={DEFAULT}>{defaultWords ?? defaultOf(words[sectionValue])}</SelectItem>
        {(Object.keys(words) as V[]).map(key => (
          <SelectItem key={key} value={key}>
            {words[key]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor asChild>
        <span ref={anchorBox} className="kit-projects-project-settings-anchor">
          {anchor}
        </span>
      </PopoverAnchor>
      <PopoverContent
        ref={content}
        align="end"
        className="kit-projects-project-settings"
        aria-labelledby={`${ids}-title`}
        data-project-settings={project.id}
        onOpenAutoFocus={event => {
          event.preventDefault();
          content.current?.querySelector<HTMLElement>('[role="radio"], button, [role="combobox"]')?.focus();
        }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          anchorBox.current?.querySelector<HTMLElement>('[data-project-menu]')?.focus();
        }}>
        <h2 id={`${ids}-title`} className="kit-projects-project-settings-title">
          {T.title(printable(project.name))}
        </h2>
        <Row name="group" label={T.group} labelId={`${ids}-group`} note={groupNote}>
          {segmented(
            'group',
            switchOf(own?.group),
            section.group,
            chooseGroup,
            disabled || !groups || asking === 'waiting',
          )}
        </Row>
        <Row name="fold" label={T.fold} labelId={`${ids}-fold`} hint={T.foldHint}>
          {segmented(
            'fold',
            switchOf(own?.fold),
            section.fold,
            value => {
              const next = switchValue(value);
              if (next !== undefined) change({ fold: next });
            },
            disabled || !groups,
          )}
        </Row>
        <Row name="reopen" label={T.reopen} labelId={`${ids}-reopen`}>
          {select('reopen', own?.reopen, reopenWords, section.reopen ?? 'all', reopen => change({ reopen }))}
        </Row>
        <Row name="linkPlace" label={T.links} labelId={`${ids}-linkPlace`}>
          {select('linkPlace', own?.linkPlace, linkWords, section.linkPlace ?? 'beside', linkPlace =>
            change({ linkPlace }),
          )}
        </Row>
        <Row name="ownWindow" label={T.ownWindow} labelId={`${ids}-ownWindow`} hint={T.ownWindowHint}>
          {segmented(
            'ownWindow',
            switchOf(own?.ownWindow),
            section.ownWindow ?? false,
            value => {
              const next = switchValue(value);
              if (next !== undefined) change({ ownWindow: next });
            },
            disabled,
          )}
        </Row>
        {views && (
          <Row name="folderView" label={T.folders} labelId={`${ids}-folderView`} hint={T.foldersHint}>
            {select('folderView', own?.folderView, viewWords, sectionView, folderView => change({ folderView }))}
          </Row>
        )}
        {folders.length > 0 && (
          <Row name="folderMemory" label={T.memory} labelId={`${ids}-folderMemory`} hint={T.memoryHint}>
            {select('folderMemory', own?.folderMemory, memoryWords, sectionMemory, folderMemory =>
              chooseMemory({ folderMemory }),
            )}
            {folders.length > 1 &&
              folders.map(folder => (
                <div
                  key={folder.id}
                  className="kit-projects-project-settings-folder"
                  data-project-setting-folder={folder.id}>
                  <span id={`${ids}-folderMemory-${folder.id}`} className="kit-projects-project-settings-label">
                    {printable(folder.name)}
                  </span>
                  {select(
                    `folderMemory-${folder.id}`,
                    own?.folderMemoryOf?.[folder.id],
                    memoryWords,
                    sectionMemory,
                    word => chooseMemory({ folderMemoryOf: { [folder.id]: word } }),
                    T.memoryAsProject,
                  )}
                </div>
              ))}
            {folders
              .filter(f => ownCopies.includes(f.id) && folderMemoryFor(own, section, f.id) === 'shared')
              .map(folder => (
                <Button
                  key={folder.id}
                  variant="link"
                  size="sm"
                  className="kit-projects-project-settings-forget"
                  data-project-settings-forget={folder.id}
                  disabled={disabled}
                  onClick={() => void forget(folder)}>
                  {T.memoryForget(printable(folder.name))}
                </Button>
              ))}
          </Row>
        )}
        {said && (
          <p className="kit-projects-project-settings-note" role="status" data-project-settings-said="">
            {said}
          </p>
        )}
        <div className="kit-projects-project-settings-actions">
          <Button
            variant="outline"
            size="sm"
            data-project-settings-reset=""
            disabled={own === null}
            onClick={takeSection}>
            {T.useSection}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
