/**
 * Find in files (§8.4 «Поиск»): the companion's search, streamed file by file, cancellable; ignored folders are left
 * out unless the person includes them (Р20). A match opens its file at its line. The query and its switches stay with
 * the project while the page lives (`workspace.memory`, never on the disk); a search that ran runs again on return.
 *
 * In the one-tree view (project-folders-tree §4.5) it searches every folder of the project, one after another
 * (src/projects/searchAcrossFolders.ts), or only the one the person chose, with a heading per folder over its results.
 */
import { FolderPick } from './FolderPick';
import { TEXT, printable } from './text';
import { createDebug } from '@extension/logger';
import { searchAcrossFolders, searchOrder } from '@src/projects/searchAcrossFolders';
import { isCompanionError } from '@src/projects/types';
import { Button } from '@workspace/ui/button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { Switch } from '@workspace/ui/switch';
import { Toggle } from '@workspace/ui/toggle';
import { useEffect, useRef, useState } from 'react';
import type { Workspace } from './useWorkspace';
import type { SearchDone, SearchHit } from '@src/projects/types';
import type { FormEvent, ReactElement } from 'react';

const debug = createDebug('extension:projects');

type Run =
  | { state: 'idle' }
  | { state: 'running' }
  | { state: 'done'; done: SearchDone }
  | { state: 'cancelled' }
  | {
      state: 'failed';
      message: string;
    };

/** The line with its matches marked. */
const Line = ({ text: raw, ranges }: { text: string; ranges: [number, number][] }): ReactElement => {
  // One unit for one: the ranges (UTF-16 columns) still fit the printable text.
  const text = printable(raw);
  const parts: ReactElement[] = [];
  let at = 0;
  ranges.forEach(([from, to], i) => {
    if (from > at) parts.push(<span key={`t${i}`}>{text.slice(at, from)}</span>);
    parts.push(
      <mark key={`m${i}`} className="kit-projects-match">
        {text.slice(from, to)}
      </mark>,
    );
    at = to;
  });
  parts.push(<span key="end">{text.slice(at)}</span>);
  return <>{parts}</>;
};

/**
 * Find in files across a project's folders (project-folders-tree §4.5): where to search — «All folders» (the default)
 * or «Only {folder}» —, the folders one after another (the companion runs one search at a time), the current one first;
 * results under a heading per folder; a match opens its file in its folder.
 */
export interface SearchAcross {
  /** The project's folders the backend lists, in the project's order. */
  folders: readonly { id: string; name: string }[];
  /** The folder of the open file: searched first. */
  current: string;
  /** «Only {folder}»; null — every folder. */
  only: string | null;
  onOnly(folder: string | null): void;
  /** Opens a match: the file in its folder (the folder becomes the current one). */
  open(folder: string, path: string, reveal: { line: number; column?: number }): void;
}

/** What one folder gave: its files as they came, and its end. */
interface FolderResult {
  folder: string;
  hits: SearchHit[];
  done: SearchDone | null;
  /** Its search failed: what the companion said. */
  failed?: string;
}

type AcrossRun =
  | { state: 'idle' }
  | { state: 'running'; folder: string; index: number; count: number }
  | { state: 'done' }
  | { state: 'cancelled' }
  | { state: 'stopped' };

export const SearchPanel = ({ workspace, across }: { workspace: Workspace; across?: SearchAcross }): ReactElement =>
  across ? <SearchAcrossFolders workspace={workspace} across={across} /> : <SearchOneFolder workspace={workspace} />;

/** The query's switches, kept with the project while the page lives (never on the disk). */
const useSearchQuery = (workspace: Workspace) => {
  // The query and its switches as the project was left (the page's memory only: a query may hold a secret).
  const [kept] = useState(() => workspace.memory?.get().search);
  const [pattern, setPattern] = useState(kept?.pattern ?? '');
  const [regex, setRegex] = useState(kept?.regex ?? false);
  const [matchCase, setMatchCase] = useState(kept?.matchCase ?? false);
  const [word, setWord] = useState(kept?.word ?? false);
  const [includeIgnored, setIncludeIgnored] = useState(kept?.includeIgnored ?? false);
  const ran = useRef(kept?.ran ?? false);
  return {
    kept,
    pattern,
    setPattern,
    regex,
    setRegex,
    matchCase,
    setMatchCase,
    word,
    setWord,
    includeIgnored,
    setIncludeIgnored,
    ran,
  };
};

type SearchQuery = ReturnType<typeof useSearchQuery>;

/** The field and its switches; Find or Cancel. */
const SearchForm = ({
  query,
  running,
  onSearch,
  onCancel,
}: {
  query: SearchQuery;
  running: boolean;
  onSearch(event: FormEvent): void;
  onCancel(): void;
}): ReactElement => (
  <form className="kit-projects-search-form" onSubmit={onSearch}>
    <Input
      aria-label={TEXT.searchLabel}
      placeholder={TEXT.searchPlaceholder}
      value={query.pattern}
      onChange={e => query.setPattern(e.target.value)}
    />
    <Toggle
      size="sm"
      variant="outline"
      pressed={query.regex}
      onPressedChange={query.setRegex}
      aria-label={TEXT.searchRegex}>
      {TEXT.regexGlyph}
    </Toggle>
    <Toggle
      size="sm"
      variant="outline"
      pressed={query.matchCase}
      onPressedChange={query.setMatchCase}
      aria-label={TEXT.searchCase}>
      {TEXT.caseGlyph}
    </Toggle>
    <Toggle
      size="sm"
      variant="outline"
      pressed={query.word}
      onPressedChange={query.setWord}
      aria-label={TEXT.searchWord}>
      {TEXT.wordGlyph}
    </Toggle>
    <span className="kit-projects-check">
      <Switch id="projects-search-ignored" checked={query.includeIgnored} onCheckedChange={query.setIncludeIgnored} />
      <Label htmlFor="projects-search-ignored">{TEXT.searchIgnored}</Label>
    </span>
    {/* Two buttons, not one that changes its type: a click on Cancel must not submit the form it turned into. */}
    {running ? (
      <Button key="cancel" type="button" variant="outline" size="sm" onClick={onCancel}>
        {TEXT.searchCancel}
      </Button>
    ) : (
      <Button key="find" type="submit" size="sm" disabled={!query.pattern}>
        {TEXT.searchRun}
      </Button>
    )}
  </form>
);

/** A file's matches, each opening the file at its line. */
const HitRows = ({ hit, open }: { hit: SearchHit; open(line: number, column?: number): void }): ReactElement => (
  <li>
    <span className="kit-projects-result-file">{printable(hit.path)}</span>
    <ul>
      {hit.matches.map(match => (
        <li key={match.line}>
          <button
            type="button"
            className="kit-projects-result-line"
            onClick={() => open(match.line, match.ranges[0]?.[0])}>
            <span className="kit-projects-result-number">{match.line + 1}</span>
            <span className="kit-projects-result-text">
              <Line text={match.text} ranges={match.ranges} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  </li>
);

const SearchAcrossFolders = ({ workspace, across }: { workspace: Workspace; across: SearchAcross }): ReactElement => {
  const T = TEXT.projectFoldersTree;
  const { backend } = workspace;
  const query = useSearchQuery(workspace);
  const { pattern, regex, matchCase, word, includeIgnored, ran, kept } = query;
  const [results, setResults] = useState<FolderResult[]>([]);
  const [run, setRun] = useState<AcrossRun>({ state: 'idle' });
  const abort = useRef<AbortController | null>(null);
  // The query is kept with the folder that was current as the view came: the open file moving to another folder does
  // not copy it into that folder's memory (where it would run again by itself the next time).
  const [keep] = useState(() => workspace.memory);
  useEffect(
    () => keep?.put({ search: { pattern, regex, matchCase, word, includeIgnored, ran: ran.current } }),
    [keep, pattern, regex, matchCase, word, includeIgnored, run, ran],
  );
  const nameOf = (id: string): string => printable(across.folders.find(f => f.id === id)?.name ?? id);
  const latest = useRef(across);
  latest.current = across;

  const search = async (event?: FormEvent): Promise<void> => {
    event?.preventDefault();
    if (!pattern) return;
    ran.current = true;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const now = latest.current;
    const order = searchOrder(
      now.folders.map(f => f.id),
      now.current,
      now.only,
    );
    setResults([]);
    setRun(order.length ? { state: 'running', folder: order[0]!, index: 1, count: order.length } : { state: 'done' });
    const params = { pattern, isRegex: regex, caseSensitive: matchCase, wholeWord: word, includeIgnored };
    const end = await searchAcrossFolders({
      folders: order,
      signal: controller.signal,
      search: (folder, signal, onHit) =>
        backend.call('search.start', { project: folder, ...params }, { signal, onStream: onHit }),
      onEvent: found => {
        if (abort.current !== controller) return;
        if (found.kind === 'folder') {
          setRun({ state: 'running', folder: found.folder, index: found.index, count: found.count });
          setResults(r => [...r, { folder: found.folder, hits: [], done: null }]);
        } else if (found.kind === 'hit')
          setResults(r => r.map(g => (g.folder === found.folder ? { ...g, hits: [...g.hits, found.hit] } : g)));
        else if (found.kind === 'done')
          setResults(r => r.map(g => (g.folder === found.folder ? { ...g, done: found.done } : g)));
        else {
          debug.warn('search across folders');
          setResults(r => r.map(g => (g.folder === found.folder ? { ...g, failed: found.message } : g)));
        }
      },
    });
    if (abort.current !== controller) return;
    setRun({ state: end === 'done' ? 'done' : end === 'stopped' ? 'stopped' : 'cancelled' });
  };
  // What was found is not kept: a search that ran is run again as the view comes back.
  useEffect(() => {
    if (kept?.ran && kept.pattern) void search();
    return () => abort.current?.abort();
    // Once, as the view comes back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totals = results.reduce(
    (sum, g) => ({ matches: sum.matches + (g.done?.matches ?? 0), files: sum.files + (g.done?.files ?? 0) }),
    { matches: 0, files: 0 },
  );
  const where = across.only !== null && across.folders.some(f => f.id === across.only) ? across.only : null;
  return (
    <section className="kit-projects-search" aria-label={TEXT.searchLabel} data-search-across="">
      <div className="kit-projects-search-where">
        <FolderPick
          kind="search"
          label={where ? T.onlyFolder(nameOf(where)) : T.allFolders}
          title={where ? T.onlyFolder(nameOf(where)) : T.allFolders}
          menu={T.searchWhere}
          rows={[{ id: ALL, label: T.allFolders }, ...across.folders.map(f => ({ id: f.id, label: f.name }))]}
          chosen={where ?? ALL}
          onPick={id => across.onOnly(id === ALL ? null : id)}
        />
      </div>
      <SearchForm
        query={query}
        running={run.state === 'running'}
        onSearch={e => void search(e)}
        onCancel={() => {
          abort.current?.abort();
          setRun({ state: 'cancelled' });
        }}
      />
      <p className="kit-projects-part-hint" role="status" data-search-run={run.state}>
        {run.state === 'running' && T.searching(nameOf(run.folder), run.index, run.count)}
        {run.state === 'cancelled' && TEXT.searchCancelled}
        {run.state === 'stopped' && (
          <>
            {T.stopped}{' '}
            <Button type="button" variant="outline" size="sm" data-search-again="" onClick={() => void search()}>
              {T.searchAgain}
            </Button>
          </>
        )}
        {run.state === 'done' && (
          <>
            {TEXT.searchSummary(totals.matches, totals.files)}
            {results.some(g => g.done?.truncated) && ` ${TEXT.searchTruncated}`}
          </>
        )}
      </p>
      <ul className="kit-projects-results">
        {results
          .filter(g => g.hits.length > 0 || g.failed)
          .map(group => (
            <li key={group.folder} className="kit-projects-results-folder" data-results-folder={group.folder}>
              <span className="kit-projects-results-folder-name">
                {T.found(
                  nameOf(group.folder),
                  group.hits.reduce((n, hit) => n + hit.matches.length, 0),
                )}
              </span>
              {group.failed && (
                <span className="kit-projects-tree-note" data-tone="error">
                  {TEXT.failed(group.failed)}
                </span>
              )}
              <ul>
                {group.hits.map(hit => (
                  <HitRows
                    key={hit.path}
                    hit={hit}
                    open={(line, column) =>
                      across.open(group.folder, hit.path, { line, ...(column !== undefined && { column }) })
                    }
                  />
                ))}
              </ul>
            </li>
          ))}
      </ul>
    </section>
  );
};

/** The id of «All folders» among the folder button's rows (no folder's id has this form). */
const ALL = 'all';

const SearchOneFolder = ({ workspace }: { workspace: Workspace }): ReactElement => {
  const { backend, project } = workspace;
  const query = useSearchQuery(workspace);
  const { pattern, regex, matchCase, word, includeIgnored, ran, kept } = query;
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [run, setRun] = useState<Run>({ state: 'idle' });
  const abort = useRef<AbortController | null>(null);
  const keep = workspace.memory;
  useEffect(
    () => keep?.put({ search: { pattern, regex, matchCase, word, includeIgnored, ran: ran.current } }),
    [keep, pattern, regex, matchCase, word, includeIgnored, run, ran],
  );
  // What was found is not kept: a search that ran is run again as the view comes back.
  useEffect(() => {
    if (kept?.ran && kept.pattern) void search();
    return () => abort.current?.abort();
    // Once, as the view comes back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = async (event?: FormEvent): Promise<void> => {
    event?.preventDefault();
    if (!pattern) return;
    ran.current = true;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setHits([]);
    setRun({ state: 'running' });
    try {
      const done = await backend.call(
        'search.start',
        { project: project.id, pattern, isRegex: regex, caseSensitive: matchCase, wholeWord: word, includeIgnored },
        { signal: controller.signal, onStream: hit => setHits(h => [...h, hit]) },
      );
      if (abort.current === controller) setRun({ state: 'done', done });
    } catch (error) {
      if (abort.current !== controller) return;
      setRun(
        isCompanionError(error, 'cancelled')
          ? { state: 'cancelled' }
          : { state: 'failed', message: error instanceof Error ? error.message : String(error) },
      );
    }
  };

  return (
    <section className="kit-projects-search" aria-label={TEXT.searchLabel}>
      <SearchForm
        query={query}
        running={run.state === 'running'}
        onSearch={e => void search(e)}
        onCancel={() => abort.current?.abort()}
      />
      <p className="kit-projects-part-hint" role="status">
        {run.state === 'running' && TEXT.searching}
        {run.state === 'cancelled' && TEXT.searchCancelled}
        {run.state === 'failed' && TEXT.failed(run.message)}
        {run.state === 'done' && (
          <>
            {TEXT.searchSummary(run.done.matches, run.done.files)}
            {run.done.truncated && ` ${TEXT.searchTruncated}`}
          </>
        )}
      </p>
      <ul className="kit-projects-results">
        {hits.map(hit => (
          <HitRows
            key={hit.path}
            hit={hit}
            open={(line, column) => workspace.open(hit.path, { kind: 'file' }, { line, column })}
          />
        ))}
      </ul>
    </section>
  );
};
