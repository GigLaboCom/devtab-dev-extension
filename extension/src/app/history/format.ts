/** How the history's pages write sizes, times and counts: in the current language (src/i18n/format.ts). */
import { HISTORY_TEXT } from './text';
import { formatDateTime, formatNumber } from '../../i18n/format';

/** Counted in powers of 1,024, so the units are KiB, MiB, GiB (never KB, MB, GB: those are powers of 1,000). */
const UNITS = ['KiB', 'MiB', 'GiB'] as const;

export const formatBytes = (n: number): string => {
  // No thousands separator, as the sizes were written before the words had languages.
  if (n < 1024) return HISTORY_TEXT.size('B', formatNumber(n, { useGrouping: false }));
  let v = n / 1024;
  let u = 0;
  while (v >= 1024 && u < UNITS.length - 1) {
    v /= 1024;
    u++;
  }
  const digits = v < 10 ? 1 : 0;
  const size = formatNumber(v < 10 ? v : Math.round(v), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  });
  return HISTORY_TEXT.size(UNITS[u]!, size);
};

export const formatTime = (ms: number): string => formatDateTime(ms, { dateStyle: 'medium', timeStyle: 'short' });

export const formatClock = (ms: number): string => formatDateTime(ms, { timeStyle: 'short' });

/** `yyyy-mm-dd` of a local date, for <input type="date">. */
export const dateValue = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Local midnight of `yyyy-mm-dd`, or undefined for an empty or invalid value. */
export const parseDate = (value: string): number | undefined => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return undefined;
  const t = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  return Number.isFinite(t) ? t : undefined;
};
