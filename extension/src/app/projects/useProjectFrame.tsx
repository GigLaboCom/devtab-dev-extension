/**
 * What every project's page has, whatever parts it shows (project-entity §4.8): the tab says whose it is; the bar's
 * mark, name — the switcher, or the name's field while it is renamed —, menu «⋯» and «Remove»; the project's links
 * (project-links) and «Reopen» (project-tab-group §4.16) with its questions; a new window (project-mark); the project's
 * own settings (project-settings: «Project settings…» in the menu opens the popover under it,
 * ./ProjectSettingsPopover.tsx) and what they say to the switcher — a project with «Own window» opens in its window
 * (`openProjectWhere`); and the commands of a project — «Switch project…», «Previous project», «Reopen project»,
 * «Project settings…». The page of a folder
 * (ProjectsPage.tsx `Workspace`) adds the folder's parts, the page of the project's parts (./ProjectPartsView.tsx) its
 * links in full width.
 */
import { ProjectMarkButton, ProjectMarkChip } from './ProjectMark';
import { ProjectMenu, ProjectNameField, projectEntityMenuItems } from './ProjectMenu';
import { ProjectReopenDialog } from './ProjectReopenDialog';
import { ProjectSettingsNote } from './ProjectSettingsNote';
import { ProjectSettingsPopover } from './ProjectSettingsPopover';
import { ProjectSwitcher } from './ProjectSwitcher';
import { ProjectRemove } from './RemoveProjectDialog';
import { TEXT, printable } from './text';
import { useProjectLinks } from './useProjectLinks';
import { useProjectKeep, usePreviousProject } from './useProjectMemory';
import { useProjectReopen } from './useProjectReopen';
import { useOpenProjectWhere, useProjectSettings } from './useProjectSettings';
import { go, routeHash } from '../route';
import { hintOf, useOffer } from '../shell/sectionKeys';
import { createDebug } from '@extension/logger';
import { sectionProject } from '@src/projects/tabProject';
import { Button } from '@workspace/ui/button';
import { useEffect, useMemo, useState } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { ProjectMenuItem } from './ProjectMenu';
import type { SwitcherProject } from './ProjectSwitcher';
import type { ProjectRemoveProps } from './RemoveProjectDialog';
import type { ProjectMarksNow } from './useProjectMarks';
import type { ProjectReopenNow } from './useProjectReopen';
import type { ProjectsBehaviors, ProjectLinksBehaviors } from '@src/projects/behaviors';
import type { ProjectLink, ProjectLinks } from '@src/projects/projectLinks/store';
import type { ShownProjectEntity } from '@src/projects/projectRoute';
import type { RecentProject } from '@src/projects/recentProjects';
import type { ReactElement } from 'react';

const debug = createDebug('extension:projects');

export interface ProjectFrameProps {
  behaviors: ProjectsBehaviors;
  keys?: SectionKeys;
  entity: ShownProjectEntity;
  /** Whether the registry keeps the project (its name can be changed). */
  kept: boolean;
  /** Whether the edition in force lets the person choose the project's mark. */
  projectMarkChoice: boolean;
  /** Whether the edition in force has a project's list of links (project-links). */
  projectLinkList: boolean;
  /** The marks of the projects (./useProjectMarks.ts). */
  marks: ProjectMarksNow;
  /** The switcher's projects. */
  rows: readonly SwitcherProject[];
  recent: readonly RecentProject[];
  /** Whether the companion is connected now. */
  connected: boolean;
  /** The projects with edits not written yet. */
  unsaved: ReadonlySet<string>;
  /** How many terminals run in each project; absent: not said. */
  terminals?: () => Promise<ReadonlyMap<string, number>>;
  /** Whether «New project…» is offered (the edition's `projectWithoutFolder`). */
  newProject: boolean;
  /** The first folder's name as the companion lists it; null — no folder, or not known now. */
  folderName: string | null;
  /** «Remove»: what it does, by the project's parts. */
  remove: Omit<ProjectRemoveProps, 'name'>;
  /** The menu's items of the project's parts (project-parts §4.5: folders, merge), after this task's own. */
  partItems?: readonly ProjectMenuItem[];
  /** The folder button of a project with several folders (project-parts §4.3). */
  folderSwitcher?: ReactElement;
  /** The line of the last action on the project's parts, with «Undo», under the bar. */
  note?: ReactElement | null;
  /** Whether the edition offers a project's own settings (`projectOwnSettings`, project-settings); absent — it does. */
  projectOwnSettings?: boolean;
  /** Whether the edition keeps a project's tabs in groups (`projectTabGroup`); absent — it does. */
  projectTabGroup?: boolean;
  /**
   * Whether the project's settings popover is open, kept by the section: it stays open while the folder's page is made
   * again under another memory key (project-settings §4.11); absent — the frame's own.
   */
  settingsOpen?: boolean;
  onSettingsOpenChange?(open: boolean): void;
}

export interface ProjectFrame {
  /** The bar's pieces (./ProjectBar.tsx). */
  bar: {
    name: string;
    switcher: ReactElement;
    projectMark: ReactElement;
    projectMenu?: ReactElement;
    folderSwitcher?: ReactElement;
    remove: ReactElement;
  };
  /** The line of the last action on the project's parts, under the bar; null — none. */
  note: ReactElement | null;
  /** The project's links where the edition has them: the behaviours, the store, the list. */
  links: { behaviors: ProjectLinksBehaviors; store: ProjectLinks; list: readonly ProjectLink[] | null } | null;
  reopening: ProjectReopenNow;
  /** The project in a new window (the switcher's Shift+Enter, the parts page's button); absent: none offered. */
  toWindow?: (id: string) => void;
  /** Reopen's questions. */
  dialogs: ReactElement;
  /** From how many tabs at once «Open all» and Reopen ask first (the section's; 0 — never). */
  askAt: number;
  /** The line about the project's own settings, for its parts page (project-settings §2 п. 4); null — none. */
  settingsNote: ReactElement | null;
}

export const useProjectFrame = ({
  behaviors,
  keys,
  entity,
  kept,
  projectMarkChoice,
  projectLinkList,
  marks,
  rows,
  recent,
  connected,
  unsaved,
  terminals,
  newProject,
  folderName,
  remove,
  partItems = [],
  folderSwitcher,
  note = null,
  projectOwnSettings = true,
  projectTabGroup = true,
  settingsOpen: settingsOpenGiven,
  onSettingsOpenChange,
}: ProjectFrameProps): ProjectFrame => {
  const owner = useMemo(() => ({ id: entity.id, name: entity.name }), [entity.id, entity.name]);
  // The tab says whose project it is (src/projects/tabProject.ts): the section names the project it shows.
  useEffect(() => {
    sectionProject.say(owner);
    return () => sectionProject.say(null);
  }, [owner]);
  // Opened: first among the recent projects (renamed: with its new name) — the demo's projects too (demo-projects).
  useProjectKeep(undefined, owner, behaviors.recent);
  // A project in a new window (the switcher's Shift+Enter): refused, nothing opens and nothing is said on the page.
  const openWindow = behaviors.openWindow;
  const toWindow = useMemo(
    () =>
      openWindow &&
      ((id: string) =>
        void openWindow(routeHash({ section: 'projects', project: id })).catch(() =>
          debug.warn('the browser gave no new window'),
        )),
    [openWindow],
  );
  // The project's links (project-links), kept where every project's are.
  const linkBehaviors = projectLinkList ? behaviors.projectLinks : undefined;
  const linkStore = linkBehaviors?.store;
  const links = useProjectLinks(linkStore, entity.id);
  // «Reopen project»: the project's page and its links at once, in its tab group; from the switcher, another's too.
  const makeReopen = behaviors.projectReopen;
  const reopenSeam = useMemo(
    () =>
      makeReopen?.(
        linkBehaviors && linkStore
          ? { store: linkStore, opener: linkBehaviors.opener, tabs: linkBehaviors.tabs }
          : undefined,
      ),
    [makeReopen, linkBehaviors, linkStore],
  );
  const reopening = useProjectReopen(reopenSeam, owner);
  const { reopenHere, reopenOther } = reopening;
  const reopenFromSwitcher = useMemo(
    () => (reopenHere && reopenOther ? (id: string) => (id === entity.id ? reopenHere() : reopenOther(id)) : undefined),
    [reopenHere, reopenOther, entity.id],
  );
  // The switcher opened by its command, and the project this tab showed before.
  const [switching, setSwitching] = useState(0);
  const previous = usePreviousProject(entity.id, recent);
  // The project's own settings (project-settings): the popover from the menu «⋯» and the command, its line.
  const settingsStore = behaviors.projectSettings;
  const settingsNow = useProjectSettings(settingsStore, entity.id);
  const [settingsOpenHere, setSettingsOpenHere] = useState(false);
  const settingsOpen = settingsOpenGiven ?? settingsOpenHere;
  const setSettingsOpen = onSettingsOpenChange ?? setSettingsOpenHere;
  const [settingsSaid, setSettingsSaid] = useState<{ text: string; undo: () => Promise<void> } | null>(null);
  useOffer(keys, {
    'projects:switch': () => setSwitching(n => n + 1),
    ...(previous && { 'projects:previous-project': () => go(routeHash({ section: 'projects', project: previous })) }),
    ...(reopenHere && { 'projects:reopen': reopenHere }),
    ...(settingsStore && { 'projects:settings': () => setSettingsOpen(true) }),
  });
  // A chosen project opens where its setting «Own window» says (project-settings §4.8); ⌘ and ⇧ as before.
  const openWhere = useOpenProjectWhere(behaviors);
  // The name on the bar becomes a field while the project is renamed (the menu's «Rename…»).
  const [renaming, setRenaming] = useState(false);
  const entities = behaviors.entities;
  // A refused rename keeps the old name; the registry logs its own fixed phrase.
  const rename = async (name: string | null): Promise<void> => {
    if (entities && name !== null) await entities.rename(entity.id, name);
  };
  const items =
    kept && entities
      ? [
          ...projectEntityMenuItems({
            entity,
            folderName,
            onRename: () => setRenaming(true),
            onFolderName: () => void entities.rename(entity.id, null),
          }),
          ...partItems,
          ...(settingsStore
            ? [
                {
                  id: 'project-settings',
                  label: TEXT.projectSettings.menu,
                  onSelect: () => setSettingsOpen(true),
                  takesFocus: true,
                },
              ]
            : []),
        ]
      : [];
  const menu = items.length > 0 ? <ProjectMenu items={items} /> : null;
  const projectMenu =
    menu && settingsStore ? (
      <ProjectSettingsPopover
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        anchor={menu}
        project={{ id: entity.id, name: entity.name, folders: remove.folders.map(f => ({ id: f.id, name: f.name })) }}
        store={settingsStore}
        {...(behaviors.tabGroupPermission && { permission: behaviors.tabGroupPermission })}
        {...(behaviors.folderMemory && { folderMemory: behaviors.folderMemory })}
        onFlush={() => behaviors.memory?.flush()}
        offered={projectOwnSettings}
        groups={projectTabGroup}
        onSaid={(text, undo) => setSettingsSaid({ text, undo })}
      />
    ) : (
      menu
    );
  // The line of the last action on the project's settings («Forget …»), with «Undo», after the line of its parts.
  const said = settingsSaid ? (
    <p className="kit-projects-note kit-projects-entity-note" role="status" data-project-settings-forgotten="">
      {settingsSaid.text}
      <Button
        variant="outline"
        size="sm"
        data-project-settings-undo=""
        onClick={() => {
          const undo = settingsSaid.undo;
          setSettingsSaid(null);
          void undo();
        }}>
        {TEXT.projectSettings.undo}
      </Button>
    </p>
  ) : null;
  const projectMarks = behaviors.projectMarks;
  return {
    bar: {
      name: entity.name,
      switcher: renaming ? (
        <ProjectNameField
          name={entity.name}
          onDone={name => {
            setRenaming(false);
            void rename(name);
          }}
        />
      ) : (
        <ProjectSwitcher
          current={owner}
          projects={rows}
          recent={recent}
          connected={connected}
          unsaved={unsaved}
          {...(terminals && { terminals })}
          opened={switching}
          hint={hintOf(keys, 'projects:switch', TEXT.switcher.button)}
          projectMarkOf={marks.of}
          newProject={newProject}
          {...(toWindow && { openWindow: toWindow })}
          {...(reopenFromSwitcher && { reopen: reopenFromSwitcher })}
          {...(openWhere && { openWhere })}
        />
      ),
      // The person chooses the mark where it is kept and the edition offers it. A mark chosen before is shown either
      // way.
      projectMark:
        projectMarks && projectMarkChoice ? (
          <ProjectMarkButton
            mark={marks.of(owner)}
            chosen={marks.chosen(entity.id)}
            sameAs={marks.sameAs(owner)}
            onChoose={next => void projectMarks.set(entity.id, next)}
          />
        ) : (
          <ProjectMarkChip mark={marks.of(owner)} size="bar" />
        ),
      ...(projectMenu && { projectMenu }),
      ...(folderSwitcher && { folderSwitcher }),
      remove: (
        <ProjectRemove name={printable(entity.name)} {...remove} {...(links && { projectLinkCount: links.length })} />
      ),
    },
    note:
      note && said ? (
        <>
          {note}
          {said}
        </>
      ) : (
        (note ?? said)
      ),
    links: linkBehaviors && linkStore ? { behaviors: linkBehaviors, store: linkStore, list: links } : null,
    reopening,
    ...(toWindow && { toWindow }),
    dialogs: <ProjectReopenDialog name={entity.name} question={reopening.question} onAnswer={reopening.answer} />,
    askAt: settingsNow.askAt,
    settingsNote: settingsStore ? (
      <ProjectSettingsNote own={settingsNow.own} {...(items.length > 0 && { onChange: () => setSettingsOpen(true) })} />
    ) : null,
  };
};
