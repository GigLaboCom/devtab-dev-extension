/**
 * What the Projects section does with a project's parts (project-parts, D99: many to many, nothing refuses): its folders
 * added («Add a folder…», by its path too), taken away («Remove {folder} from this project», «Undo»), put in order,
 * chosen on the bar (the folder button, view (A)); a project made of a folder («Make a project», «New project with …»);
 * a folder no project holds added to one or removed from the companion; two projects merged («Undo» brings both back,
 * not the tab grouping). The section's page (ProjectsPage.tsx) puts what this gives on every project's bar, in the
 * project's menu «⋯», on the list and on the home; it keeps the state of the dialogs and of the last action's line.
 *
 * Every change of the registry goes through its seam (src/projects/projectEntities.ts), every part of a project through
 * `ProjectPartHandlers` (./projectPartHandlers.ts). The companion is called with a folder's id only.
 */
import { AddFolderByPath } from './AddProject';
import { ChooseFolder, offersFolderWindow, useFolderChooser } from './ChooseFolder';
import { KnownFolders, knownFolders } from './KnownFolders';
import { ProjectFolderDialog } from './ProjectFolderDialog';
import { ProjectFolderSwitcher } from './ProjectFolderSwitcher';
import { ProjectMergeDialog, ProjectPick } from './ProjectMergeDialog';
import { TEXT, nameList, printable } from './text';
import { forgetFolder, forgetProject } from './useProjectMemory';
import { go, replaceRoute, routeHash } from '../route';
import { hintOf, useOffer } from '../shell/sectionKeys';
import { createDebug } from '@extension/logger';
import { mergeProjectEntities, projectEntityKeeps } from '@src/projects/projectEntities';
import { projectOfHash } from '@src/projects/projectMark';
import {
  describeProjectParts,
  keepProjectParts,
  mergeProjectParts,
  removeFolderProjectParts,
} from '@src/projects/projectParts';
import { projectEntitySnapshot, restoreProjectEntitySnapshot } from '@src/projects/projectRecords';
import { projectSettingsKeep } from '@src/projects/projectSettings/part';
import { Button } from '@workspace/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { useEffect, useState } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { FolderChooser } from './ChooseFolder';
import type { FolderMenuItem } from './ProjectFolderSwitcher';
import type { ProjectMenuItem } from './ProjectMenu';
import type { SwitcherProject } from './ProjectSwitcher';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { KnownFolder } from '@src/projects/profiles';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ProjectPartHandlers } from '@src/projects/projectParts';
import type { ProjectEntitySnapshotDeps } from '@src/projects/projectRecords';
import type { RecentProject } from '@src/projects/recentProjects';
import type { ProjectSummary } from '@src/projects/types';
import type { ReactElement } from 'react';

const debug = createDebug('extension:projects');

export interface ProjectPartsDeps {
  behaviors: ProjectsBehaviors;
  /** The parts of a project (the editor's profile among them where the edition keeps profiles). */
  parts: ProjectPartHandlers;
  backend: ProjectBackend;
  keys?: SectionKeys;
  /** Every project the page knows now. */
  shown: readonly ProjectEntity[];
  /** The folders the backend shown now lists, by id (the companion's, or the demo's for its folders). */
  folderInfo: ReadonlyMap<string, ProjectSummary>;
  /** The companion's folders while it is connected and offers them; null — none: nothing can be added. */
  addable: readonly ProjectSummary[] | null;
  /** The folders the person took from every project. */
  detached: readonly string[];
  recent: readonly RecentProject[];
  /** The switcher's projects: the pickers' rows. */
  rows: readonly SwitcherProject[];
  /** The project the page shows now, if any. */
  current?: ProjectEntity;
  /** Whether the companion can forget a folder now (`project.remove`). */
  canForget: boolean;
  /** The edition's `projectParts`: false — nothing is added, taken away, made or merged; choosing a folder works. */
  enabled: boolean;
  /** The folder the page shows of the current project (the one-tree view's current folder). */
  shownFolder?: string;
  /** Whether the page has a folder button (the one-folder view); false — «Switch folder…» is not offered. */
  folderButton?: boolean;
  /** The lists asked of the backend again. */
  reload(): void;
}

/** The line of the last action, with its «Undo»; `project` — the project it is about. */
interface Said {
  kind: 'removed-folder' | 'merged' | 'gone';
  project: string;
  text: string;
  undo?: () => Promise<void>;
}

export interface ProjectPartsNow {
  /** The items of the project's menu «⋯» (project-parts §4.5); `folder` — the one it shows. */
  menuItems(entity: ProjectEntity, folder: string | undefined): ProjectMenuItem[];
  /**
   * The folder button of a project with several folders; none for one. `extra` — rows the page adds after the folders'
   * actions (project-folders-tree: «Show all folders in one tree»).
   */
  folderSwitcher(entity: ProjectEntity, folder: string, extra?: readonly FolderMenuItem[]): ReactElement | undefined;
  /**
   * What is done with one folder of a project with several — «Add a folder…», «Move up», «Move down», «Remove {folder}
   * from this project», «New project with {folder}» —, as the folder button lists them (the one-tree view's root menu
   * too); none where the edition does not change parts.
   */
  folderItems(entity: ProjectEntity, folder: string): FolderMenuItem[];
  /**
   * The line of the last action, with «Undo»: under the bar of the project it is about (`project`), or on the section's
   * home (none named); null — none.
   */
  noteFor(project?: string): ReactElement | null;
  /** The dialogs. */
  dialogs: ReactElement;
  /** The companion's window for choosing a folder, asked for from the list or from a project: one request a page. */
  chooser: FolderChooser;
  /** The list's group «Folders not in a project»; null — none (or no companion: paths are its). */
  freeFolders: ReactElement | null;
  /** The home's line for a folder no project holds, with what can be done. */
  detachedLine(folder: string): ReactElement;
  /** Shows the folder of the project (the address and the record of the folder shown last). */
  choose(entity: ProjectEntity, folder: string): void;
}

/** The address of a project's folder: with `~folder` only for a project with several folders. */
const placeOf = (project: string, folder: string | undefined, folders: number): string =>
  routeHash({ section: 'projects', project, ...(folder && folders > 1 && { folder }) });

/** Where the tab is: a project's page by its project (whichever folder and file), any other page by its address. */
const placeNow = (): string => projectOfHash(window.location.hash) ?? window.location.hash;

export const useProjectParts = ({
  behaviors,
  parts,
  backend,
  keys,
  shown,
  folderInfo,
  addable,
  detached,
  recent,
  rows,
  current,
  canForget,
  enabled,
  shownFolder,
  folderButton = true,
  reload,
}: ProjectPartsDeps): ProjectPartsNow => {
  const T = TEXT.projectParts;
  const entities = behaviors.entities;
  const [said, setSaid] = useState<Said | null>(null);
  const [adding, setAdding] = useState<ProjectEntity | null>(null);
  const [byPath, setByPath] = useState<ProjectEntity | null>(null);
  // The folders of other browser profiles, read as «Add a folder…» opens.
  const [known, setKnown] = useState<readonly KnownFolder[]>([]);
  const addingId = adding?.id;
  const chooser = useFolderChooser(backend, {
    onAdded: (folder, asked) => {
      // Gone to another page while the window was open: the folder is added, and the tab is not pulled back.
      const here = placeNow() === asked.place;
      const entity = asked.project === null ? undefined : shown.find(p => p.id === asked.project);
      if (entity) {
        setAdding(null);
        return void addedByPath(entity, folder.id, here ? 'replace' : 'stay');
      }
      reload();
      if (here && asked.project === null) go(routeHash({ section: 'projects', project: folder.id }));
    },
    onRefused: asked => {
      // The dialog was closed meanwhile: it opens to say why no folder came. The list's does so itself.
      const entity = asked.project === null ? undefined : shown.find(p => p.id === asked.project);
      if (entity && !adding && !byPath && placeNow() === asked.place) setAdding(entity);
    },
  });
  const readWindow = chooser.read;
  useEffect(() => {
    setKnown([]);
    if (addingId === undefined) return;
    let live = true;
    void readWindow();
    void knownFolders(backend).then(found => live && setKnown(found));
    return () => {
      live = false;
    };
  }, [addingId, backend, readWindow]);
  const [merging, setMerging] = useState<ProjectEntity | null>(null);
  const [placing, setPlacing] = useState<string | null>(null);
  const [forgetting, setForgetting] = useState<string | null>(null);
  const [switching, setSwitching] = useState(0);

  // The companion keeps projects by browser profile, and this page has one: what is removed leaves this one.
  const byProfile = backend.status().profile !== undefined;
  const nameOf = (id: string): string => shown.find(p => p.id === id)?.name ?? id;
  const folderName = (id: string): string => folderInfo.get(id)?.name ?? id;
  const links = behaviors.projectLinks?.store;
  const keeps = async (id: string): Promise<boolean> => {
    const entity = shown.find(p => p.id === id);
    if (!entity) return true;
    return projectEntityKeeps(
      entity,
      links ? (await links.list(id)).length : 0,
      await projectSettingsKeep(behaviors.projectSettings, id),
    );
  };
  const snapshotDeps = (): ProjectEntitySnapshotDeps | null => {
    const records = behaviors.records?.();
    return entities && records
      ? { area: records.area, entities, ...(behaviors.recent && { recent: behaviors.recent }) }
      : null;
  };

  const choose = (entity: ProjectEntity, folder: string): void => {
    void behaviors.shownFolders?.set(entity.id, folder);
    replaceRoute(placeOf(entity.id, folder, entity.folders.length));
  };

  /**
   * The folder in the project now, shown — on the same page (`replace`), or the project's page opened (`go`, from the
   * list), or neither (`stay`): a folder-only project taken in goes, with its group into this one's and its records.
   */
  const addFolder = async (
    entity: ProjectEntity,
    folder: string,
    absorb: string | null,
    how: 'replace' | 'go' | 'stay' = 'replace',
  ): Promise<void> => {
    if (!entities) return;
    const from = placeNow();
    const answer = await entities.addFolder(entity.id, folder, absorb ? { absorb } : {});
    if (!answer.ok) {
      debug.warn('add a folder');
      return;
    }
    if (answer.absorbed) {
      await behaviors.tabGroupMerge?.(answer.absorbed.id, entity.id);
      await forgetProject(behaviors, [answer.absorbed.id], parts);
    }
    void behaviors.shownFolders?.set(entity.id, folder);
    // Gone to another page meanwhile (the registry answers after its lock): the tab is not pulled back.
    if (how === 'stay' || placeNow() !== from) return;
    (how === 'go' ? go : replaceRoute)(placeOf(entity.id, folder, answer.entity.folders.length));
  };

  /**
   * By its path, from another browser profile or chosen in the companion's window: the folder the companion added comes
   * here — also when another page made a project of it first.
   */
  const addedByPath = async (
    entity: ProjectEntity,
    folder: string,
    how: 'replace' | 'stay' = 'replace',
  ): Promise<void> => {
    reload();
    if (!entities) return;
    const list = (await entities.list()) ?? [];
    const made = list.find(p => p.id !== entity.id && p.folders.length === 1 && p.folders[0]!.id === folder);
    // A project that came of the folder a moment ago has nothing of its own: it goes in without a question.
    const absorb =
      made &&
      !projectEntityKeeps(
        made,
        links ? (await links.list(made.id)).length : 0,
        await projectSettingsKeep(behaviors.projectSettings, made.id),
      )
        ? made.id
        : null;
    await addFolder(entity, folder, absorb, how);
  };

  const removeFolder = async (entity: ProjectEntity, folder: string, shownNow: string | undefined): Promise<void> => {
    if (!entities) return;
    const from = placeNow();
    const answer = await entities.removeFolder(entity.id, folder);
    if (!answer.ok) {
      debug.warn('remove a folder');
      return;
    }
    // What of the project's parts is of this folder goes with it (project-settings: its own memory of the folder).
    const back = await removeFolderProjectParts(parts, entity.id, folder);
    const name = folderName(folder);
    setSaid({
      kind: 'removed-folder',
      project: entity.id,
      text: T.removedFolder(printable(name), printable(entity.name)),
      undo: async () => {
        await entities.addFolder(entity.id, folder, { at: answer.at });
        await back();
        // The folder may have left the companion meanwhile: the next list takes it from every project.
        if (addable && !addable.some(f => f.id === folder))
          setSaid({ kind: 'gone', project: entity.id, text: T.goneFromCompanion(printable(name)) });
      },
    });
    // The folder shown went: the first of the others, or the page of the parts with none left.
    if (folder === shownNow && placeNow() === from)
      replaceRoute(routeHash({ section: 'projects', project: entity.id }));
  };

  const moveFolder = (entity: ProjectEntity, folder: string, step: number): void => {
    const at = entity.folders.findIndex(f => f.id === folder);
    if (at < 0 || !entities) return;
    void entities.moveFolder(entity.id, folder, at + step);
  };

  const makeProject = async (folder: string, made: 'companion' | 'page'): Promise<void> => {
    if (!entities) return;
    const answer = await entities.makeFromFolder(folder, { made, name: folderName(folder) });
    if (!answer.ok) {
      debug.warn('add a folder');
      return;
    }
    go(routeHash({ section: 'projects', project: answer.entity.id }));
  };

  const removeFromCompanion = async (folder: string): Promise<void> => {
    await backend.call('project.remove', { project: folder });
    await forgetFolder(behaviors, [folder]);
    reload();
  };

  const describe = async (into: string, from: string): Promise<string[]> => {
    const a = shown.find(p => p.id === into);
    const b = shown.find(p => p.id === from);
    if (!a || !b) return [];
    const plan = mergeProjectEntities(a, b);
    const names = (ids: readonly string[]): string => nameList(ids.map(id => printable(folderName(id))));
    const project = printable(a.name);
    const sameFolders =
      plan.folders.added.length === 0 && b.folders.length > 0 && b.folders.length === a.folders.length;
    const folders =
      plan.folders.all.length === 0
        ? null
        : sameFolders
          ? T.mergeFoldersSame(names(plan.folders.kept))
          : plan.folders.kept.length === 0
            ? T.mergeFoldersAdded(project, names(plan.folders.added))
            : plan.folders.added.length === 0
              ? T.mergeFoldersKept(project, names(plan.folders.kept))
              : T.mergeFolders(project, names(plan.folders.kept), names(plan.folders.added));
    const handlers = parts.filter(p => p.id !== 'mark');
    const mark = parts.find(p => p.id === 'mark');
    return [
      ...(folders ? [folders] : []),
      ...(await describeProjectParts(handlers, into, from)),
      // Whose name and mark stay: the mark's part says it, or the name alone where there is no mark's part.
      ...(mark ? await describeProjectParts([mark], into, from) : [T.mergeKeeps(project)]),
    ];
  };

  const merge = async (into: string, from: string): Promise<boolean> => {
    // The page the merge was asked on: it moves only when the other project stays («Keep … instead»).
    const page = merging?.id;
    const deps = snapshotDeps();
    if (!entities || !deps) return false;
    const [kept, gone] = await Promise.all([projectEntitySnapshot(deps, into), projectEntitySnapshot(deps, from)]);
    if (!kept || !gone) return false;
    const back = await keepProjectParts(parts, [into, from]);
    const answer = await entities.merge(into, from);
    if (!answer.ok) {
      debug.warn('merge projects');
      return false;
    }
    await mergeProjectParts(parts, from, into);
    await forgetProject(behaviors, [from], parts);
    await behaviors.recent?.visit({ id: into, name: answer.entity.name });
    setSaid({
      kind: 'merged',
      project: into,
      text: T.merged(printable(gone.entity.name), printable(answer.entity.name)),
      undo: async () => {
        // The project that stayed as it was, then the one that went — its second names its again; the groups stay.
        const one = await restoreProjectEntitySnapshot(deps, kept);
        const two = await restoreProjectEntitySnapshot(deps, gone, { aliases: answer.redirected });
        await back();
        if (!one || !two) debug.warn('merge projects');
      },
    });
    if (page !== into) go(routeHash({ section: 'projects', project: into }));
    return true;
  };

  const needsCompanion = addable === null;
  const addItem = (entity: ProjectEntity): ProjectMenuItem => ({
    id: 'add-folder',
    label: needsCompanion ? `${T.addFolder} — ${T.needsCompanion}` : T.addFolder,
    disabled: needsCompanion,
    onSelect: () => setAdding(entity),
  });
  const menuItems = (entity: ProjectEntity, folder: string | undefined): ProjectMenuItem[] => {
    if (!enabled || !entities) return [];
    const one = entity.folders.length === 1 ? entity.folders[0]!.id : undefined;
    return [
      addItem(entity),
      { id: 'merge', label: T.merge, onSelect: () => setMerging(entity) },
      ...(one
        ? [
            {
              id: 'remove-folder',
              label: T.removeFolder(printable(folderName(one))),
              onSelect: () => void removeFolder(entity, one, folder),
            },
            {
              id: 'new-with-folder',
              label: T.newWithFolder(printable(folderName(one))),
              onSelect: () => void makeProject(one, 'page'),
            },
          ]
        : []),
    ];
  };

  /** `shownNow` — the folder the page shows (taking it away shows another). */
  const folderItems = (entity: ProjectEntity, folder: string, shownNow: string | undefined): FolderMenuItem[] => {
    if (!enabled) return [];
    const at = entity.folders.findIndex(f => f.id === folder);
    const name = printable(folderName(folder));
    return [
      { ...addItem(entity), why: needsCompanion ? T.needsCompanion : undefined, label: T.addFolder },
      { id: 'move-up', label: T.moveUp, disabled: at <= 0, onSelect: () => moveFolder(entity, folder, -1) },
      {
        id: 'move-down',
        label: T.moveDown,
        disabled: at < 0 || at >= entity.folders.length - 1,
        onSelect: () => moveFolder(entity, folder, 1),
      },
      {
        id: 'remove-folder',
        label: T.removeFolder(name),
        onSelect: () => void removeFolder(entity, folder, shownNow),
      },
      { id: 'new-with-folder', label: T.newWithFolder(name), onSelect: () => void makeProject(folder, 'page') },
    ];
  };

  const folderSwitcher = (
    entity: ProjectEntity,
    folder: string,
    extra: readonly FolderMenuItem[] = [],
  ): ReactElement | undefined => {
    if (entity.folders.length < 2) return undefined;
    const items: FolderMenuItem[] = [...folderItems(entity, folder, folder), ...extra];
    return (
      <ProjectFolderSwitcher
        project={entity.name}
        folders={entity.folders.map(f => ({
          id: f.id,
          name: folderName(f.id),
          path: folderInfo.get(f.id)?.displayPath ?? null,
        }))}
        shown={folder}
        onChoose={next => choose(entity, next)}
        items={items}
        opened={switching}
        hint={hintOf(keys, 'projects:switch-folder', T.switchFolder)}
      />
    );
  };
  // «Switch folder…»: offered while the page shows a project with several folders (the button is there to open) — not
  // in the one-tree view, which has no button.
  const withButton = folderButton && (current?.folders.length ?? 0) > 1;
  useOffer(keys, { 'projects:switch-folder': withButton && (() => setSwitching(n => n + 1)) });

  // The line of the last action: on the page of the project it is about (and the section's home).
  const noteFor = (project?: string): ReactElement | null =>
    said && (project === undefined || said.project === project) ? (
      <p className="kit-projects-note kit-projects-entity-note" role="status" data-project-parts-note={said.kind}>
        {said.text}
        {said.undo && (
          <Button
            variant="outline"
            size="sm"
            data-project-parts-undo=""
            onClick={() => {
              const undo = said.undo!;
              setSaid(null);
              void undo();
            }}>
            {T.undo}
          </Button>
        )}
      </p>
    ) : null;

  const folderActions = (folder: string): ReactElement => (
    <span className="kit-projects-entity-actions">
      {enabled && entities && (
        <>
          <Button
            variant="outline"
            size="sm"
            data-make-project={folder}
            onClick={() => void makeProject(folder, 'companion')}>
            {T.makeProject}
          </Button>
          <Button variant="outline" size="sm" data-add-to-project={folder} onClick={() => setPlacing(folder)}>
            {T.addToProject}
          </Button>
        </>
      )}
      <Button
        variant="ghost"
        size="sm"
        data-forget-folder={folder}
        disabled={!canForget}
        title={canForget ? undefined : TEXT.notOffered}
        onClick={() => setForgetting(folder)}>
        {byProfile ? T.removeFromProfile : T.removeFromCompanion}
      </Button>
    </span>
  );

  const free = addable ? addable.filter(f => detached.includes(f.id)) : [];
  const freeFolders =
    free.length > 0 ? (
      <div className="kit-projects-group" role="group" aria-label={T.foldersFree} data-group="folders-free">
        <h3 className="kit-projects-group-title">{T.foldersFree}</h3>
        <ul className="kit-projects-list">
          {free.map(folder => (
            <li key={folder.id} className="kit-projects-entity-free" data-free-folder={folder.id}>
              <span className="kit-projects-item-name">{printable(folder.name)}</span>
              <span className="kit-projects-item-path" title={printable(folder.displayPath)}>
                {printable(folder.displayPath)}
              </span>
              {folderActions(folder.id)}
            </li>
          ))}
        </ul>
      </div>
    ) : null;

  const detachedLine = (folder: string): ReactElement => (
    <p className="kit-projects-note" role="status" data-folder-not-in-project={folder}>
      {T.notInProject(printable(folderName(folder)))} {folderActions(folder)}
    </p>
  );

  const forgettingName = forgetting ? printable(folderName(forgetting)) : '';
  const dialogs = (
    <>
      {adding && (
        <ProjectFolderDialog
          open
          onOpenChange={open => {
            if (open) return;
            chooser.clear();
            setAdding(null);
          }}
          project={{ id: adding.id, name: adding.name, folders: adding.folders.map(f => f.id) }}
          folders={addable?.map(f => ({ id: f.id, name: f.name, path: f.displayPath })) ?? null}
          holders={folder =>
            shown
              .filter(p => p.folders.some(f => f.id === folder))
              .map(p => ({ id: p.id, name: p.name, folders: p.folders.length }))
          }
          keeps={keeps}
          onAdd={(folder, absorb) => addFolder(adding, folder, absorb)}
          {...(offersFolderWindow(chooser, adding.id) && {
            first: (
              <ChooseFolder
                chooser={chooser}
                project={adding.id}
                onChoose={() => chooser.choose({ project: adding.id, place: placeNow() })}
              />
            ),
          })}
          {...(known.length > 0 && {
            known: (
              <KnownFolders
                backend={backend}
                folders={known}
                onAdded={folder => {
                  setAdding(null);
                  void addedByPath(adding, folder.id);
                }}
              />
            ),
          })}
          onByPath={() => setByPath(adding)}
        />
      )}
      {byPath && (
        <AddFolderByPath
          backend={backend}
          open
          onOpenChange={open => !open && setByPath(null)}
          onAdded={folder => void addedByPath(byPath, folder)}
        />
      )}
      {merging && (
        <ProjectMergeDialog
          open
          onOpenChange={open => !open && setMerging(null)}
          project={{ id: merging.id, name: merging.name }}
          projects={rows}
          recent={recent}
          nameOf={nameOf}
          describe={describe}
          onMerge={merge}
        />
      )}
      {placing && (
        <Dialog open onOpenChange={open => !open && setPlacing(null)}>
          <DialogContent data-add-to-project-dialog="" aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{T.addToProjectTitle(printable(folderName(placing)))}</DialogTitle>
            </DialogHeader>
            <ProjectPick
              current=""
              projects={rows}
              recent={recent}
              label={T.addToProjectTitle(printable(folderName(placing)))}
              onPick={id => {
                const target = shown.find(p => p.id === id);
                const folder = placing;
                setPlacing(null);
                if (target) void addFolder(target, folder, null, 'go');
              }}
            />
          </DialogContent>
        </Dialog>
      )}
      {forgetting && (
        <Dialog open onOpenChange={open => !open && setForgetting(null)}>
          <DialogContent data-forget-folder-dialog="">
            <DialogHeader>
              <DialogTitle>
                {byProfile ? T.removeFromProfileTitle(forgettingName) : T.removeFromCompanionTitle(forgettingName)}
              </DialogTitle>
              <DialogDescription>{byProfile ? T.removeFromProfileBody : T.removeFromCompanionBody}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setForgetting(null)}>
                {TEXT.cancel}
              </Button>
              <Button
                variant="destructive"
                data-forget-folder-run=""
                onClick={() => {
                  const folder = forgetting;
                  setForgetting(null);
                  void removeFromCompanion(folder).catch(() => debug.warn('remove a folder'));
                }}>
                {T.removeFromCompanionRun}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );

  return {
    menuItems,
    folderSwitcher,
    folderItems: (entity, folder) => folderItems(entity, folder, current?.id === entity.id ? shownFolder : undefined),
    noteFor,
    dialogs,
    chooser,
    freeFolders,
    detachedLine,
    choose,
  };
};
