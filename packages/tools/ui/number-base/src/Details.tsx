/**
 * The details under the fields (docs/tools/specs/number-base.md §5 «Подробности», §8): Signed and Unsigned in two's
 * complement, the lengths in bits and bytes, and the bytes both ways — each value in the code font with its copy icon.
 * A bytes row shows 64 bytes and the count of the rest; its copy button copies all of them.
 */
import { WORDS } from './text';
import { useText } from '@workspace/i18n/react';
import { MAX_SHOWN_BYTES, numberDetails } from '@workspace/tool-logic-number-base';
import { ResultRow, ResultRows } from '@workspace/ui/result-row';
import { useMemo } from 'react';
import type { NegativeMode, Width } from '@workspace/tool-logic-number-base';
import type { ReactElement } from 'react';

const ICON_RESET_MS = 1500;

interface DetailsProps {
  value: bigint;
  state: { negative: NegativeMode; width: Width; uppercase: boolean };
  onCopied?: (text: string) => void;
}

interface Row {
  key: string;
  label: string;
  copyLabel: string;
  value: string | null;
  /** What the copy button copies when it is not what is shown. */
  copy?: string;
}

export const Details = ({ value, state, onCopied }: DetailsProps): ReactElement => {
  const TEXT = useText(WORDS);
  const T = TEXT.details;
  const { negative, width, uppercase } = state;
  const d = useMemo(() => numberDetails(value, { negative, width, uppercase }), [value, negative, width, uppercase]);
  /** A bytes row as shown: the first 64 bytes, then `… (N bytes)`; the copy button takes the whole text. */
  const bytes = (text: string | null) => {
    if (text === null) return null;
    const count = (text.length + 1) / 3;
    return count <= MAX_SHOWN_BYTES ? text : `${text.slice(0, MAX_SHOWN_BYTES * 3 - 1)} ${T.more(count)}`;
  };
  const rows: Row[] = [
    ...(d.signed !== undefined ? [{ key: 'signed', label: T.signed, copyLabel: T.copySigned, value: d.signed }] : []),
    ...(d.unsigned !== undefined
      ? [{ key: 'unsigned', label: T.unsigned, copyLabel: T.copyUnsigned, value: d.unsigned }]
      : []),
    { key: 'bit-length', label: T.bitLength, copyLabel: T.copyBitLength, value: String(d.bitLength) },
    { key: 'byte-length', label: T.byteLength, copyLabel: T.copyByteLength, value: String(d.byteLength) },
    {
      key: 'bytes-be',
      label: T.bytesBigEndian,
      copyLabel: T.copyBytesBigEndian,
      value: bytes(d.bytesBigEndian),
      copy: d.bytesBigEndian ?? undefined,
    },
    {
      key: 'bytes-le',
      label: T.bytesLittleEndian,
      copyLabel: T.copyBytesLittleEndian,
      value: bytes(d.bytesLittleEndian),
      copy: d.bytesLittleEndian ?? undefined,
    },
  ];
  return (
    <ResultRows aria-label={T.label} role="group">
      {rows.map(row => (
        <ResultRow
          key={row.key}
          data-row={row.key}
          label={row.label}
          value={row.value ?? ''}
          empty="—"
          copyLabel={row.copyLabel}
          copy={{ resetAfterMs: ICON_RESET_MS, onCopied, ...(row.copy !== undefined ? { value: row.copy } : {}) }}
          {...(row.key === 'bytes-be' && row.value === null ? { extra: T.noBytes, extraBelow: true } : {})}
        />
      ))}
    </ResultRows>
  );
};
