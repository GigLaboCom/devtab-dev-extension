/**
 * The line of a commit's details under who and when: which branches hold it (./containing.ts). «In 7 branches: main,
 * origin/main, a, b, c» and «Show all» for the rest the companion gave (`MAX_CONTAINING` at most), then «and 50 more»
 * for those it only counted; «Not in any branch.» for a commit only a tag or a detached HEAD reaches. The current
 * branch in bold; the names printable; the list joined as the language joins one.
 */
import { TEXT, printable } from '../text';
import { toBcp47 } from '@src/i18n/languages';
import { getLocale } from '@src/i18n/text';
import { Button } from '@workspace/ui/button';
import { Fragment, useState } from 'react';
import type { InBranches } from './containing';
import type { ReactElement } from 'react';

/** Branches named before «Show all». */
export const BRANCHES_SHOWN = 5;

/** The names as one list of the language, each its own element: the parts `Intl.ListFormat` puts between them. */
const joined = (names: readonly ReactElement[], keys: readonly string[]): ReactElement[] => {
  const parts = new Intl.ListFormat(toBcp47(getLocale()), { type: 'unit', style: 'short' }).formatToParts(keys);
  let n = 0;
  return parts.map((part, i) =>
    part.type === 'element' ? <Fragment key={i}>{names[n++]}</Fragment> : <Fragment key={i}>{part.value}</Fragment>,
  );
};

export const InBranchesLine = ({ state }: { state: InBranches }): ReactElement | null => {
  const [all, setAll] = useState(false);
  if (state.kind === 'idle' || state.kind === 'hidden') return null;
  if (state.kind === 'failed')
    return (
      <p className="kit-projects-note" data-tone="error" role="alert" data-log-branches="failed">
        {state.text}
      </p>
    );
  if (state.kind === 'loading')
    return (
      <p className="kit-projects-log-branches" data-log-branches="loading">
        {TEXT.log.inBranchesLoading}
      </p>
    );
  const { branches, total, current } = state;
  if (total === 0)
    return (
      <p className="kit-projects-log-branches" data-log-branches="none">
        {TEXT.log.inNoBranch}
      </p>
    );
  const shown = all ? branches : branches.slice(0, BRANCHES_SHOWN);
  const names = shown.map(branch =>
    branch.kind === 'local' && branch.name === current ? (
      <strong key={branch.name} data-current="">
        {printable(branch.name)}
      </strong>
    ) : (
      <span key={`${branch.kind}:${branch.name}`}>{printable(branch.name)}</span>
    ),
  );
  const rest = total - branches.length;
  return (
    <p className="kit-projects-log-branches" data-log-branches="some">
      {TEXT.log.inBranches(total)}
      {joined(
        names,
        shown.map(branch => branch.name),
      )}
      {shown.length < branches.length ? (
        <>
          {' '}
          <Button size="xs" variant="link" data-log-branches-all="" onClick={() => setAll(true)}>
            {TEXT.log.showAllBranches}
          </Button>
        </>
      ) : (
        rest > 0 && <> {TEXT.log.labelMoreTail(rest)}</>
      )}
    </p>
  );
};
