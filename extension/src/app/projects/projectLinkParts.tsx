/**
 * The parts of a project's list of links (project-links; ./ProjectLinksPopover.tsx): a link's row and the form that
 * adds a link or edits one in its row's place.
 *
 * A row is a button — never a link with an address in it (`href`): its letter, its name (in `<bdi>`: a name written
 * right to left keeps to itself), and its address, whose host is never cut (a long one wraps) while the rest is cut at
 * its end; the whole address in the tooltip. Its keys: ↑ / ↓, Home, End between the rows; Enter or Space opens it in
 * front, ⌘Enter (Ctrl+Enter) in the background; F2 edits; Delete or Backspace removes; ⌥↑ / ⌥↓ moves it. A click opens
 * in front; with ⌘ or Ctrl, or with the middle button, in the background.
 */
import { TEXT, printable } from './text';
import { linkAddressParts } from '@src/projects/projectLinks/address';
import { letterOf } from '@src/start/siteIcons';
import { Button } from '@workspace/ui/button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, XIcon } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ProjectLinkOpenWay } from '@src/projects/projectLinks/open';
import type { ProjectLink } from '@src/projects/projectLinks/store';
import type { SiteIcons } from '@src/start/siteIcons';
import type { ClipboardEvent, FormEvent, KeyboardEvent, MouseEvent, ReactElement, RefObject } from 'react';

/** Where the keys move the focus from a row. */
export type ProjectLinkStep = 'previous' | 'next' | 'first' | 'last';

export interface ProjectLinkRowProps {
  link: ProjectLink;
  /** Whether the tab the extension opened for it this session is still open. */
  open: boolean;
  icons: SiteIcons;
  onOpen(way: ProjectLinkOpenWay): void;
  onEdit(): void;
  onRemove(): void;
  onMove(step: -1 | 1): void;
  onStep(step: ProjectLinkStep): void;
}

const STEPS: Readonly<Record<string, ProjectLinkStep>> = {
  ArrowUp: 'previous',
  ArrowDown: 'next',
  Home: 'first',
  End: 'last',
};

export const ProjectLinkRow = ({
  link,
  open,
  icons,
  onOpen,
  onEdit,
  onRemove,
  onMove,
  onStep,
}: ProjectLinkRowProps): ReactElement => {
  const T = TEXT.projectLinks;
  const name = printable(link.name);
  const parts = linkAddressParts(link.url);
  const icon = icons.src(link.url);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const step = STEPS[event.key];
    if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      onMove(event.key === 'ArrowUp' ? -1 : 1);
    } else if (event.altKey || event.shiftKey) {
      // Shift+F10 is the row's menu: the list's.
    } else if (step && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      onStep(step);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      onOpen(event.metaKey || event.ctrlKey ? 'background' : 'front');
    } else if (event.key === 'F2') {
      event.preventDefault();
      onEdit();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      onRemove();
    }
  };
  const onAuxClick = (event: MouseEvent<HTMLButtonElement>): void => {
    if (event.button !== 1) return;
    event.preventDefault();
    onOpen('background');
  };
  return (
    <li data-project-link={link.id} data-project-link-tab={open ? '' : undefined}>
      <button
        type="button"
        className="kit-projects-item kit-projects-project-links-row"
        title={link.url}
        onClick={event => onOpen(event.metaKey || event.ctrlKey ? 'background' : 'front')}
        onAuxClick={onAuxClick}
        // The middle button opens in the background; it does not start the page's scrolling.
        onMouseDown={event => event.button === 1 && event.preventDefault()}
        onKeyDown={onKeyDown}>
        {icon ? (
          <img className="kit-projects-project-links-letter" src={icon} alt="" aria-hidden="true" />
        ) : (
          <span className="kit-projects-project-links-letter" aria-hidden="true">
            {letterOf(link.name, link.url)}
          </span>
        )}
        <bdi className="kit-projects-item-name" dir="auto">
          {name}
        </bdi>
        <span className="kit-projects-project-links-address" dir="ltr" translate="no">
          <span className="kit-projects-project-links-host">
            {parts.scheme}
            {parts.host}
          </span>
          {parts.rest && <span className="kit-projects-project-links-rest">{parts.rest}</span>}
        </span>
      </button>
      {open && <span className="kit-projects-project-links-tab" role="img" aria-label={T.isOpen} title={T.isOpen} />}
      <Button variant="ghost" size="icon-sm" aria-label={T.editOf(name)} title={T.editOf(name)} onClick={onEdit}>
        <PencilIcon aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={T.removeOf(name)} title={T.removeOf(name)} onClick={onRemove}>
        <XIcon aria-hidden="true" />
      </Button>
    </li>
  );
};

export interface ProjectLinkFormProps {
  /** The link edited in its row's place; absent: the form that adds one. */
  link?: ProjectLink;
  /** Whether the last address given was refused: the address field says so. */
  invalid: boolean;
  /** Adds or saves; true when it was taken (the form that adds empties its fields). */
  onSubmit(name: string, url: string): Promise<boolean>;
  /** The person changed the address after a refusal. */
  onEdited?(): void;
  onCancel?(): void;
  /** Edit: moves the link one place up or down (inactive at the ends). */
  onMove?(step: -1 | 1): void;
  first?: boolean;
  last?: boolean;
  /** A text of several pieces pasted into the address: its addresses are added at once. */
  onPasteMany?(text: string): void;
  /** The address field, for the focus. */
  addressRef?: RefObject<HTMLInputElement | null>;
}

export const ProjectLinkForm = ({
  link,
  invalid,
  onSubmit,
  onEdited,
  onCancel,
  onMove,
  first = true,
  last = true,
  onPasteMany,
  addressRef,
}: ProjectLinkFormProps): ReactElement => {
  const T = TEXT.projectLinks;
  const id = useId();
  const [name, setName] = useState(link?.name ?? '');
  const [url, setUrl] = useState(link?.url ?? '');
  const nameField = useRef<HTMLInputElement | null>(null);
  const ownAddress = useRef<HTMLInputElement | null>(null);
  const address = addressRef ?? ownAddress;
  // Editing starts at the name, all of it chosen.
  useLayoutEffect(() => {
    if (!link) return;
    nameField.current?.focus();
    nameField.current?.select();
    // Once, as the form opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void onSubmit(name, url).then(taken => {
      if (!taken || link) return;
      setName('');
      setUrl('');
      address.current?.focus();
    });
  };
  const onPaste = (event: ClipboardEvent<HTMLInputElement>): void => {
    const text = event.clipboardData.getData('text/plain');
    // One piece: the browser pastes it, and a name can still be given.
    if (!onPasteMany || !/\s/.test(text.trim())) return;
    event.preventDefault();
    event.stopPropagation();
    onPasteMany(text);
  };
  const nameRow = (
    <>
      <Label htmlFor={`${id}-name`}>{T.name}</Label>
      <Input
        ref={nameField}
        id={`${id}-name`}
        type="text"
        placeholder={link ? undefined : T.namePlaceholder}
        autoComplete="off"
        value={name}
        onChange={event => setName(event.target.value)}
      />
    </>
  );
  const addressRow = (
    <>
      <Label htmlFor={`${id}-address`}>{T.address}</Label>
      {/* Not `type="url"`: the browser's check would refuse `localhost:3000` and an address without a scheme first. */}
      <Input
        ref={address}
        id={`${id}-address`}
        type="text"
        inputMode="url"
        placeholder={link ? undefined : T.addressPlaceholder}
        spellCheck={false}
        autoComplete="off"
        aria-invalid={invalid || undefined}
        value={url}
        onChange={event => {
          setUrl(event.target.value);
          if (invalid) onEdited?.();
        }}
        onPaste={onPaste}
      />
    </>
  );
  return (
    <form
      className="kit-projects-project-links-form"
      aria-label={link ? T.editOf(printable(link.name)) : T.addForm}
      data-project-links-form={link ? 'edit' : 'add'}
      onSubmit={submit}>
      {link ? nameRow : addressRow}
      {link ? addressRow : nameRow}
      <div className="kit-projects-project-links-form-actions">
        {link && onMove && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={T.moveUp}
              title={T.moveUp}
              disabled={first}
              data-move="up"
              onClick={() => onMove(-1)}>
              <ArrowUpIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={T.moveDown}
              title={T.moveDown}
              disabled={last}
              data-move="down"
              onClick={() => onMove(1)}>
              <ArrowDownIcon aria-hidden="true" />
            </Button>
          </>
        )}
        {link && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {TEXT.cancel}
          </Button>
        )}
        <Button type="submit" size="sm">
          {link ? T.save : T.add}
        </Button>
      </div>
    </form>
  );
};
