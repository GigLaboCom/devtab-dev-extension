/**
 * Two branches against each other, on the right side of the Git log (IntelliJ's «Compare with Current»): «Branch» and
 * «Against» to choose from the branches of the snapshot without a filter (./usePlainSnapshot.ts), the commit they
 * share (the best common ancestor), then what only the first has and what only the second has — two lists of commits,
 * which the companion works out (`git.graph.compare`, at most `maxGraphCompareRows` each). The lists are drawn as the
 * table is (the rows in view and `OVERSCAN_ROWS` around them, 24 px each), their texts asked by number
 * (`git.graph.rows {list}`, ./branchCompare.ts) as they are scrolled. A click chooses the commit in the table, Enter or
 * a double click shows it; «Show changed files» lists the files changed since the second branch was left.
 *
 * Another pair, or a new snapshot (a refresh, another order), asks again; an answer for a pair left before it came is
 * dropped. A snapshot gone stale is opened again and the pair asked once more.
 */
import { branchesOf, rowsToAsk, shortSubject } from './branchRules';
import { useBox } from './GraphTable';
import { ROW_HEIGHT_PX, viewportRows } from './viewport';
import { byLine } from '../commitParts';
import { errorLine } from '../errors';
import { TEXT, formatTime, printable } from '../text';
import { isCompanionError } from '@src/projects/types';
import { Button } from '@workspace/ui/button';
import { Combobox } from '@workspace/ui/combobox';
import { Label } from '@workspace/ui/label';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ComparedBranch } from './branchRules';
import type { RowStore } from './rowStore';
import type { PlainSnapshot } from './usePlainSnapshot';
import type { ProjectBackend } from '@src/projects/backend';
import type { GraphCompared } from '@src/projects/types';
import type { KeyboardEvent, ReactElement } from 'react';

/** A list this short or shorter is as tall as its rows; a longer one is at least this many rows tall. */
const LIST_MIN_ROWS = 4;

/** The files changed since `b` was left, as the right side compares two revisions. */
export interface BranchFiles {
  from: string;
  to: string;
  title: string;
  oldName: string;
  newName: string;
}

export interface BranchCompareProps {
  backend: ProjectBackend;
  project: string;
  plain: Extract<PlainSnapshot, { kind: 'open' }>;
  /** The branches chosen, by name; '' when none is. */
  a: string;
  b: string;
  /** The chosen commit's sha (the table's). */
  selected: string | null;
  onPair(a: string, b: string): void;
  /** A commit of a list clicked: chosen in the table. `row` is the plain snapshot's. */
  onPick(sha: string, row: number): void;
  /** Enter or a double click: the commit shown on the right. */
  onShow(sha: string, row: number): void;
  onShowFiles(files: BranchFiles): void;
  /** The snapshot went stale: opened again. */
  onStale(): void;
  /** `welcome.limits.maxGraphWindow`. */
  window: number;
}

const BranchField = ({
  label,
  value,
  branches,
  onValue,
}: {
  label: string;
  value: string;
  branches: readonly ComparedBranch[];
  onValue(name: string): void;
}): ReactElement => {
  const id = useId();
  return (
    <div className="kit-projects-log-compare-field">
      <Label htmlFor={id}>{label}</Label>
      <Combobox
        id={id}
        value={value}
        onValueChange={onValue}
        items={() => ({ pinned: [], rest: branches.map(b => ({ value: b.name, label: printable(b.name) })) })}
        listLabel={label}
        empty={TEXT.noMatches}
      />
    </div>
  );
};

export const BranchCompare = ({
  backend,
  project,
  plain,
  a,
  b,
  selected,
  onPair,
  onPick,
  onShow,
  onShowFiles,
  onStale,
  window,
}: BranchCompareProps): ReactElement => {
  const { snapshot, store } = plain;
  const branches = useMemo(() => branchesOf(plain.refs), [plain.refs]);
  const rowA = branches.find(x => x.name === a)?.row;
  const rowB = branches.find(x => x.name === b)?.row;
  const ready = a !== '' && b !== '' && a !== b && rowA !== undefined && rowB !== undefined;
  const key = ready ? JSON.stringify([snapshot, a, rowA, b, rowB]) : null;
  const [answer, setAnswer] = useState<{ key: string; compared: GraphCompared } | null>(null);
  const [failed, setFailed] = useState<{ key: string; text: string } | null>(null);
  // The pair asked again after a stale snapshot: once.
  const retried = useRef<string | null>(null);
  const stale = useRef(onStale);
  stale.current = onStale;

  useEffect(() => {
    if (key === null || rowA === undefined || rowB === undefined) return;
    let live = true;
    const pair = JSON.stringify([a, b]);
    backend.call('git.graph.compare', { project, snapshot, a: rowA, b: rowB }).then(
      compared => {
        if (!live) return;
        retried.current = null;
        setAnswer({ key, compared });
      },
      (error: unknown) => {
        if (!live) return;
        if (isCompanionError(error, 'stale-snapshot') && retried.current !== pair) {
          retried.current = pair;
          stale.current();
          return;
        }
        setFailed({ key, text: errorLine(error, 'read', project) });
      },
    );
    return () => {
      live = false;
    };
  }, [key, backend, project, snapshot, rowA, rowB, a, b]);

  // Rows that came draw again.
  const [version, setVersion] = useState(0);
  useEffect(() => store.subscribe(() => setVersion(v => v + 1)), [store]);

  const compared = answer && answer.key === key ? answer.compared : null;
  const error = failed && failed.key === key ? failed.text : null;
  const base = compared?.base ?? null;
  // The shared commit comes with the first list's first rows; with no list, on its own.
  const baseWith = compared === null ? null : compared.onlyA.length ? 'a' : compared.onlyB.length ? 'b' : null;
  useEffect(() => {
    if (compared && baseWith === null && base !== null) void store.load([base]);
  }, [compared, baseWith, base, store]);

  const showFiles = useCallback(async () => {
    if (rowA === undefined || rowB === undefined) return;
    await store.load([rowA, rowB]);
    const to = store.get(rowA)?.sha;
    const from = store.get(rowB)?.sha;
    if (!to || !from) return;
    onShowFiles({
      from,
      to,
      title: TEXT.log.compareFilesTitle(printable(a), printable(b)),
      oldName: TEXT.log.branchBase(printable(b), printable(a)),
      newName: printable(a),
    });
  }, [store, rowA, rowB, a, b, onShowFiles]);

  const baseRow = base === null ? undefined : store.get(base);
  const side = (which: 'a' | 'b'): ReactElement | null => {
    if (!compared) return null;
    const [name, other, rows, total] =
      which === 'a' ? [a, b, compared.onlyA, compared.totalA] : [b, a, compared.onlyB, compared.totalB];
    return (
      <section className="kit-projects-log-compare-side" aria-label={TEXT.log.compareOnly(printable(name))}>
        <h4 className="kit-projects-log-title" data-compare-side={which}>
          {TEXT.log.compareOnly(printable(name))}
        </h4>
        {rows.length === 0 ? (
          <p className="kit-projects-tree-note" data-compare-empty={which}>
            {TEXT.log.compareEverything(printable(name), printable(other))}
          </p>
        ) : (
          <>
            <p className="kit-projects-log-count" data-compare-count={which}>
              {TEXT.log.compareCount(total)}
            </p>
            <CompareList
              label={TEXT.log.compareOnly(printable(name))}
              rows={rows}
              store={store}
              version={version}
              window={window}
              extra={baseWith === which && base !== null ? [base] : []}
              selected={selected}
              onPick={onPick}
              onShow={onShow}
            />
          </>
        )}
        {total > rows.length && (
          <p className="kit-projects-note" data-compare-listed={which}>
            {TEXT.log.compareListed(rows.length)}
          </p>
        )}
      </section>
    );
  };

  return (
    <div className="kit-projects-log-shown kit-projects-log-compare" data-branches={`${a}..${b}`}>
      <div className="kit-projects-log-compare-fields">
        <BranchField label={TEXT.log.compareBranch} value={a} branches={branches} onValue={name => onPair(name, b)} />
        <BranchField label={TEXT.log.compareAgainst} value={b} branches={branches} onValue={name => onPair(a, name)} />
      </div>
      {ready && <h3 className="kit-projects-log-title">{TEXT.log.compareTitle(printable(a), printable(b))}</h3>}
      <div className="kit-projects-log-actions">
        <Button size="sm" variant="outline" disabled={!ready} data-compare-files="" onClick={() => void showFiles()}>
          {TEXT.log.compareShowFiles}
        </Button>
      </div>
      {!ready ? null : error ? (
        <p className="kit-projects-note" data-tone="error" role="alert">
          {error}
        </p>
      ) : !compared ? (
        <p className="kit-projects-tree-note">{TEXT.log.loading}</p>
      ) : (
        <>
          <p className="kit-projects-log-meta" data-compare-base={base ?? ''} aria-busy={base !== null && !baseRow}>
            {base === null
              ? TEXT.log.compareNoBase
              : baseRow
                ? TEXT.log.compareBase(baseRow.short, printable(shortSubject(baseRow.summary)))
                : ''}
          </p>
          {side('a')}
          {side('b')}
        </>
      )}
    </div>
  );
};

/** One side's commits: only the rows in view and `OVERSCAN_ROWS` around them are drawn and asked for. */
const CompareList = ({
  label,
  rows,
  store,
  version,
  window,
  extra,
  selected,
  onPick,
  onShow,
}: {
  label: string;
  /** The snapshot's rows, ascending. */
  rows: readonly number[];
  store: RowStore;
  version: number;
  window: number;
  /** Rows asked for with the first ones (the shared commit). */
  extra: readonly number[];
  selected: string | null;
  onPick(sha: string, row: number): void;
  onShow(sha: string, row: number): void;
}): ReactElement => {
  const scroller = useRef<HTMLDivElement>(null);
  const { height } = useBox(scroller);
  const [scrollTop, setScrollTop] = useState(0);
  const { drawFirst, drawLast } = viewportRows(scrollTop, height, rows.length);
  // Rows asked for and not answered yet, of this store: not asked again meanwhile.
  const asked = useMemo(() => ({ store, rows: new Set<number>() }), [store]);
  const extraKey = extra.join(',');

  useEffect(() => {
    if (height === 0) return;
    const ask = rowsToAsk(
      rows,
      drawFirst,
      drawLast,
      row => asked.rows.has(row) || store.get(row) !== undefined,
      extraKey ? extraKey.split(',').map(Number) : [],
      window,
    );
    if (ask.length === 0) return;
    for (const row of ask) asked.rows.add(row);
    void store.load(ask).finally(() => {
      for (const row of ask) asked.rows.delete(row);
    });
  }, [store, asked, rows, drawFirst, drawLast, height, version, extraKey, window]);

  const keyDown = (event: KeyboardEvent<HTMLButtonElement>, sha: string, row: number): void => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    onShow(sha, row);
  };

  const items: ReactElement[] = [];
  for (let i = drawFirst; i <= drawLast; i++) {
    const r = rows[i]!;
    const row = store.get(r);
    // A row that has not come yet is an empty placeholder of the same height.
    items.push(
      <li
        key={i}
        className="kit-projects-log-compare-item"
        style={{ transform: `translateY(${i * ROW_HEIGHT_PX}px)`, height: ROW_HEIGHT_PX }}
        aria-posinset={i + 1}
        aria-setsize={rows.length}
        aria-busy={row ? undefined : 'true'}
        data-row={r}
        data-sha={row?.sha}
        data-placeholder={row ? undefined : ''}>
        {row && (
          <button
            type="button"
            className="kit-projects-log-compare-row"
            aria-current={row.sha === selected ? 'true' : undefined}
            title={`${TEXT.log.shaTitle(row.short)} · ${printable(row.author)} · ${formatTime(row.timeMs)}`}
            onClick={() => onPick(row.sha, r)}
            onDoubleClick={() => onShow(row.sha, r)}
            onKeyDown={event => keyDown(event, row.sha, r)}>
            <span className="kit-projects-log-summary">{printable(row.summary)}</span>
            <span className="kit-projects-log-meta">{byLine(row)}</span>
            <span className="kit-projects-log-sha">{row.short}</span>
          </button>
        )}
      </li>,
    );
  }

  return (
    <div
      ref={scroller}
      className="kit-projects-log-compare-scroll"
      // As tall as its rows (and its border) while there is room, never under a few rows.
      style={{
        flexBasis: rows.length * ROW_HEIGHT_PX + 2,
        minHeight: Math.min(rows.length, LIST_MIN_ROWS) * ROW_HEIGHT_PX + 2,
      }}
      onScroll={event => setScrollTop(event.currentTarget.scrollTop)}>
      <ul className="kit-projects-log-compare-rows" aria-label={label} style={{ height: rows.length * ROW_HEIGHT_PX }}>
        {items}
      </ul>
    </div>
  );
};
