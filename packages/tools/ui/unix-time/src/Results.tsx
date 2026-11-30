/**
 * The rows of the Unix Time tool (docs/tools/specs/unix-time.md §5.6, §8): a `<dl>` in three columns — the name, the
 * value in the code font (a click selects it whole), a copy icon. The clock (`useNow`) lives in the smallest parts that
 * show a ticking value: the whole list while the field is empty (`LiveResults`), only the Relative row once it holds
 * an instant (`RelativeRow`), and the zone line under the picker — so the page around them does not render every second.
 */
import { WORDS } from './text';
import { dateLocale } from '@workspace/i18n/format';
import { useLocale, useText } from '@workspace/i18n/react';
import { outputs, relativeOf, zoneSummary } from '@workspace/tool-logic-unix-time';
import { useNow } from '@workspace/tools-host';
import { CopyButton } from '@workspace/ui/copy-button';
import { Fragment, useMemo } from 'react';
import type { UnixTimeText } from './text';
import type { Outputs } from '@workspace/tool-logic-unix-time';
import type { ReactElement, ReactNode } from 'react';

type Values = { [K in keyof Outputs]: string | null };

interface Row {
  key: keyof Outputs;
  label: string;
  copy: string;
  /** Shown, muted, where the value is not defined for the instant. */
  missing?: string;
}

/** §5.6, in order; the zone's ISO row only when the zone is not UTC. */
const rowsFor = (TEXT: UnixTimeText, zone: string): Row[] => {
  const { rows, copy, years, beforeAd } = TEXT.results;
  return [
    { key: 'seconds', label: rows.seconds, copy: copy.seconds },
    { key: 'milliseconds', label: rows.milliseconds, copy: copy.milliseconds },
    { key: 'microseconds', label: rows.microseconds, copy: copy.microseconds },
    { key: 'nanoseconds', label: rows.nanoseconds, copy: copy.nanoseconds },
    { key: 'isoUtc', label: rows.isoUtc, copy: copy.isoUtc },
    ...(zone === 'UTC'
      ? []
      : [{ key: 'isoZone' as const, label: TEXT.results.isoZone(zone), copy: TEXT.results.copyIsoZone(zone) }]),
    { key: 'rfc2822', label: rows.rfc2822, copy: copy.rfc2822, missing: years },
    { key: 'httpDate', label: rows.httpDate, copy: copy.httpDate, missing: years },
    { key: 'readable', label: rows.readable, copy: copy.readable, missing: beforeAd },
    { key: 'dayOfWeek', label: rows.dayOfWeek, copy: copy.dayOfWeek },
    { key: 'dayOfYear', label: rows.dayOfYear, copy: copy.dayOfYear },
    { key: 'isoWeekDate', label: rows.isoWeekDate, copy: copy.isoWeekDate },
    { key: 'relative', label: rows.relative, copy: copy.relative },
  ];
};

const asValues = (o: Outputs): Values => ({ ...o, dayOfYear: String(o.dayOfYear) });

interface ResultRowProps {
  row: Row;
  /** Undefined: an error — the row is empty and its button off. Null: not defined for this instant. */
  value: string | null | undefined;
  /** The value follows the clock: copy what is shown at the moment of the press. */
  live?: boolean;
  onCopied?: (text: string) => void;
}

const ResultRow = ({ row, value, live = false, onCopied }: ResultRowProps): ReactElement => (
  <div className="contents" data-row={row.key}>
    <dt className="text-sm whitespace-nowrap text-muted-foreground">{row.label}</dt>
    <dd className="m-0 min-w-0">
      {value === null ? (
        <span className="text-sm text-muted-foreground">{row.missing}</span>
      ) : (
        <span data-value className="font-mono break-all text-code text-foreground select-all">
          {value}
        </span>
      )}
    </dd>
    <dd className="m-0">
      <CopyButton
        icon
        size="icon-sm"
        label={row.copy}
        resetAfterMs={2000}
        value={live && value ? () => value : (value ?? '')}
        disabled={!value}
        onCopied={onCopied}
      />
    </dd>
  </div>
);

interface ListProps {
  zone: string;
  values: Values | null;
  live?: boolean;
  /** Replaces the Relative row (the one that follows the clock). */
  relative?: ReactNode;
  onCopied?: (text: string) => void;
}

const ResultList = ({ zone, values, live, relative, onCopied }: ListProps): ReactElement => {
  const TEXT = useText(WORDS);
  return (
    <dl
      aria-label={TEXT.results.label}
      className="m-0 grid max-w-3xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
      {rowsFor(TEXT, zone).map(row =>
        row.key === 'relative' && relative ? (
          <Fragment key={row.key}>{relative}</Fragment>
        ) : (
          <ResultRow
            key={row.key}
            row={row}
            value={values ? values[row.key] : undefined}
            live={live}
            onCopied={onCopied}
          />
        ),
      )}
    </dl>
  );
};

/** The Relative row of a fixed instant: the only row that follows the clock. */
const RelativeRow = ({ epochNs, onCopied }: { epochNs: bigint; onCopied?: (text: string) => void }): ReactElement => {
  const TEXT = useText(WORDS);
  const locale = dateLocale(useLocale());
  const now = useNow();
  const row = rowsFor(TEXT, 'UTC').at(-1)!;
  return <ResultRow row={row} value={relativeOf(epochNs, now, locale)} onCopied={onCopied} />;
};

/** The field is empty: every row is the time now, renewed every second. */
export const LiveResults = ({ zone }: { zone: string }): ReactElement => {
  const locale = dateLocale(useLocale());
  const now = useNow();
  const values = useMemo(() => asValues(outputs(BigInt(now) * 1_000_000n, zone, now, locale)), [now, zone, locale]);
  return <ResultList zone={zone} values={values} live />;
};

/** The field holds an instant: the rows are fixed but Relative. */
export const FixedResults = ({
  epochNs,
  zone,
  onCopied,
}: {
  epochNs: bigint;
  zone: string;
  onCopied?: (text: string) => void;
}): ReactElement => {
  const locale = dateLocale(useLocale());
  const values = useMemo(() => asValues(outputs(epochNs, zone, 0, locale)), [epochNs, zone, locale]);
  return (
    <ResultList
      zone={zone}
      values={values}
      relative={<RelativeRow epochNs={epochNs} onCopied={onCopied} />}
      onCopied={onCopied}
    />
  );
};

/** An error: the rows are there, empty, their buttons off (§6). */
export const EmptyResults = ({ zone }: { zone: string }): ReactElement => <ResultList zone={zone} values={null} />;

const ZONE_LINE = 'text-sm text-muted-foreground';

/** Under the zone picker: "UTC+01:00 · Central European Standard Time" for the instant shown. */
export const ZoneLine = ({ epochNs, zone, id }: { epochNs: bigint; zone: string; id?: string }): ReactElement => {
  const locale = dateLocale(useLocale());
  return (
    <p id={id} className={ZONE_LINE} data-zone-line>
      {zoneSummary(epochNs, zone, locale)}
    </p>
  );
};

/** The same for the time now (the offset and the name change at a change of the clocks). */
export const LiveZoneLine = ({ zone, id }: { zone: string; id?: string }): ReactElement => {
  const now = useNow();
  return <ZoneLine epochNs={BigInt(now) * 1_000_000n} zone={zone} id={id} />;
};
