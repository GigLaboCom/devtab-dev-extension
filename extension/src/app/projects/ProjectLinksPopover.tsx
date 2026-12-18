/**
 * A project's «Links» (project-links): the button on the project's bar — first among its actions, with how many links
 * the project keeps — and under it the list (./ProjectLinksList.tsx): other sites' pages that belong to the project's
 * work, each an address with a name, in the person's order. An address dropped on the button is added and the list opens
 * to say what came of it; dropped or pasted on the list, it is added as well. The list's own behaviour — opening, editing,
 * removing with «Undo», moving, «Open all», a row's menu — is the list's, the same on the page of a project's parts.
 */
import { useProjectLinksList } from './ProjectLinksList';
import { TEXT, printable } from './text';
import { Button } from '@workspace/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/popover';
import { LinkIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { KeyHint } from '../shell/sectionKeys';
import type { Clipboard } from '@src/compare/clipboard';
import type { ProjectLinkOpener } from '@src/projects/projectLinks/open';
import type { ProjectLinkOwner } from '@src/projects/projectLinks/placement';
import type { ProjectLink, ProjectLinks } from '@src/projects/projectLinks/store';
import type { ProjectLinkTabs } from '@src/projects/projectLinks/tabs';
import type { SiteIcons } from '@src/start/siteIcons';
import type { ReactElement } from 'react';

export interface ProjectLinksPopoverProps {
  project: ProjectLinkOwner;
  /** Where this project's links are kept. */
  store: ProjectLinks;
  /** The project's links as the store lists them; null while they are read. */
  links: readonly ProjectLink[] | null;
  opener: ProjectLinkOpener;
  /** The tabs remembered for the links: a link whose address changed forgets its tab. */
  tabs: ProjectLinkTabs;
  icons: SiteIcons;
  /** «Copy address»; absent: not offered. */
  clipboard?: Clipboard;
  /** Bumped by the command «Project links…»: the list opens. */
  opened?: number;
  /** The button's tooltip with the command's key, for its words. */
  hint?(title: string): KeyHint;
  /** From how many tabs at once «Open all» asks first (project-settings; 0 — never); absent — 15. */
  askAt?: number;
}

export const ProjectLinksPopover = ({
  project,
  store,
  links,
  opener,
  tabs,
  icons,
  clipboard,
  opened = 0,
  hint,
  askAt,
}: ProjectLinksPopoverProps): ReactElement => {
  const T = TEXT.projectLinks;
  const [open, setOpen] = useState(false);
  const seenOpened = useRef(opened);
  const list = useProjectLinksList({
    project,
    store,
    links,
    opener,
    tabs,
    icons,
    ...(clipboard && { clipboard }),
    shown: open,
    ...(askAt !== undefined && { askAt }),
    onOpenedFront: () => show(false),
    onDroppedOnButton: () => setOpen(true),
  });

  const show = (next: boolean): void => {
    setOpen(next);
    if (!next) list.reset();
  };
  // The command «Project links…».
  useEffect(() => {
    if (opened === seenOpened.current) return;
    seenOpened.current = opened;
    setOpen(true);
  }, [opened]);

  const count = links?.length ?? null;
  const label = count === null ? T.title : count === 0 ? T.buttonNone : T.buttonCount(count);
  const keyHint = hint?.(label);
  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="kit-projects-project-links-button"
          aria-haspopup="dialog"
          data-project-links=""
          aria-label={label}
          title={keyHint?.title ?? label}
          aria-keyshortcuts={keyHint?.['aria-keyshortcuts']}
          data-drop-over={list.over === 'button' ? '' : undefined}
          {...list.drop('button')}>
          <LinkIcon aria-hidden="true" />
          {T.title}
          {!!count && <span data-project-links-count="">{count}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="kit-projects-project-links"
        aria-label={T.popupTitle(printable(project.name))}
        data-project-links-popup=""
        data-drop-over={list.over === 'list' ? '' : undefined}
        {...list.drop('list')}
        onPaste={list.onPaste}
        onOpenAutoFocus={event => {
          event.preventDefault();
          list.focusFirst();
        }}
        onEscapeKeyDown={event => {
          // In the form of an edit the first Escape cancels it; the next one closes the list.
          if (list.escape()) event.preventDefault();
        }}>
        {list.body}
      </PopoverContent>
    </Popover>
  );
};
