/**
 * The ready-made layouts' schemas, as tmux's and kitty's lists draw them: a frame of 18 × 12 with the panes' lines,
 * three panes each (the grid four), and «next» as an arrow round. Drawn in the text's colour; decoration only
 * (the item's words name the layout).
 */
import type { LayoutPreset } from '../keys/actions';
import type { ReactElement } from 'react';

const LINES: Readonly<Record<LayoutPreset, string>> = {
  // Even columns: | | |
  'even-horizontal': 'M6.5 0.5V11.5M12 0.5V11.5',
  // Even rows.
  'even-vertical': 'M0.5 4.17H17.5M0.5 7.83H17.5',
  // The main pane on top, the others under it side by side.
  'main-horizontal': 'M0.5 7H17.5M9 7V11.5',
  // The main pane on the left, the others beside it one above the other.
  'main-vertical': 'M10 0.5V11.5M10 6H17.5',
  // A grid.
  tiled: 'M9 0.5V11.5M0.5 6H17.5',
};

export const LayoutSchema = ({ preset }: { preset: LayoutPreset | 'next' }): ReactElement => (
  <svg
    className="terminal-help-schema"
    viewBox="0 0 18 12"
    width="18"
    height="12"
    aria-hidden="true"
    focusable="false"
    data-schema={preset}>
    {preset === 'next' ? (
      <path d="M14 6a5 4.5 0 1 1-1.5-3.2M12.8 0.8V3H15" fill="none" stroke="currentColor" strokeLinecap="round" />
    ) : (
      <>
        <rect x="0.5" y="0.5" width="17" height="11" rx="1.5" fill="none" stroke="currentColor" />
        <path d={LINES[preset]} fill="none" stroke="currentColor" />
      </>
    )}
  </svg>
);
