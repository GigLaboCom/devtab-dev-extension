/**
 * The small popup of navigation by name (D64): the declarations of a name when there are several, or the structure of
 * the open file. The same shape as the language popup (./LanguagePicker.tsx): it appears at once, the filter field has
 * the keyboard — type to narrow, ↑ / ↓ to move, Enter to choose, Escape to close —, the first place is chosen until the
 * person moves, and focus goes back where it was (the editor's frame) when it closes — after a choice too, so the
 * editor has the keyboard at the place it jumped to.
 *
 * Each row: the name (indented by its depth in the file's structure), what the index calls it (`function`, `class`, …,
 * the companion's words for kinds of code, never translated), and where — the container and the file with its line
 * for a declaration, the line for the structure. By name, not by types: several rows are simply every declaration the
 * index found.
 */
import { TEXT, printable } from './text';
import { fold } from '@src/shared/finder';
import { Dialog, DialogContent, DialogTitle } from '@workspace/ui/dialog';
import { SearchIcon } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { NavigationPlace } from '@src/projects/navigation';
import type { ReactElement } from 'react';

export interface SymbolPickerProps {
  /** Null: closed. */
  places: readonly NavigationPlace[] | null;
  /** The popup's title: whose declarations, or which file's structure. */
  title: string;
  /** What each row says after the kind: the file and line (declarations), or the line alone (structure). */
  where: 'path' | 'line';
  onChoose(place: NavigationPlace): void;
  onClose(): void;
}

/** Where a place is, as its row says it: the container and the file with its 1-based line, or the line alone. */
export const placeDetail = (place: NavigationPlace, where: SymbolPickerProps['where']): string =>
  where === 'line'
    ? TEXT.navigation.line(place.line + 1)
    : [place.container, `${printable(place.path)}:${place.line + 1}`].filter(Boolean).join(' · ');

/** The places whose name has the filter in it, without case; the list's order kept. */
export const placesFor = (places: readonly NavigationPlace[], query: string): NavigationPlace[] => {
  const q = fold(query.trim());
  return q ? places.filter(place => fold(place.name).includes(q)) : [...places];
};

const PickerBody = ({
  places,
  title,
  where,
  onChoose,
}: Omit<SymbolPickerProps, 'onClose'> & { places: readonly NavigationPlace[] }): ReactElement => {
  const id = useId();
  const listId = `${id}-places`;
  const hintId = `${id}-hint`;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const shown = useMemo(() => placesFor(places, query), [places, query]);
  const current = shown.length ? Math.min(active, shown.length - 1) : -1;
  const list = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const row = current >= 0 ? list.current?.querySelector<HTMLElement>(`[id="${listId}-${current}"]`) : null;
    row?.scrollIntoView?.({ block: 'nearest' });
  }, [current, listId]);
  // A new filter starts at its first place.
  useEffect(() => setActive(0), [query]);

  const choose = (place: NavigationPlace | undefined): void => {
    if (place) onChoose(place);
  };

  return (
    <>
      <DialogTitle className="kit-projects-picker-title">{title}</DialogTitle>
      <div className="kit-palette-field">
        <SearchIcon aria-hidden="true" className="kit-palette-icon" />
        <input
          className="kit-palette-input"
          type="text"
          role="combobox"
          aria-label={TEXT.navigation.filter}
          aria-autocomplete="list"
          aria-expanded={shown.length > 0}
          aria-controls={listId}
          aria-activedescendant={current >= 0 ? `${listId}-${current}` : undefined}
          aria-describedby={hintId}
          placeholder={TEXT.navigation.filterPlaceholder}
          autoComplete="off"
          spellCheck={false}
          value={query}
          data-autofocus=""
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              if (!shown.length) return;
              e.preventDefault();
              const step = e.key === 'ArrowDown' ? 1 : -1;
              setActive((current + step + shown.length) % shown.length);
            } else if (e.key === 'Home' || e.key === 'End') {
              if (!shown.length || query) return;
              e.preventDefault();
              setActive(e.key === 'Home' ? 0 : shown.length - 1);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              choose(shown[current]);
            }
          }}
        />
      </div>
      <ul
        ref={list}
        id={listId}
        role="listbox"
        aria-label={title}
        className="kit-command-results kit-palette-results kit-projects-picker-list"
        hidden={!shown.length}>
        {shown.map((place, i) => (
          <li
            key={`${place.path}:${place.line}:${place.column}:${i}`}
            id={`${listId}-${i}`}
            role="option"
            tabIndex={-1}
            aria-selected={i === current}
            className="kit-command-result"
            data-symbol={place.name}
            onMouseDown={e => e.preventDefault()}
            onMouseMove={() => i !== current && setActive(i)}
            onClick={() => choose(place)}
            onKeyDown={() => undefined}>
            {/* Its depth in the file's structure: an indent of a width, nothing else. */}
            {!!place.depth && (
              <span aria-hidden="true" style={{ width: `${place.depth}rem`, minWidth: `${place.depth}rem` }} />
            )}
            <span className="kit-command-result-title">{place.name}</span>
            <span className="kit-command-result-kind">
              {place.kind} · {placeDetail(place, where)}
            </span>
            {i === current && (
              <kbd className="cn-kbd kit-command-result-enter" aria-hidden="true">
                {TEXT.keyEnter}
              </kbd>
            )}
          </li>
        ))}
      </ul>
      {!shown.length && (
        <p className="kit-palette-empty" role="status">
          {TEXT.navigation.noMatch(query.trim())}
        </p>
      )}
      <p id={hintId} className="kit-palette-hint">
        <kbd className="cn-kbd">{TEXT.keyUp}</kbd> <kbd className="cn-kbd">{TEXT.keyDown}</kbd> {TEXT.pickerMove},{' '}
        <kbd className="cn-kbd">{TEXT.keyEnter}</kbd> {TEXT.pickerChoose},{' '}
        <kbd className="cn-kbd">{TEXT.keyEscape}</kbd> {TEXT.pickerClose}.
      </p>
    </>
  );
};

export const SymbolPicker = ({ places, onClose, ...body }: SymbolPickerProps): ReactElement => {
  const open = places !== null;
  // Where the keyboard was — the editor's frame, whose own document takes the keys back only when its window is
  // focused —, read as the popup opens, before the page behind turns inert and drops the focus.
  const before = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current) {
    const active = document.activeElement;
    before.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }
  wasOpen.current = open;
  return (
    <Dialog open={open} onOpenChange={next => !next && onClose()}>
      <DialogContent
        className="kit-palette kit-projects-picker"
        showCloseButton={false}
        aria-describedby={undefined}
        data-navigation={body.where === 'path' ? 'declarations' : 'structure'}
        onOpenAutoFocus={e => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector<HTMLInputElement>('[data-autofocus]')?.focus();
        }}
        onCloseAutoFocus={e => {
          e.preventDefault();
          const back = before.current;
          before.current = null;
          if (!back?.isConnected) return;
          back.focus({ preventScroll: true });
          if (back instanceof HTMLIFrameElement) back.contentWindow?.focus();
        }}>
        {places && <PickerBody places={places} {...body} />}
      </DialogContent>
    </Dialog>
  );
};
