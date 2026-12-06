/**
 * The count in the Chrome tab's title (step 25, §5.6): the terminal page tells the main page `terminal/attention {on,
 * count}` at each change; it puts `({count}) ` before the title while the count is above 0 (in place of step 13's
 * `• `), app/terminal/useTerminalFrame.ts.
 */
import type { FromTerminal } from '../../../shared/terminalProtocol';
import type { AttentionChannel } from './types';

export const titleChannel = (post: (message: FromTerminal) => void): AttentionChannel => {
  let told = 0;
  return {
    count(count) {
      if (count === told) return;
      told = count;
      post({ type: 'terminal/attention', on: count > 0, count });
    },
  };
};
