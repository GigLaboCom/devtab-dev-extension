/**
 * The filters of the History page — one HistoryFilter (@workspace/tools-shared/history/filter.ts) that the list, the
 * count, "Export shown" and "Delete shown" all use. Tools and kinds come from the sources (definitions), not from names.
 */
import { dateValue, parseDate } from './format';
import { HISTORY_TEXT } from './text';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import type { HistorySource } from '@src/history/sources';
import type { HistoryFilter } from '@workspace/tools-shared/history';
import type { ReactElement } from 'react';

export type Period = 'hour' | 'day' | 'week' | 'month' | 'all' | 'custom';

export interface FilterState {
  owner: string;
  kind: string;
  period: Period;
  from: string;
  to: string;
  size: string;
  text: string;
}

export const ALL = 'all' as const;
export const INITIAL_FILTER: FilterState = {
  owner: ALL,
  kind: ALL,
  period: 'all',
  from: '',
  to: '',
  size: ALL,
  text: '',
};

// The labels are read when the filters are drawn (HISTORY_TEXT.filters.periods / sizes, by `value`), in the current
// language.
const PERIODS: Array<{ value: Period; ms?: number }> = [
  { value: 'hour', ms: 3_600_000 },
  { value: 'day', ms: 86_400_000 },
  { value: 'week', ms: 7 * 86_400_000 },
  { value: 'month', ms: 28 * 86_400_000 },
  { value: 'all' },
  { value: 'custom' },
];

const SIZES: Array<{ value: keyof typeof HISTORY_TEXT.filters.sizes; min?: number }> = [
  { value: ALL },
  { value: '10k', min: 10 * 1024 },
  { value: '100k', min: 100 * 1024 },
  { value: '1m', min: 1024 * 1024 },
];

/** The filter the state means, at `now`. */
export const filterOf = (state: FilterState, now: number): HistoryFilter => {
  const period = PERIODS.find(p => p.value === state.period);
  const from = state.period === 'custom' ? parseDate(state.from) : period?.ms ? now - period.ms : undefined;
  const toDay = state.period === 'custom' ? parseDate(state.to) : undefined;
  const min = SIZES.find(s => s.value === state.size)?.min;
  return {
    ...(state.owner !== ALL ? { owners: [state.owner] } : {}),
    ...(state.kind !== ALL ? { kinds: [state.kind] } : {}),
    ...(from !== undefined ? { from } : {}),
    // The "to" date is inclusive for people: up to the end of that day.
    ...(toDay !== undefined ? { to: toDay + 86_400_000 } : {}),
    ...(min !== undefined ? { minBytes: min } : {}),
    ...(state.text.trim() ? { text: state.text.trim() } : {}),
  };
};

export const HistoryFilters = ({
  state,
  sources,
  onChange,
  now,
}: {
  state: FilterState;
  sources: readonly HistorySource[];
  onChange: (next: FilterState) => void;
  now: number;
}): ReactElement => {
  const recordable = sources.filter(s => s.declaration.kinds.length > 0);
  const kindSources = state.owner === ALL ? recordable : recordable.filter(s => s.owner === state.owner);
  const kinds = new Map<string, string>();
  for (const s of kindSources) for (const k of s.declaration.kinds) if (!kinds.has(k.id)) kinds.set(k.id, k.title);
  const set = (patch: Partial<FilterState>) => onChange({ ...state, ...patch });
  return (
    <div className="kit-history-filters" role="search" aria-label={HISTORY_TEXT.filters.label}>
      <div className="kit-history-filter">
        <Label htmlFor="history-owner">{HISTORY_TEXT.filters.tool}</Label>
        <Select value={state.owner} onValueChange={owner => set({ owner, kind: ALL })}>
          <SelectTrigger id="history-owner" className="min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{HISTORY_TEXT.filters.allTools}</SelectItem>
            {recordable.map(s => (
              <SelectItem key={s.owner} value={s.owner}>
                {s.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="kit-history-filter">
        <Label htmlFor="history-kind">{HISTORY_TEXT.filters.kind}</Label>
        <Select value={state.kind} onValueChange={kind => set({ kind })}>
          <SelectTrigger id="history-kind" className="min-w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{HISTORY_TEXT.filters.allKinds}</SelectItem>
            {[...kinds].map(([id, title]) => (
              <SelectItem key={id} value={id}>
                {title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="kit-history-filter">
        <Label htmlFor="history-size">{HISTORY_TEXT.filters.size}</Label>
        <Select value={state.size} onValueChange={size => set({ size })}>
          <SelectTrigger id="history-size" className="min-w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SIZES.map(s => (
              <SelectItem key={s.value} value={s.value}>
                {HISTORY_TEXT.filters.sizes[s.value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="kit-history-filter kit-history-filter-grow">
        <Label htmlFor="history-text">{HISTORY_TEXT.filters.text}</Label>
        <Input
          id="history-text"
          type="search"
          spellCheck={false}
          autoComplete="off"
          placeholder={HISTORY_TEXT.filters.textPlaceholder}
          value={state.text}
          onChange={e => set({ text: e.target.value })}
        />
      </div>
      <div className="kit-history-filter kit-history-filter-wide">
        <span id="history-period" className="kit-history-filter-label">
          {HISTORY_TEXT.filters.period}
        </span>
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          aria-labelledby="history-period"
          value={state.period}
          onValueChange={(value: string) => {
            if (!value) return;
            const period = value as Period;
            set(
              period === 'custom' && !state.from
                ? { period, from: dateValue(now - 7 * 86_400_000), to: dateValue(now) }
                : { period },
            );
          }}>
          {PERIODS.map(p => (
            <ToggleGroupItem key={p.value} value={p.value}>
              {HISTORY_TEXT.filters.periods[p.value]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {state.period === 'custom' && (
          <div className="kit-history-dates">
            <Label htmlFor="history-from">{HISTORY_TEXT.filters.from}</Label>
            <Input id="history-from" type="date" value={state.from} onChange={e => set({ from: e.target.value })} />
            <Label htmlFor="history-to">{HISTORY_TEXT.filters.to}</Label>
            <Input id="history-to" type="date" value={state.to} onChange={e => set({ to: e.target.value })} />
          </div>
        )}
      </div>
    </div>
  );
};
