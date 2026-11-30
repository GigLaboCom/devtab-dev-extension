/**
 * Explain's rows (docs/tools/specs/subnet.md §5 п. 13–16, §8 п. 2): the kit's result rows, each with its copy button
 * (numbers copied without digit groups), the rule or the source on a second line; the binary row marks the network
 * part — its bits in the text colour, the host's muted — and says it in words for those who do not see colour.
 *
 * The names of the rows, the rules of the hosts and the words under the binary row are the host's language's, worded
 * from the block (text.ts); the kind of a block and the counts' words are the logic's English.
 */
import { binaryWords, hostRuleWords, rowWords, WORDS } from './text';
import { useText } from '@workspace/i18n/react';
import { BITS } from '@workspace/tool-logic-subnet';
import { CopyButton } from '@workspace/ui/copy-button';
import { ResultRow, ResultRows } from '@workspace/ui/result-row';
import type { SubnetText } from './text';
import type { Explanation, Row } from '@workspace/tool-logic-subnet';
import type { ReactElement } from 'react';

/** What a row says under its value, from the block (the logic's English where the page has no rule of its own). */
const extraOf = (TEXT: SubnetText, row: Row, explanation: Explanation): string | undefined => {
  const { block } = explanation;
  const bits = BITS[block.family];
  switch (row.id) {
    case 'binary':
      return binaryWords(TEXT, block.prefix, bits);
    case 'reverse':
      return TEXT.explain.reverseNote;
    case 'host-count':
      return hostRuleWords(TEXT, block, bits);
    default:
      return row.extra;
  }
};

/** Broadcast has no value for a /31 and a /32: the logic writes a sentence there, the page words it. */
const valueOf = (TEXT: SubnetText, row: Row, explanation: Explanation): string => {
  if (row.id !== 'broadcast' || row.copy !== '') return row.value;
  return explanation.block.prefix === 31 ? TEXT.explain.noBroadcast31 : TEXT.explain.noBroadcast32;
};

const BinaryRow = ({
  row,
  explanation,
  onCopied,
}: {
  row: Row;
  explanation: Explanation;
  onCopied: () => void;
}): ReactElement => {
  const TEXT = useText(WORDS);
  const { bits, networkChars } = explanation.binary;
  const words = rowWords(TEXT, row.id, row.label);
  return (
    <div data-slot="result-row" className="kit-result-row" data-row="binary">
      <span className="kit-result-row-label">{words.label}</span>
      <span className="flex min-w-0 flex-wrap items-baseline gap-2">
        <output className="kit-result-row-value break-all" aria-label={words.label} aria-live="off">
          <span data-part="network-bits">{bits.slice(0, networkChars)}</span>
          <span data-part="host-bits" className="text-muted-foreground">
            {bits.slice(networkChars)}
          </span>
        </output>
      </span>
      <CopyButton icon value={row.copy} label={words.copy} resetAfterMs={1500} onCopied={onCopied} />
      <span className="kit-result-row-extra">{extraOf(TEXT, row, explanation)}</span>
    </div>
  );
};

export const ExplainRows = ({
  explanation,
  onCopied,
}: {
  explanation: Explanation;
  onCopied: () => void;
}): ReactElement => {
  const TEXT = useText(WORDS);
  return (
    <ResultRows aria-label={TEXT.rows.details} role="group">
      {explanation.rows.map(row => {
        if (row.id === 'binary')
          return <BinaryRow key={row.id} row={row} explanation={explanation} onCopied={onCopied} />;
        const words = rowWords(TEXT, row.id, row.label);
        const extra = extraOf(TEXT, row, explanation);
        return (
          <ResultRow
            key={row.id}
            data-row={row.id}
            label={words.label}
            value={valueOf(TEXT, row, explanation)}
            copyLabel={words.copy}
            copy={{ value: row.copy, resetAfterMs: 1500, onCopied, disabled: row.copy === '' }}
            {...(extra === undefined ? {} : { extra, extraBelow: true })}
          />
        );
      })}
    </ResultRows>
  );
};
