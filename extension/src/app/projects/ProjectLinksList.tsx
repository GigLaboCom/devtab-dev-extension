/**
 * A project's list of links (project-links): what the bar's «Links» shows on its popover (./ProjectLinksPopover.tsx) and
 * what the page of a project's parts shows in full width (./ProjectPartsView.tsx, project-entity §4.8) — the same list,
 * the same store, the same behaviour. Other sites' pages that belong to the project's work, each an address with a name,
 * in the person's order. The person gives every address — typed, pasted (in the field; anywhere else in the list, as a
 * drop), or dropped on the list (only what is dragged as an address or text, never a file, and of several pieces only
 * those with http or https); the list opens one in a tab beside the project's (seam `ProjectLinkOpener`: a second click
 * brings that tab forward, ⌘ / Ctrl or the middle button opens it in the background), edits one in its row's place,
 * removes one with «Undo», moves one up or down; «Open all» opens in the background each link with no tab open, asking
 * first when they are many. A row's own menu (D65) holds the same. Where they are kept is seam `ProjectLinks`
 * (chrome.storage.local, the demo's projects' too) — said under the form. Nothing here asks a site
 * for anything, and nothing is logged.
 *
 * `useProjectLinksList` keeps the list's state and gives its body and the handlers for the element around it (the
 * popover's content, or the page's part): a drop, a paste, Escape in an edit, where the focus goes first.
 */
import { ProjectLinkForm, ProjectLinkRow } from './projectLinkParts';
import { ProjectOpenTabHint, projectOpenTabPermissions } from './ProjectOpenTabHint';
import { TEXT, printable } from './text';
import { linkAddressesIn, readLinkAddress } from '@src/projects/projectLinks/address';
import { PROJECT_LINK_ADDRESS_MAX, PROJECT_LINKS_MAX, PROJECT_LINKS_TEXT_MAX } from '@src/projects/projectLinks/store';
import { PROJECT_ASK_AT_BUILT_IN, projectAsksBefore } from '@src/projects/projectSettings/settings';
import { Button } from '@workspace/ui/button';
import { isTextField, useContextMenu } from '@workspace/ui/context-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ProjectLinkStep } from './projectLinkParts';
import type { Clipboard } from '@src/compare/clipboard';
import type { ProjectLinkOpener, ProjectLinkOpenWay } from '@src/projects/projectLinks/open';
import type { ProjectLinkOwner } from '@src/projects/projectLinks/placement';
import type { NewProjectLink, ProjectLink, ProjectLinkRefusal, ProjectLinks } from '@src/projects/projectLinks/store';
import type { ProjectLinkTabs } from '@src/projects/projectLinks/tabs';
import type { SiteIcons } from '@src/start/siteIcons';
import type { ClipboardEvent, DragEvent, ReactElement } from 'react';

export interface ProjectLinksListProps {
  project: ProjectLinkOwner;
  /** Where this project's links are kept (the page's memory in tests: then nothing is said of where). */
  store: ProjectLinks;
  /** The project's links as the store lists them; null while they are read. */
  links: readonly ProjectLink[] | null;
  opener: ProjectLinkOpener;
  /** The tabs remembered for the links: a link whose address changed forgets its tab. */
  tabs: ProjectLinkTabs;
  icons: SiteIcons;
  /** «Copy address»; absent: not offered. */
  clipboard?: Clipboard;
  /** Whether the list is shown now (the popover open; the page's part always). */
  shown: boolean;
  /** A link opened in front: the popover closes; absent: nothing more. */
  onOpenedFront?(): void;
  /** Something was dropped on the bar's button: the popover opens. */
  onDroppedOnButton?(): void;
  /**
   * From how many tabs at once «Open all» asks first (the section's «Ask before opening this many tabs at once»,
   * project-settings; 0 — never); absent — 15.
   */
  askAt?: number;
}

/** Where an address is being dragged over now: the bar's button, or the list. */
type Over = 'button' | 'list';

export interface ProjectLinksListNow {
  /** The list itself: its rows, «Open all», the add form, what came of the last action, where it is kept, the keys. */
  body: ReactElement;
  /** Where an address is dragged over now, to light it. */
  over: Over | null;
  /** The handlers that take a dropped address over the button or the list. */
  drop(where: Over): {
    onDragOver(event: DragEvent<HTMLElement>): void;
    onDragLeave(event: DragEvent<HTMLElement>): void;
    onDrop(event: DragEvent<HTMLElement>): void;
  };
  /** A paste anywhere in the list but a field: added, as a drop is. */
  onPaste(event: ClipboardEvent<HTMLElement>): void;
  /** The focus to the first row, or to the address field when there is none. */
  focusFirst(): void;
  /** The focus to the address field. */
  focusAddress(): void;
  /** Escape: an edit open is cancelled (true); otherwise nothing (false). */
  escape(): boolean;
  /** The list closed: the edit, what was said and the marks of a refusal are forgotten. */
  reset(): void;
}

/** One line said under the form: what came of the last action, and «Undo» after a removal. */
interface Said {
  kind: 'added' | 'refused' | 'removed' | 'opened' | 'already' | 'not-opened' | 'not-copied';
  text: string;
  tone?: 'error' | 'success';
  undo?: { link: ProjectLink; index: number };
}

/**
 * Where the focus goes once the list shows what was just done: a link's row (or a button of its edit), the address
 * field, or — after a removal — the row that took the removed one's place, the one before at the end, the address when
 * none is left (read from the list once the removed link is gone from it).
 */
type FocusWanted = { id: string; part: 'row' | 'up' | 'down' } | { gone: string; index: number } | 'address';

/** What a refusal says, in words. */
const refusalText = (reason: ProjectLinkRefusal | 'missing'): string => {
  const T = TEXT.projectLinks.refused;
  switch (reason) {
    case 'not-address':
      return T.notAddress;
    case 'scheme':
      return T.scheme;
    case 'credentials':
      return T.credentials;
    case 'too-long':
      return T.tooLong(PROJECT_LINK_ADDRESS_MAX);
    case 'own-page':
      return T.ownPage;
    case 'full':
      return T.full(PROJECT_LINKS_MAX);
    case 'storage':
      return T.storage;
    default:
      return T.failed;
  }
};

export const useProjectLinksList = ({
  project,
  store,
  links,
  opener,
  tabs,
  icons,
  clipboard,
  shown,
  onOpenedFront,
  onDroppedOnButton,
  askAt = PROJECT_ASK_AT_BUILT_IN,
}: ProjectLinksListProps): ProjectLinksListNow => {
  const T = TEXT.projectLinks;
  const [editing, setEditing] = useState<string | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const [invalid, setInvalid] = useState<'add' | 'edit' | null>(null);
  const [tabOpen, setTabOpen] = useState<ReadonlySet<string>>(new Set());
  const [over, setOver] = useState<Over | null>(null);
  // «Open all» asking first: how many tabs it would open.
  const [asking, setAsking] = useState<number | null>(null);
  const list = useRef<HTMLUListElement | null>(null);
  const address = useRef<HTMLInputElement | null>(null);
  const focusWanted = useRef<FocusWanted | null>(null);
  const owner = useMemo(() => ({ id: project.id, name: project.name }), [project.id, project.name]);

  // Which links' tabs are open, asked as the list shows, as it changes, and whenever a tab closes while it is shown.
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!shown || !links) return;
    let live = true;
    void opener.closed(owner, links).then(closed => {
      if (!live) return;
      const gone = new Set(closed.map(l => l.id));
      setTabOpen(new Set(links.filter(l => !gone.has(l.id)).map(l => l.id)));
    });
    return () => {
      live = false;
    };
  }, [shown, links, opener, owner, asked]);
  useEffect(() => (shown ? opener.onTabClosed(() => setAsked(n => n + 1)) : undefined), [shown, opener]);

  // A link edited here and removed elsewhere: the form goes, nothing is said.
  useEffect(() => {
    if (editing && links && !links.some(l => l.id === editing)) setEditing(null);
  }, [editing, links]);

  // The focus, once the list shows what was done.
  useLayoutEffect(() => {
    let wanted = focusWanted.current;
    if (!wanted || !shown) return;
    if (typeof wanted === 'object' && 'gone' in wanted) {
      const { gone, index } = wanted;
      if (!links || links.some(l => l.id === gone)) return;
      const next = links[Math.min(index, links.length - 1)];
      wanted = next ? { id: next.id, part: 'row' } : 'address';
    }
    if (wanted === 'address') {
      if (!address.current) return;
      address.current.focus();
    } else {
      const row = list.current?.querySelector<HTMLElement>(`[data-project-link="${wanted.id}"]`);
      const target =
        wanted.part === 'row'
          ? row?.querySelector<HTMLElement>('.kit-projects-project-links-row')
          : (row?.querySelector<HTMLElement>(`[data-move="${wanted.part}"]:not(:disabled)`) ??
            row?.querySelector<HTMLElement>('[data-move]:not(:disabled)'));
      if (!target) return;
      target.focus();
    }
    focusWanted.current = null;
  });

  const nameOf = (link: ProjectLink): string => printable(link.name);
  const indexOf = (link: ProjectLink): number => links?.findIndex(l => l.id === link.id) ?? -1;

  /** Adds what was given; true when anything was added. One address says why it was not; several are counted. */
  const add = async (given: readonly NewProjectLink[], several: boolean): Promise<boolean> => {
    if (given.length === 0) {
      setSaid({ kind: 'refused', text: T.refused.notAddress, tone: 'error' });
      return false;
    }
    const answer = await store.add(project.id, given);
    const added = answer.added.length;
    if (several) {
      setSaid({
        kind: added > 0 ? 'added' : 'refused',
        text: added === given.length ? T.added(added) : T.addedSome(added, given.length),
        tone: added > 0 ? 'success' : 'error',
      });
      return added > 0;
    }
    const refused = answer.refused[0];
    if (!refused) {
      setSaid({ kind: 'added', text: T.added(added), tone: 'success' });
      return true;
    }
    if (refused.reason === 'duplicate' && refused.existing) {
      setSaid({ kind: 'refused', text: T.already(nameOf(refused.existing)), tone: 'error' });
      focusWanted.current = { id: refused.existing.id, part: 'row' };
      return false;
    }
    setSaid({ kind: 'refused', text: refusalText(refused.reason), tone: 'error' });
    return false;
  };

  const openLink = async (link: ProjectLink, way: ProjectLinkOpenWay): Promise<void> => {
    const result = await opener.open(owner, link, way);
    switch (result.did) {
      case 'opened':
      case 'focused':
        if (way === 'background') {
          setSaid(null);
          setAsked(n => n + 1);
        } else onOpenedFront?.();
        return;
      case 'already':
        setSaid({ kind: 'already', text: T.alreadyOpen(nameOf(link)) });
        return;
      case 'refused':
        setSaid({ kind: 'refused', text: refusalText(result.reason), tone: 'error' });
        return;
      default:
        setSaid({ kind: 'not-opened', text: T.notOpened, tone: 'error' });
    }
  };

  const remove = async (link: ProjectLink): Promise<void> => {
    const removed = await store.remove(project.id, link.id);
    if (!removed) return;
    if (editing === link.id) setEditing(null);
    setSaid({ kind: 'removed', text: T.removed(nameOf(removed.link)), undo: removed });
    focusWanted.current = { gone: link.id, index: removed.index };
  };

  const undo = async (removed: { link: ProjectLink; index: number }): Promise<void> => {
    if (await store.restore(project.id, removed.link, removed.index)) {
      setSaid(null);
      focusWanted.current = { id: removed.link.id, part: 'row' };
    } else setSaid({ kind: 'refused', text: T.refused.failed, tone: 'error' });
  };

  const move = async (link: ProjectLink, step: -1 | 1, part: 'row' | 'up' | 'down' = 'row'): Promise<void> => {
    const at = indexOf(link);
    if (at < 0 || at + step < 0 || at + step >= (links?.length ?? 0)) return;
    await store.move(project.id, link.id, at + step);
    focusWanted.current = { id: link.id, part };
  };

  const save = async (link: ProjectLink, name: string, url: string): Promise<boolean> => {
    const answer = await store.change(project.id, link.id, { name, url });
    if (answer.ok) {
      // The tab opened for the address before shows that one: it is this link's no more.
      if (answer.link.url !== link.url) await tabs.forget(project.id, link.id);
      setEditing(null);
      setInvalid(null);
      setSaid(null);
      focusWanted.current = { id: link.id, part: 'row' };
      return true;
    }
    if (answer.reason === 'missing') {
      setEditing(null);
      return false;
    }
    setInvalid('edit');
    if (answer.reason === 'duplicate') {
      const read = readLinkAddress(url, null);
      const other = read.ok ? links?.find(l => l.url === read.url && l.id !== link.id) : undefined;
      setSaid({
        kind: 'refused',
        text: other ? T.already(nameOf(other)) : refusalText('failed'),
        tone: 'error',
      });
    } else setSaid({ kind: 'refused', text: refusalText(answer.reason), tone: 'error' });
    return false;
  };

  /**
   * A paste or a drop, the person's gesture: one piece is read as typed (its scheme may be missing); several give only
   * their pieces that start with http or https. A `text/uri-list`'s comment lines are not read.
   */
  const fromText = (text: string): Promise<boolean> => {
    const cut = text.slice(0, PROJECT_LINKS_TEXT_MAX);
    const kept = cut
      .split(/\r\n|[\r\n]/)
      .filter(line => !line.trimStart().startsWith('#'))
      .join('\n')
      .trim();
    if (kept && !/\s/.test(kept)) return add([{ url: kept }], false);
    return add(
      linkAddressesIn(cut).map(url => ({ url })),
      true,
    );
  };

  /** A drag over the button or the list: an address or text is taken (and lit); a file never is. */
  const onDragOver =
    (where: Over) =>
    (event: DragEvent<HTMLElement>): void => {
      const types = [...event.dataTransfer.types];
      if (types.includes('Files')) {
        // Not taken and not lit — and not left to the browser, which would open the file in place of the page.
        event.preventDefault();
        event.dataTransfer.dropEffect = 'none';
        return;
      }
      if (!types.includes('text/uri-list') && !types.includes('text/plain')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      setOver(where);
    };
  const onDragLeave = (event: DragEvent<HTMLElement>): void => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    setOver(null);
  };
  /** Only the dragged address or text is read (`text/uri-list`, else `text/plain`): never its HTML, never a file. */
  const onDrop =
    (where: Over) =>
    (event: DragEvent<HTMLElement>): void => {
      setOver(null);
      const types = [...event.dataTransfer.types];
      event.preventDefault();
      if (types.includes('Files')) return;
      const text = types.includes('text/uri-list')
        ? event.dataTransfer.getData('text/uri-list')
        : types.includes('text/plain')
          ? event.dataTransfer.getData('text/plain')
          : '';
      if (!text) return;
      // Dropped on the button: the list opens and says what came of it.
      if (where === 'button') onDroppedOnButton?.();
      void fromText(text);
    };

  /** «Open all»: in the background, in order, each link with no tab of its own open; what came of it in one line. */
  const runOpenAll = async (): Promise<void> => {
    if (!links) return;
    const { opened: made, already, failed } = await opener.openAll(owner, links);
    const done = made === 0 && failed === 0 ? T.allOpen : already > 0 ? T.openedSome(made, already) : T.opened(made);
    setSaid({
      kind: 'opened',
      text: failed > 0 ? `${done} ${T.someNotOpened(failed)}` : done,
      tone: failed > 0 ? 'error' : 'success',
    });
    setAsked(n => n + 1);
  };
  /** Many tabs at once are asked about first (`askAt`), as browsers ask before opening bookmarks. */
  const openAll = async (): Promise<void> => {
    if (!links) return;
    const closed = await opener.closed(owner, links);
    if (closed.length === 0) setSaid({ kind: 'opened', text: T.allOpen });
    else if (projectAsksBefore(closed.length, askAt)) setAsking(closed.length);
    else await runOpenAll();
  };

  const edit = (link: ProjectLink): void => {
    setInvalid(null);
    setSaid(null);
    setEditing(link.id);
  };

  /** The focus between the rows: the keys of a row. */
  const moveFocus = (from: string, where: ProjectLinkStep): void => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>('.kit-projects-project-links-row') ?? [])];
    const at = rows.findIndex(row => row.closest<HTMLElement>('[data-project-link]')?.dataset.projectLink === from);
    const to =
      where === 'first'
        ? 0
        : where === 'last'
          ? rows.length - 1
          : Math.max(0, Math.min(rows.length - 1, at + (where === 'next' ? 1 : -1)));
    rows[to]?.focus();
  };

  // A row's own menu (D65).
  const menu = useContextMenu(target => {
    const id = target.closest<HTMLElement>('[data-project-link]')?.dataset.projectLink;
    const link = links?.find(l => l.id === id);
    if (!link || editing === link.id) return null;
    const at = indexOf(link);
    return [
      { id: 'open', label: TEXT.menu.open, onSelect: () => void openLink(link, 'front') },
      { id: 'open-background', label: T.openInBackground, onSelect: () => void openLink(link, 'background') },
      { id: 'open-in-new-tab', label: TEXT.menu.openInNewTab, onSelect: () => void openLink(link, 'fresh') },
      'separator',
      ...(clipboard
        ? [
            {
              id: 'copy-address',
              label: T.copyAddress,
              onSelect: () =>
                void clipboard.write(link.url).then(
                  () => setSaid(null),
                  (error: unknown) =>
                    setSaid({
                      kind: 'not-copied',
                      // The error's name only: its message is not ours to show.
                      text: TEXT.menu.notCopied(
                        typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : 'Error',
                      ),
                      tone: 'error',
                    }),
                ),
            },
            'separator' as const,
          ]
        : []),
      { id: 'edit', label: T.edit, onSelect: () => edit(link) },
      { id: 'move-up', label: T.moveUp, disabled: at <= 0, onSelect: () => void move(link, -1) },
      {
        id: 'move-down',
        label: T.moveDown,
        disabled: at < 0 || at >= (links?.length ?? 0) - 1,
        onSelect: () => void move(link, 1),
      },
      'separator',
      { id: 'remove', label: T.remove, destructive: true, onSelect: () => void remove(link) },
    ];
  }, TEXT.menu.projectLinks);

  const body = (
    <>
      {links && links.length === 0 && (
        <p className="kit-projects-part-hint" data-project-links-empty="">
          {T.empty}
        </p>
      )}
      {links && links.length > 0 && (
        <ul
          ref={list}
          className="kit-projects-list kit-projects-project-links-list"
          aria-label={T.title}
          {...menu.area}>
          {links.map((link, i) =>
            editing === link.id ? (
              <li key={link.id} data-project-link={link.id} data-project-link-editing="">
                <ProjectLinkForm
                  link={link}
                  invalid={invalid === 'edit'}
                  first={i === 0}
                  last={i === links.length - 1}
                  onSubmit={(name, url) => save(link, name, url)}
                  onEdited={() => setInvalid(null)}
                  onCancel={() => {
                    focusWanted.current = { id: link.id, part: 'row' };
                    setEditing(null);
                    setInvalid(null);
                  }}
                  onMove={step => void move(link, step, step < 0 ? 'up' : 'down')}
                />
              </li>
            ) : (
              <ProjectLinkRow
                key={link.id}
                link={link}
                open={tabOpen.has(link.id)}
                icons={icons}
                onOpen={way => void openLink(link, way)}
                onEdit={() => edit(link)}
                onRemove={() => void remove(link)}
                onMove={step => void move(link, step)}
                onStep={where => moveFocus(link.id, where)}
              />
            ),
          )}
        </ul>
      )}
      {links && links.length >= 2 && (
        <div>
          <Button variant="ghost" size="sm" data-project-links-open-all="" onClick={() => void openAll()}>
            {T.openAll}
          </Button>
        </div>
      )}
      <ProjectLinkForm
        invalid={invalid === 'add'}
        addressRef={address}
        onPasteMany={text =>
          void add(
            linkAddressesIn(text).map(url => ({ url })),
            true,
          )
        }
        onSubmit={async (name, url) => {
          const taken = await add([{ url, name }], false);
          setInvalid(taken ? null : 'add');
          return taken;
        }}
        onEdited={() => setInvalid(null)}
      />
      {said && (
        <p className="kit-projects-note" role="status" data-project-links-status={said.kind} data-tone={said.tone}>
          {said.text}
          {said.undo && (
            <Button variant="outline" size="sm" onClick={() => void undo(said.undo!)}>
              {T.undo}
            </Button>
          )}
        </p>
      )}
      {store.keeps && (
        <p className="kit-projects-part-hint" data-project-links-kept="browser">
          {T.keptHere}
        </p>
      )}
      {store.keeps && <ProjectOpenTabHint project={project.name} permissions={projectOpenTabPermissions()} />}
      <p className="kit-palette-hint">
        {T.hint({
          up: TEXT.keyUp,
          down: TEXT.keyDown,
          enter: TEXT.keyEnter,
          background: TEXT.keyNewTab,
          edit: TEXT.keyEdit,
          escape: TEXT.keyEscape,
        })}
      </p>
      {menu.menu}
      <Dialog open={asking !== null} onOpenChange={next => !next && setAsking(null)}>
        <DialogContent data-project-links-open-many="">
          <DialogHeader>
            <DialogTitle>{T.openManyTitle(asking ?? 0)}</DialogTitle>
            <DialogDescription>{T.openManyBody}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(null)}>
              {TEXT.cancel}
            </Button>
            <Button
              onClick={() => {
                setAsking(null);
                void runOpenAll();
              }}>
              {T.openManyRun(asking ?? 0)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  return {
    body,
    over,
    drop: where => ({ onDragOver: onDragOver(where), onDragLeave, onDrop: onDrop(where) }),
    onPaste: event => {
      // Not in a field (a row, a button): what is pasted is added, as a drop is; a field keeps its own paste.
      if (!(event.target instanceof Element) || isTextField(event.target)) return;
      const text = event.clipboardData.getData('text/plain');
      if (!text) return;
      event.preventDefault();
      void fromText(text);
    },
    focusFirst: () =>
      (list.current?.querySelector<HTMLElement>('.kit-projects-project-links-row') ?? address.current)?.focus(),
    focusAddress: () => address.current?.focus(),
    escape: () => {
      // In the form of an edit the first Escape cancels it; the next one closes the list (where it closes).
      if (!editing) return false;
      focusWanted.current = { id: editing, part: 'row' };
      setEditing(null);
      setInvalid(null);
      return true;
    },
    reset: () => {
      setEditing(null);
      setSaid(null);
      setInvalid(null);
    },
  };
};
