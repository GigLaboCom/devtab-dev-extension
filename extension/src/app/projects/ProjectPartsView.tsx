/**
 * A project's page when its folder's parts are not on it (project-entity §4.8): a project without a folder, one whose
 * folders need the companion (none connected), or one whose first folder this page does not open yet. Top to bottom,
 * its parts — project-parts and project-settings add theirs to the list:
 *
 *   the bar        the same project's bar without a folder's parts (./ProjectBar.tsx): the mark, the name (the
 *                  switcher), the menu «⋯», «Remove»
 *   the folders    only when it has folders: they open when the companion is connected (the connection bar above the
 *                  section says the state and its action), or in a newer version of this page; a stand-in's folder
 *                  (the demo's, demo-projects) opens while the companion is not connected — said in the stand-in's words
 *   its links      the list of project-links in full width (./ProjectLinksList.tsx), «Reopen» and «Open in a new
 *                  window» over it
 *
 * The page never calls the companion for the project: it has no folder here. The project's commands — «Switch
 * project…», «Previous project», «Reopen project», «Project links…» (the focus to the list's address) — are offered;
 * a folder's are not. Reopen asked for by another tab is taken here as on a folder's page.
 */
import { ProjectBar } from './ProjectBar';
import { useProjectLinksList } from './ProjectLinksList';
import { TEXT, nameList, printable } from './text';
import { useOffer } from '../shell/sectionKeys';
import { Button } from '@workspace/ui/button';
import { AppWindowIcon, RotateCcwIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { ProjectFrame } from './useProjectFrame';
import type { Clipboard } from '@src/compare/clipboard';
import type { ShownProjectEntity } from '@src/projects/projectRoute';
import type { ReactElement } from 'react';

export interface ProjectPartsViewProps {
  entity: ShownProjectEntity;
  /**
   * Why its folders are not shown (`resolveProjectRoute`): none, the companion not connected, the stand-in's folder
   * with the companion connected, a newer page's, unlisted.
   */
  folders: 'none' | 'offline' | 'standIn' | 'newer' | 'unlisted';
  /** What the stand-in says where its folder's parts would be (`standIn`; the demo's words); absent: nothing. */
  standInNote?: string;
  /** The names of its folders the companion lists, by id (none known: the ids are said). */
  folderNames?: ReadonlyMap<string, string>;
  /** What every project's page has (./useProjectFrame.tsx). */
  frame: ProjectFrame;
  keys?: SectionKeys;
  clipboard?: Clipboard;
}

/** The project's links in full width, with Reopen and a new window over them. */
const LinksPart = ({
  entity,
  frame,
  keys,
  clipboard,
}: Pick<ProjectPartsViewProps, 'entity' | 'frame' | 'keys' | 'clipboard'>): ReactElement => {
  const T = TEXT.projectEntity;
  const links = frame.links!;
  const list = useProjectLinksList({
    project: { id: entity.id, name: entity.name },
    store: links.store,
    links: links.list,
    opener: links.behaviors.opener,
    tabs: links.behaviors.tabs,
    icons: links.behaviors.icons,
    ...(clipboard && { clipboard }),
    shown: true,
  });
  useOffer(keys, { 'projects:links': () => list.focusAddress() });
  // Escape in a link's edit cancels it, as in the popover (where Radix hands it over); the part is no control itself.
  const part = useRef<HTMLElement | null>(null);
  const escape = useRef(list.escape);
  escape.current = list.escape;
  useEffect(() => {
    const element = part.current;
    if (!element) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && escape.current()) event.preventDefault();
    };
    element.addEventListener('keydown', onKey);
    return () => element.removeEventListener('keydown', onKey);
  }, []);
  return (
    <section
      ref={part}
      className="kit-projects-project-links kit-projects-entity-links"
      aria-labelledby="project-parts-links"
      data-project-links-page=""
      data-drop-over={list.over === 'list' ? '' : undefined}
      {...list.drop('list')}
      onPaste={list.onPaste}>
      <div className="kit-projects-entity-actions">
        <h2 id="project-parts-links" className="kit-projects-part-title">
          {TEXT.projectLinks.title}
        </h2>
        {frame.reopening.reopenHere && (
          <Button variant="outline" size="sm" data-project-parts-reopen="" onClick={frame.reopening.reopenHere}>
            <RotateCcwIcon aria-hidden="true" />
            {T.reopen}
          </Button>
        )}
        {frame.toWindow && (
          <Button variant="outline" size="sm" data-project-parts-window="" onClick={() => frame.toWindow?.(entity.id)}>
            <AppWindowIcon aria-hidden="true" />
            {T.newWindow}
          </Button>
        )}
      </div>
      {list.body}
    </section>
  );
};

export const ProjectPartsView = ({
  entity,
  folders,
  standInNote,
  folderNames,
  frame,
  keys,
  clipboard,
}: ProjectPartsViewProps): ReactElement => {
  const T = TEXT.projectEntity;
  const count = entity.folders.length;
  const names = entity.folders.map(f => printable(folderNames?.get(f.id) ?? f.id));
  return (
    <div className="kit-projects-entity-page" data-project-parts={entity.id} data-project-folders={folders}>
      <ProjectBar {...frame.bar} />
      {frame.dialogs}
      {folders === 'offline' && (
        <p className="kit-projects-note kit-projects-entity-note" role="status" data-project-folder-note="offline">
          {count > 1 ? T.foldersNote(count) : T.folderNote}
        </p>
      )}
      {folders === 'standIn' && standInNote && (
        <p className="kit-projects-note kit-projects-entity-note" role="status" data-project-folder-note="standIn">
          {standInNote}
        </p>
      )}
      {folders === 'newer' && (
        <p className="kit-projects-note kit-projects-entity-note" role="status" data-project-folder-note="newer">
          {T.newerPage} {nameList(names)}
        </p>
      )}
      {frame.links ? (
        <LinksPart entity={entity} frame={frame} keys={keys} {...(clipboard && { clipboard })} />
      ) : (
        <div className="kit-projects-entity-actions">
          {frame.reopening.reopenHere && (
            <Button variant="outline" size="sm" data-project-parts-reopen="" onClick={frame.reopening.reopenHere}>
              <RotateCcwIcon aria-hidden="true" />
              {T.reopen}
            </Button>
          )}
          {frame.toWindow && (
            <Button
              variant="outline"
              size="sm"
              data-project-parts-window=""
              onClick={() => frame.toWindow?.(entity.id)}>
              <AppWindowIcon aria-hidden="true" />
              {T.newWindow}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
