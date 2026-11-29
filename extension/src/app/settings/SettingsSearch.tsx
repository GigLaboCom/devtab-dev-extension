/**
 * The search field at the top of Settings and its short list: the settings of every tab that match (./search.ts) —
 * each with its title (the matched letters marked), the tab it is in, its quiet note where the edition lacks it, and its
 * description with the words of the query marked. A combobox over a listbox, as the finder is: the field keeps the
 * focus, the arrows move the highlighted row, Enter or a click opens it (the page shows its tab, scrolls to it and
 * marks it); Escape clears the field. No match says so in one sentence. Nothing typed here is stored.
 */
import { SETTINGS_TEXT } from './settingsText';
import { revealIn } from '../finder/reveal';
import { SearchIcon } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { SettingMatch } from './search';
import type { KeyboardEvent, ReactElement, ReactNode, RefObject } from 'react';

const T = SETTINGS_TEXT.search;

export interface SettingsSearchProps {
  query: string;
  onQuery: (query: string) => void;
  matches: readonly SettingMatch[];
  onChoose: (match: SettingMatch) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
}

const markedTitle = (title: string, positions: readonly number[]): ReactNode => {
  if (!positions.length) return title;
  const marked = new Set(positions);
  return (
    <>
      {/* The matched letters marked for the eye; a screen reader reads the title whole. */}
      <span aria-hidden="true">{[...title].map((c, i) => (marked.has(i) ? <mark key={i}>{c}</mark> : c))}</span>
      <span className="sr-only">{title}</span>
    </>
  );
};

const markedText = (text: string, spans: SettingMatch['marked']): ReactNode => {
  if (!spans.length) return text;
  const out: ReactNode[] = [];
  let at = 0;
  for (const [from, to] of spans) {
    out.push(text.slice(at, from), <mark key={from}>{text.slice(from, to)}</mark>);
    at = to;
  }
  out.push(text.slice(at));
  return out;
};

export const SettingsSearch = ({ query, onQuery, matches, onChoose, inputRef }: SettingsSearchProps): ReactElement => {
  const id = useId();
  const listId = `${id}-results`;
  const [active, setActive] = useState(0);
  const current = matches.length ? Math.min(active, matches.length - 1) : -1;
  const list = useRef<HTMLUListElement>(null);
  const typed = query.trim();

  useLayoutEffect(() => {
    const box = list.current;
    const row = current >= 0 ? box?.querySelector<HTMLElement>(`[id="${listId}-${current}"]`) : null;
    if (box && row) revealIn(box, row);
  }, [current, listId]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!matches.length) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current + step + matches.length) % matches.length);
    } else if (event.key === 'Enter') {
      if (current < 0) return;
      event.preventDefault();
      onChoose(matches[current]!);
    } else if (event.key === 'Escape' && query) {
      // Escape empties the field; with nothing in it, it is the page's.
      event.preventDefault();
      event.stopPropagation();
      onQuery('');
      setActive(0);
    }
  };

  return (
    <div className="kit-settings-search" role="search">
      <div className="kit-settings-search-field">
        <SearchIcon aria-hidden="true" className="kit-settings-search-icon" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          className="kit-settings-search-input"
          aria-label={T.label}
          aria-autocomplete="list"
          aria-expanded={matches.length > 0}
          aria-controls={listId}
          aria-activedescendant={current >= 0 ? `${listId}-${current}` : undefined}
          aria-describedby={`${id}-hint`}
          placeholder={T.placeholder}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={e => {
            onQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <span id={`${id}-hint`} className="sr-only">
        {T.hint}
      </span>
      <ul
        ref={list}
        id={listId}
        role="listbox"
        aria-label={T.results}
        className="kit-settings-results"
        hidden={!matches.length}>
        {matches.map((m, i) => (
          <li
            key={m.entry.id}
            id={`${listId}-${i}`}
            role="option"
            tabIndex={-1}
            aria-selected={i === current}
            className="kit-settings-result"
            data-setting-result={m.entry.id}
            onMouseDown={e => e.preventDefault()}
            onMouseMove={() => i !== current && setActive(i)}
            onClick={() => onChoose(m)}
            onKeyDown={() => undefined}>
            <span className="kit-settings-result-title">{markedTitle(m.place.title, m.match.positions)}</span>
            <span className="kit-settings-result-where">
              {m.place.area}
              {m.place.note && <span data-note="">{` · ${m.place.note}`}</span>}
              {m.match.keyword && ` · ${T.matches(m.match.keyword)}`}
            </span>
            <span className="kit-settings-result-text">{markedText(m.entry.description, m.marked)}</span>
          </li>
        ))}
      </ul>
      {typed && !matches.length && (
        <p className="kit-settings-hint kit-settings-search-none" role="status">
          {T.none(typed)}
        </p>
      )}
    </div>
  );
};
