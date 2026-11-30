/**
 * Every unit at once (docs/tools/specs/data-units.md §5 item 12, §8): per section the base unit, then the decimal and
 * binary columns side by side (one under the other on a narrow page). Each row is the kit's result row with its copy
 * button — the number without groups and without the ≈ mark.
 */
import { WORDS, baseLabel, binaryTitle, decimalTitle, numberWords, sectionTitle } from './text';
import { useLocale, useText } from '@workspace/i18n/react';
import { ResultRow, ResultRows } from '@workspace/ui/result-row';
import type { Line } from './text';
import type { LadderRow, LadderSection } from '@workspace/tool-logic-data-units';
import type { ReactElement } from 'react';

const ICON_RESET_MS = 1500;

const Row = ({
  row,
  label,
  onCopied,
}: {
  row: LadderRow;
  /** The row's label when it is a word of the language (the base unit of a size), else the symbol. */
  label?: string;
  onCopied: () => void;
}): ReactElement => {
  const TEXT = useText(WORDS);
  const code = useLocale();
  const shown = label ?? row.label;
  return (
    <ResultRow
      data-row={row.id}
      label={row.alias ? `${shown} (${row.alias})` : shown}
      outputLabel={shown}
      value={numberWords(row.value, code)}
      copyLabel={TEXT.copy.row(shown)}
      copy={{ value: row.value.copy, resetAfterMs: ICON_RESET_MS, onCopied }}
    />
  );
};

export const Lines = ({
  rows,
  label,
  onCopied,
}: {
  rows: readonly Line[];
  label: string;
  onCopied: () => void;
}): ReactElement | null => {
  const TEXT = useText(WORDS);
  return rows.length === 0 ? null : (
    <ResultRows aria-label={label} role="group">
      {rows.map(row => (
        <ResultRow
          key={row.id}
          data-row={row.id}
          label={row.label}
          value={row.value}
          copyLabel={TEXT.copy.row(row.label === 'h:mm:ss' ? row.label : row.label.toLowerCase())}
          copy={{ value: row.copy, resetAfterMs: ICON_RESET_MS, onCopied }}
        />
      ))}
    </ResultRows>
  );
};

export const Ladder = ({
  sections,
  onCopied,
}: {
  sections: readonly LadderSection[];
  onCopied: () => void;
}): ReactElement => {
  const TEXT = useText(WORDS);
  return (
    <div className="flex flex-col gap-6" data-part="ladder">
      {sections.map(section => {
        const title = sectionTitle(TEXT, section);
        return (
          <section key={section.id} aria-label={title} data-section={section.id} className="flex flex-col gap-2">
            <h3 className="font-medium">{title}</h3>
            <ResultRows aria-label={TEXT.sections.baseUnit(title)} role="group">
              <Row row={section.base} label={baseLabel(TEXT, section, section.base.label)} onCopied={onCopied} />
            </ResultRows>
            <div className="grid gap-4 lg:grid-cols-2">
              {[
                { column: section.decimal, name: decimalTitle(TEXT, section) },
                { column: section.binary, name: binaryTitle(TEXT, section) },
              ].map(({ column, name }, i) => (
                <div key={i} className="flex min-w-0 flex-col gap-1" data-column={i === 0 ? 'decimal' : 'binary'}>
                  <p className="text-muted-foreground">{name}</p>
                  <ResultRows aria-label={name} role="group">
                    {column.rows.map(row => (
                      <Row key={row.id} row={row} onCopied={onCopied} />
                    ))}
                  </ResultRows>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};
