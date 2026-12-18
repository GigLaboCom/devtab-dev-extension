/**
 * The live folders of the one-tree view (project-folders-tree §4.4): one host per folder the page needs now — an
 * expanded root, the folder of the open file, the panel's terminal's, the Commit group open, the Git log's and the
 * History's folder —, each holding that folder's workspace (./useWorkspace.ts: its state and git status read, its
 * events subscribed, its memory bound). A folder not live holds nothing: no subscription (`events.subscribe` /
 * `events.unsubscribe` follow the host's life), no listing, no status. The companion watches every folder anyway, for
 * its history (history-own-watcher §4.6): what is spared is the page and its connection.
 *
 * A host renders nothing; it hands its workspace up (`publish`) each time it changes — the workspace is one object while
 * nothing in it changed — and takes it back as it goes. The parts the view puts together read them by folder.
 */
import { useMemoryRead, useProjectKeep } from './useProjectMemory';
import { useFolderMemoryKey } from './useProjectSettings';
import { useWorkspace } from './useWorkspace';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Reveal, Workspace, WorkspaceEntity } from './useWorkspace';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectSummary } from '@src/projects/types';
import type { ReactElement } from 'react';

/** The workspaces of the live folders, by folder, and how a host hands its own up. */
export interface FolderSpaces {
  spaces: ReadonlyMap<string, Workspace>;
  publish(folder: string, workspace: Workspace | null): void;
}

export const useFolderSpaces = (): FolderSpaces => {
  const [spaces, setSpaces] = useState<ReadonlyMap<string, Workspace>>(() => new Map());
  const publish = useCallback(
    (folder: string, workspace: Workspace | null) =>
      setSpaces(now => {
        if (workspace ? now.get(folder) === workspace : !now.has(folder)) return now;
        const next = new Map(now);
        if (workspace) next.set(folder, workspace);
        else next.delete(folder);
        return next;
      }),
    [],
  );
  return useMemo(() => ({ spaces, publish }), [spaces, publish]);
};

/** The folders live now: expanded roots, and whatever else needs a folder, in the project's order, each once. */
export const liveFolders = (
  folders: readonly string[],
  collapsed: ReadonlySet<string>,
  needed: readonly (string | null | undefined)[],
): string[] => {
  const wanted = new Set(needed.filter((f): f is string => !!f));
  return folders.filter(f => !collapsed.has(f) || wanted.has(f));
};

export interface FolderHostProps {
  backend: ProjectBackend;
  /**
   * The folder's view memory, and what chooses its key (project-settings §4.11): shared with view (A) and every
   * project that holds the folder, or the project's own copy where its settings say so (`useFolderMemoryKey`).
   */
  behaviors: Pick<ProjectsBehaviors, 'memory' | 'projectSettings' | 'folderMemory'>;
  /** The project the view is of: its id keys the folder's memory (`folderMemoryKeyOf`), its name the recent list's. */
  entity: { id: string; name: string };
  folder: ProjectSummary;
  /** Whether the open file is this folder's: it shows the address's file and keeps it in its memory. */
  editor: boolean;
  /** The address's file, when the folder is the editor's. */
  path: string | undefined;
  /** The folder's memory is read already (the page waited for it): no wait here. */
  read?: boolean;
  generation: number;
  onProjectChanged(): void;
  takeAt?(folder: string, path: string): Omit<Reveal, 'n'> | null;
  publish(folder: string, workspace: Workspace | null): void;
}

/**
 * One live folder: its memory's key known (the project's settings read, its own copy made), its memory read (its open
 * folders and file come back), then its workspace handed up. Another key — the folder's memory chosen otherwise — is
 * another workspace: the leaving memory written, the coming one read, as view (A)'s page does.
 */
export const FolderHost = (props: FolderHostProps): ReactElement | null => {
  const key = useFolderMemoryKey(props.behaviors, props.entity.id, props.folder.id);
  const read = useMemoryRead(props.behaviors.memory, key);
  // What the page waited for is the first key's memory only.
  const waited = useRef<string | undefined>(undefined);
  if (props.read && waited.current === undefined && key !== undefined) waited.current = key;
  if (key === undefined) return null;
  return read || key === waited.current ? <FolderLive key={key} {...props} memoryKey={key} /> : null;
};

const FolderLive = ({
  backend,
  behaviors,
  entity,
  folder,
  editor,
  path,
  generation,
  onProjectChanged,
  takeAt,
  publish,
  memoryKey,
}: FolderHostProps & { memoryKey: string }): null => {
  const viewed = useMemo(() => ({ id: memoryKey, name: entity.name }), [memoryKey, entity.name]);
  const keep = useProjectKeep(behaviors.memory, viewed, undefined);
  const owner = useMemo<WorkspaceEntity>(
    () => ({ id: entity.id, name: entity.name, folder: folder.id }),
    [entity.id, entity.name, folder.id],
  );
  const id = folder.id;
  const workspace = useWorkspace(
    backend,
    folder,
    editor ? path : undefined,
    onProjectChanged,
    generation,
    takeAt ? target => takeAt(id, target) : undefined,
    keep,
    owner,
    { editor },
  );
  useLayoutEffect(() => publish(id, workspace), [publish, id, workspace]);
  useLayoutEffect(() => () => publish(id, null), [publish, id]);
  return null;
};
