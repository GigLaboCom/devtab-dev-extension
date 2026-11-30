/**
 * Pages of a long table (docs/tools/specs/subnet.md §5 п. 24): `Subnets 1–1,000 of 65,536` and First, Previous, Next,
 * Last. The numbers are `bigint` — a split can have 2^128 rows — and a page always starts at a multiple of its size.
 */
import { numberIn, WORDS } from './text';
import { dateLocale } from '@workspace/i18n/format';
import { useLocale, useText } from '@workspace/i18n/react';
import { Button } from '@workspace/ui/button';
import type { ReactElement } from 'react';

export interface PagerProps {
  /** 'Subnets', 'Addresses' (in the tool's language). */
  noun: string;
  from: bigint;
  size: bigint;
  total: bigint;
  onPage: (from: bigint) => void;
}

export const Pager = ({ noun, from, size, total, onPage }: PagerProps): ReactElement | null => {
  const TEXT = useText(WORDS);
  const locale = dateLocale(useLocale());
  if (total <= size) return null;
  const lastPage = ((total - 1n) / size) * size;
  const to = from + size > total ? total : from + size;
  return (
    <div className="flex flex-wrap items-center gap-2" data-part="pager">
      <span className="text-muted-foreground" aria-live="polite">
        {TEXT.pager.range(noun, numberIn(locale, from + 1n), numberIn(locale, to), numberIn(locale, total))}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" disabled={from === 0n} onClick={() => onPage(0n)}>
          {TEXT.pager.first}
        </Button>
        <Button variant="outline" size="sm" disabled={from === 0n} onClick={() => onPage(from - size)}>
          {TEXT.pager.previous}
        </Button>
        <Button variant="outline" size="sm" disabled={from >= lastPage} onClick={() => onPage(from + size)}>
          {TEXT.pager.next}
        </Button>
        <Button variant="outline" size="sm" disabled={from >= lastPage} onClick={() => onPage(lastPage)}>
          {TEXT.pager.last}
        </Button>
      </div>
    </div>
  );
};
